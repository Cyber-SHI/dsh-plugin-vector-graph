// 向量图 · 通用 OpenAI 兼容 Embeddings 只读计算：不碰任何库、不设会话门槛、不回显钥匙。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CONFIG_FILE = path.join(__dirname, 'plugin-data', 'config.json')
const DEFAULT_BASE = 'https://api.siliconflow.cn/v1'
const DEFAULT_MODEL = 'Qwen/Qwen3-Embedding-8B'
const CRED_REF = 'VECTOR_GRAPH_API_KEY'
const MAX_ITEMS = 8
const MAX_RADIAL_ITEMS = 10

export const name = 'vector-graph'
export const inject = ['webServer', 'tools', 'credentials']

function readBody(req, max = 200000) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size > max) { reject(new Error('内容太大')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', (err) => reject(err))
  })
}

function fail(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

function normBase(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(s)) throw fail(400, 'Base URL 需要以 http:// 或 https:// 开头')
  return s
}

export function apply(ctx, config = {}) {
  // 不缓存服务实例：新版 Cordis 的 ctx.get 在 provider 未就绪时返回 undefined，
  // 每次操作现取一次，等 provider 起来后即可正常读写凭据。
  const getCreds = () => (ctx.get ? ctx.get('credentials') : null)

  const readSettings = () => {
    try {
      const j = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
      return {
        baseUrl: normBase(j.baseUrl || DEFAULT_BASE),
        model: String(j.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
      }
    } catch { return { baseUrl: DEFAULT_BASE, model: DEFAULT_MODEL } }
  }

  const writeSettings = (s) => {
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true })
    fs.writeFileSync(CONFIG_FILE, JSON.stringify({ baseUrl: s.baseUrl, model: s.model }, null, 2) + '\n', 'utf8')
  }

  const resolveKey = async (override = '') => {
    if (override && String(override).trim()) return { value: String(override).trim(), source: '本次输入' }
    const creds = getCreds()
    if (creds) {
      for (const ref of [CRED_REF, 'SILICONFLOW_EMBED_API_KEY']) {
        try {
          const r = await creds.resolve(ref)
          if (r && r.value && r.value.trim()) return { value: r.value.trim(), source: r.source || '凭据库' }
        } catch { /* 继续往下找 */ }
      }
    }
    for (const name of ['VECTOR_GRAPH_API_KEY', 'SILICONFLOW_EMBED_API_KEY']) {
      const v = process.env[name]
      if (v && v.trim()) return { value: v.trim(), source: '环境变量 ' + name }
    }
    return { value: '', source: '' }
  }

  const describeConfig = async () => {
    const s = readSettings()
    let masked = ''
    let keySource = ''
    const creds = getCreds()
    if (creds) {
      try {
        const info = await creds.describe(CRED_REF)
        if (info && info.configured) { masked = info.masked || '••••••••'; keySource = info.source || '凭据库' }
      } catch { /* 忽略 */ }
    }
    if (!keySource) {
      const k = await resolveKey()
      if (k.value) { masked = '••••••••'; keySource = k.source }
    }
    return { baseUrl: s.baseUrl, model: s.model, configured: !!masked, masked, keySource }
  }

  const fetchJson = async (url, apiKey, init = {}) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 20000)
    try {
      return await fetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${apiKey}`, ...(init.headers || {}) },
        signal: ctrl.signal,
      })
    } finally { clearTimeout(timer) }
  }

  const listModels = async (body = {}) => {
    const s = readSettings()
    const base = body.baseUrl ? normBase(body.baseUrl) : s.baseUrl
    const k = await resolveKey(body.apiKey || '')
    if (!k.value) throw fail(400, '先填 API Key 再获取模型')
    const up = await fetchJson(base + '/models', k.value, { method: 'GET' })
    if (!up.ok) throw fail(502, '获取模型列表失败：HTTP ' + up.status + '（确认 Base URL 与 API Key）')
    const j = await up.json()
    const ids = (Array.isArray(j.data) ? j.data : [])
      .map(x => (typeof x === 'string' ? x : x && x.id)).filter(Boolean)
    const unique = [...new Set(ids)]
    if (!unique.length) throw fail(502, '模型列表为空（该服务可能不支持 /models，可手动填模型名）')
    // 纯文本嵌入优先，其次多模态（VL）嵌入，其余最后
    const rank = (id) => (/embed/i.test(id) ? (/vl/i.test(id) ? 1 : 0) : 2)
    unique.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    const likelyEmbed = unique.filter(id => /embed|bge|gte|m3e|jina|e5/i.test(id))
    return { baseUrl: base, models: unique, embeddingModels: likelyEmbed.length ? likelyEmbed : unique }
  }

  const similarity = async (body) => {
    const raw = Array.isArray(body && body.words) ? body.words : []
    const target = typeof (body && body.target) === 'string' ? body.target.trim() : ''
    const words = [...new Set([...(target ? [target] : []), ...raw.map(x => String(x || '').trim()).filter(Boolean)])]
    if (words.length < 2) throw fail(400, '至少给两项')
    const limit = target ? MAX_RADIAL_ITEMS : MAX_ITEMS
    if (words.length > limit) throw fail(400, '最多 ' + limit + ' 项' + (target ? '（含中心）' : '') + '，当前 ' + words.length + ' 项；太多了图会糊成一团')
    const s = readSettings()
    const k = await resolveKey()
    if (!k.value) throw fail(400, '还没配置 API Key，点右上角「配置」填一下')
    const up = await fetchJson(s.baseUrl + '/embeddings', k.value, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: s.model, input: words, encoding_format: 'float' }),
    })
    if (!up.ok) throw fail(502, '嵌入接口 HTTP ' + up.status + '（确认 API Key、模型名与额度）')
    const j = await up.json()
    const vecs = (j.data || []).map(d => Float32Array.from(d.embedding))
    if (vecs.length !== words.length) throw fail(502, '嵌入返回条数不对')
    const cos = (a, b) => {
      let dot = 0, na = 0, nb = 0
      for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] }
      return dot / (Math.sqrt(na) * Math.sqrt(nb))
    }
    const matrix = words.map((_, i) => words.map((__, k2) => cos(vecs[i], vecs[k2])))
    return { model: s.model, dim: vecs[0].length, words, targetIndex: target ? words.indexOf(target) : -1, matrix }
  }

  const base = '/vector-graph/api'
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: base,
    handler: async (req, res) => {
      const send = (status, obj) => {
        const out = JSON.stringify(obj)
        res.writeHead(status, {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'content-length': Buffer.byteLength(out),
        })
        res.end(out)
      }
      try {
        const p = new URL(req.url, 'http://localhost').pathname
        if (req.method === 'GET' && p === base + '/config') return send(200, await describeConfig())
        if (req.method === 'POST' && p === base + '/config') {
          let body = null
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { body = null }
          if (!body) throw fail(400, '内容不是有效的 JSON')
          const s = readSettings()
          const next = {
            baseUrl: body.baseUrl !== undefined ? normBase(body.baseUrl) : s.baseUrl,
            model: body.model !== undefined ? String(body.model || '').trim() || DEFAULT_MODEL : s.model,
          }
          const key = String(body.apiKey || '').trim()
          if (key) {
            const creds = getCreds()
            if (!creds) throw fail(500, '当前 profile 没有凭据服务，无法安全保存 API Key')
            await creds.set(CRED_REF, key)
          }
          writeSettings(next)
          return send(200, await describeConfig())
        }
        if (req.method === 'POST' && p === base + '/models') {
          let body = null
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { body = null }
          return send(200, await listModels(body || {}))
        }
        if (req.method === 'POST' && p === base + '/similarity') {
          let body = null
          try { body = JSON.parse((await readBody(req)) || '{}') } catch { body = null }
          if (!body) throw fail(400, '内容不是有效的 JSON')
          return send(200, await similarity(body))
        }
        return send(404, { error: 'not found' })
      } catch (e) { return send(e.status || 500, { error: String((e && e.message) || e) }) }
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'vector_similarity',
    description: '用已配置的 OpenAI 兼容 Embeddings 接口算几项（两两全比 2–8 项；给 target 时最多 10 项含中心）的余弦相似度。只读，不写任何库。',
      parameters: {
        type: 'object',
        properties: {
          words: { type: 'array', items: { type: 'string' }, description: '要比较的项（两两全比 2–8 个；给 target 时最多 9 个）' },
        target: { type: 'string', description: '可选：中心目标项，如「天才」' },
      },
      required: ['words'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: String(value?.text ?? '') }],
    },
    async execute(args) {
      try {
        const r = await similarity({ words: args?.words, target: args?.target || '' })
        const { words, matrix, targetIndex } = r
        const lines = []
        if (targetIndex >= 0) {
          for (let i = 0; i < words.length; i++) if (i !== targetIndex) lines.push(`${words[targetIndex]} ↔ ${words[i]}：${matrix[targetIndex][i].toFixed(6)}`)
        } else {
          for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) lines.push(`${words[i]} ↔ ${words[j]}：${matrix[i][j].toFixed(6)}`)
        }
        return { text: `模型 ${r.model} · ${r.dim} 维\n` + lines.join('\n') }
      } catch (e) { return { text: '算相似度失败：' + String((e && e.message) || e) } }
    },
  }))
}

export default { name, inject, apply }
