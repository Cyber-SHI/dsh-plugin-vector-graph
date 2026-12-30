// 向量图：纯只读计算，不设会话门槛；论文插图风格，支持一键下载 PNG。
window.__ModuleLoader__.load({
  id: 'dsh-plugin-vector-graph',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    const CSS = [
      '.vg-page{height:100%;overflow-y:auto;box-sizing:border-box;padding:26px 48px 64px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.65}',
      '@media (max-width:640px){.vg-page{padding:14px 16px 40px}}',
      '.vg-inner{width:100%;max-width:960px;margin:0 auto}',
      '.vg-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;flex-wrap:wrap}',
      '.vg-h1{margin:0;font-size:22px;font-weight:650;letter-spacing:.2px}',
      '.vg-sub{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.vg-btn{background:transparent;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);border-radius:8px;padding:4px 12px;cursor:pointer;font:inherit;font-size:12px}',
      '.vg-btn-primary{background:#1B2A4A;border-color:#1B2A4A;color:#FFFFFF}',
      '.vg-btn:disabled{opacity:.5;cursor:default}',
      '.vg-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0 10px}',
      '.vg-tab{background:transparent;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);border-radius:8px;padding:5px 14px;cursor:pointer;font:inherit;font-size:13px}',
      '.vg-tab-on{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.vg-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}',
      '.vg-input{flex:1;min-width:220px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px 10px;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}',
      '.vg-boxes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:10px 0 14px}',
      '@media (max-width:640px){.vg-boxes{grid-template-columns:1fr}}',
      '.vg-boxes .vg-input{min-width:0;flex:none;width:100%}',
      '.vg-card{background:#FFFFFF;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;overflow:hidden;margin-top:14px;box-shadow:0 6px 20px rgba(0,0,0,.06)}',
      '.vg-fighead{display:flex;justify-content:flex-end;gap:8px;margin:14px 0 4px}',
      '.vg-svg{width:100%;height:auto;display:block}',
      '.vg-svg svg{display:block;width:100%;height:auto;max-width:100%}',
      '.vg-hint{font-size:13px;color:var(--dsw-alias-label-secondary);margin-top:10px}',
      '.vg-table{border-collapse:collapse;margin-top:12px;font-size:12px;width:100%;max-width:640px}',
      '.vg-table th,.vg-table td{border:1px solid var(--dsw-alias-border-l1);padding:5px 10px;text-align:left}',
      '.vg-table th{background:var(--dsw-alias-bg-layer-1);font-weight:600}',
      '.vg-notice{margin:12px 0;padding:8px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}',
      '.vg-cfg{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;margin-top:14px;background:var(--dsw-alias-bg-layer-1)}',
      '.vg-cfg-title{font-size:14px;font-weight:600;margin:0 0 8px}',
      '.vg-cfg-input{flex:1;min-width:180px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px 10px;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}',
      '.vg-link,.vg-invite a.vg-link{color:#1F5FD0;text-decoration:underline;text-underline-offset:2px;cursor:pointer}',
      '.vg-divider{height:1px;background:var(--dsw-alias-border-l1);margin:12px 0 10px}',
      '.vg-invite{font-size:13px;color:var(--dsw-alias-label-secondary);margin:0}',
    ].join('\n')

    const NAVY = '#1B2A4A', ACCENT = '#3B63A8', TEXT = '#1F2937', MUTED = '#6B7280', LINE = '#D6DCE6'
    const FONT = "Microsoft YaHei, 'PingFang SC', sans-serif"
    const MAX_ITEMS = 8
    const MAX_RADIAL_ITEMS = 10
    const PALETTE = [
      { line: '#3B63A8', fill: '#E8EEF9' },
      { line: '#2E8B8B', fill: '#E4F3F2' },
      { line: '#C77D34', fill: '#FBF0E2' },
      { line: '#C65B6B', fill: '#FAE9EC' },
      { line: '#6E63A8', fill: '#EEEBF8' },
      { line: '#4B8C5A', fill: '#E8F4EA' },
      { line: '#A05B9A', fill: '#F6EBF5' },
      { line: '#3379A6', fill: '#E7F2FA' },
      { line: '#A8692E', fill: '#F9EEE3' },
      { line: '#5C7A3D', fill: '#EEF4E7' },
      { line: '#B8548A', fill: '#FAEAF3' },
      { line: '#4A6FA5', fill: '#EAF0F8' },
    ]
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

    function buildSvg(res) {
      const { words, matrix, targetIndex } = res
      const W = 1080, H = 900, C = 540, CY = 480, R = 250
      const N = words.length
      const radial = targetIndex >= 0
      const count = radial ? N - 1 : N
      const pts = words.map((w, i) => {
        if (radial && i === targetIndex) return { x: C, y: CY, w, i }
        const k = radial ? i - (i > targetIndex ? 1 : 0) : i
        const angle = -Math.PI / 2 + 2 * Math.PI * k / count
        return { x: C + R * Math.cos(angle), y: CY + R * Math.sin(angle), w, i }
      })
      const lines = []
      if (radial) {
        for (let i = 0; i < N; i++) {
          if (i === targetIndex) continue
          lines.push({ a: pts[targetIndex], b: pts[i], score: matrix[targetIndex][i] })
        }
      } else {
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
          lines.push({ a: pts[i], b: pts[j], score: matrix[i][j] })
        }
      }
      const modelLine = '使用 ' + res.model + '（' + res.dim + ' 维）向量化'
      const enPrefix = res.model + ' · ' + res.dim + '-D Vectorization'
      const titleCn = radial
        ? '各项与「' + words[targetIndex] + '」的余弦相似度图'
        : words.length + ' 项两两余弦相似度图'
      const titleEn = radial
        ? enPrefix + ' — Cosine Similarity to "' + words[targetIndex] + '"'
        : enPrefix + ' — Pairwise Cosine Similarity'

      let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="' + FONT + '">'
      out += '<rect width="' + W + '" height="' + H + '" fill="#FFFFFF"/>'
      out += '<rect width="' + W + '" height="8" fill="' + NAVY + '"/>'
      out += '<text x="' + W / 2 + '" y="68" text-anchor="middle" font-size="31" font-weight="700" fill="' + NAVY + '">' + esc(modelLine) + '</text>'
      out += '<text x="' + W / 2 + '" y="116" text-anchor="middle" font-size="25" font-weight="600" fill="' + ACCENT + '">' + esc(titleCn) + '</text>'
      out += '<line x1="390" y1="146" x2="690" y2="146" stroke="' + LINE + '" stroke-width="2"/>'

      // 辅助底图：正多边形轮廓 + 同心圆，衬出论文插图感
      const poly = pts.filter(p => !(radial && p.i === targetIndex)).map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')
      if (count >= 3) out += '<polygon points="' + poly + '" fill="none" stroke="#E6EBF3" stroke-width="2" stroke-dasharray="5 6"/>'
      if (radial) {
        for (const f of [0.35, 0.68, 1]) out += '<circle cx="' + C + '" cy="' + CY + '" r="' + (R * f).toFixed(1) + '" fill="none" stroke="#E6EBF3" stroke-width="1.5" stroke-dasharray="4 6"/>'
      }
      out += '<rect x="110" y="210" width="860" height="540" rx="12" fill="none" stroke="' + LINE + '" stroke-width="1.5"/>'

      for (let k = 0; k < lines.length; k++) {
        const l = lines[k]
        const c = PALETTE[k % PALETTE.length]
        const t = Math.max(0, Math.min(1, (l.score - 0.3) / 0.7))
        const sw = (1.0 + 5.5 * t * t).toFixed(2)
        out += '<line x1="' + l.a.x.toFixed(1) + '" y1="' + l.a.y.toFixed(1) + '" x2="' + l.b.x.toFixed(1) + '" y2="' + l.b.y.toFixed(1) + '" stroke="' + c.line + '" stroke-width="' + sw + '" stroke-opacity="0.88"/>'
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y
        let angle = Math.atan2(dy, dx) * 180 / Math.PI
        if (angle > 90 || angle < -90) angle += 180
        const frac = [0.44, 0.56, 0.38, 0.62, 0.5][k % 5]
        const mx = l.a.x + dx * frac
        const my = l.a.y + dy * frac
        const label = l.score.toFixed(3)
        const tw = label.length * 7.2 + 12
        out += '<g transform="translate(' + mx.toFixed(1) + ',' + my.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')">'
        out += '<rect x="' + (-tw / 2).toFixed(1) + '" y="-10" width="' + tw.toFixed(1) + '" height="20" rx="5" fill="' + c.fill + '" stroke="' + c.line + '" stroke-width="1.1"/>'
        out += '<text x="0" y="4" text-anchor="middle" font-size="12" font-weight="600" fill="' + c.line + '">' + label + '</text>'
        out += '</g>'
      }
      for (const p of pts) {
        const isCenter = radial && p.i === targetIndex
        const r = 30
        out += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '" fill="#FFFFFF" stroke="' + ACCENT + '" stroke-width="' + (isCenter ? 2.6 : 1.8) + '"/>'
        if (isCenter) out += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="36" fill="none" stroke="' + ACCENT + '" stroke-opacity="0.25" stroke-width="1.5"/>'
        out += '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 5).toFixed(1) + '" text-anchor="middle" font-size="' + (p.w.length > 3 ? 11 : (p.w.length > 2 ? 12 : 14)) + '" font-weight="' + (isCenter ? 700 : 500) + '" fill="' + TEXT + '">' + esc(p.w) + '</text>'
      }

      out += '<text x="' + W / 2 + '" y="806" text-anchor="middle" font-size="17" fill="' + MUTED + '">' + esc(titleEn) + '</text>'
      out += '<text x="' + W / 2 + '" y="838" text-anchor="middle" font-size="15" fill="' + MUTED + '">' + lines.length + ' edges · line weight encodes similarity</text>'
      out += '</svg>'
      return out
    }

    function VectorPlay() {
      const [mode, setMode] = useState('radial')
      const [target, setTarget] = useState('')
      const [boxes, setBoxes] = useState(['', '', '', '', '', '', '', '', ''])
      const placeholders = ['你的名字', '可留空', '可留空', '可留空', '可留空', '可留空', '可留空', '可留空', '可留空']
      const [res, setRes] = useState(null)
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState(null)
      const [showCfg, setShowCfg] = useState(false)
      const [cfg, setCfg] = useState(null)
      const [cfgBase, setCfgBase] = useState('')
      const [cfgKey, setCfgKey] = useState('')
      const [cfgModel, setCfgModel] = useState('')
      const [modelList, setModelList] = useState([])
      const [cfgBusy, setCfgBusy] = useState(false)
      const [cfgMsg, setCfgMsg] = useState('')
      const maxItems = mode === 'radial' ? MAX_RADIAL_ITEMS : MAX_ITEMS
      const maxBoxes = mode === 'radial' ? MAX_RADIAL_ITEMS - 1 : MAX_ITEMS

      useEffect(() => {
        fetch('/vector-graph/api/config', { cache: 'no-store' })
          .then(r => r.json())
          .then(j => { setCfg(j); setCfgBase(j.baseUrl || ''); setCfgModel(j.model || '') })
          .catch(() => {})
      }, [])

      const getModels = async () => {
        setCfgBusy(true)
        setCfgMsg('')
        try {
          const r = await fetch('/vector-graph/api/models', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ baseUrl: cfgBase, apiKey: cfgKey || undefined }),
          })
          const j = await r.json().catch(() => null)
          if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status))
          setModelList(j.embeddingModels || j.models || [])
          setCfgMsg('拉到 ' + (j.embeddingModels || j.models || []).length + ' 个嵌入模型，选一个或手填')
        } catch (e) { setCfgMsg('获取模型失败：' + String((e && e.message) || e)) }
        finally { setCfgBusy(false) }
      }

      const saveCfg = async () => {
        setCfgBusy(true)
        setCfgMsg('')
        try {
          const r = await fetch('/vector-graph/api/config', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ baseUrl: cfgBase, model: cfgModel, apiKey: cfgKey || undefined }),
          })
          const j = await r.json().catch(() => null)
          if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status))
          setCfg(j); setCfgBase(j.baseUrl || ''); setCfgModel(j.model || ''); setCfgKey('')
          setCfgMsg('已保存，可以直接算啦')
        } catch (e) { setCfgMsg('保存失败：' + String((e && e.message) || e)) }
        finally { setCfgBusy(false) }
      }

      const run = async () => {
        const words = boxes.map(s => String(s || '').trim()).filter(Boolean)
        const t = mode === 'radial' ? (String(target || '').trim() || '天才') : ''
        const all = [...new Set([...(t ? [t] : []), ...words])]
        if (all.length < 2) { setErr('至少输入两项'); return }
        if (all.length > maxItems) { setErr('最多 ' + maxItems + ' 项' + (mode === 'radial' ? '（含中心）' : '') + '，当前 ' + all.length + ' 项；太多了图会糊成一团'); return }
        setBusy(true)
        setErr(null)
        try {
          const r = await fetch('/vector-graph/api/similarity', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ words, target: t }),
          })
          const j = await r.json().catch(() => null)
          if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status))
          setRes(j)
        } catch (e) { setErr(String((e && e.message) || e)) }
        finally { setBusy(false) }
      }

      const downloadPng = async () => {
        if (!res) return
        try {
          const svg = buildSvg(res)
          const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const img = new Image()
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = reject
            img.src = url
          })
          const canvas = document.createElement('canvas')
          canvas.width = 1080
          canvas.height = 900
          canvas.getContext('2d').drawImage(img, 0, 0, 1080, 900)
          URL.revokeObjectURL(url)
          const a = document.createElement('a')
          const d = new Date()
          const stamp = '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0')
          a.download = '我是天才-' + stamp + '.png'
          a.href = canvas.toDataURL('image/png')
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
        } catch (e) { setErr('导出 PNG 失败：' + String((e && e.message) || e)) }
      }

      const table = () => {
        if (!res) return null
        const { words, matrix, targetIndex } = res
        const rows = []
        if (targetIndex >= 0) {
          for (let i = 0; i < words.length; i++) if (i !== targetIndex) rows.push([words[targetIndex], words[i], matrix[targetIndex][i]])
        } else {
          for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) rows.push([words[i], words[j], matrix[i][j]])
        }
        rows.sort((a, b) => b[2] - a[2])
        return h('table', { className: 'vg-table' },
          h('thead', null, h('tr', null, h('th', null, 'A'), h('th', null, 'B'), h('th', null, '余弦相似度'))),
          h('tbody', null, rows.map((r, k) => h('tr', { key: k }, h('td', null, r[0]), h('td', null, r[1]), h('td', null, r[2].toFixed(6)))))
        )
      }

      return h('div', { className: 'vg-page' }, h('style', null, CSS), h('div', { className: 'vg-inner' },
        h('div', { className: 'vg-head' },
          h('div', null,
            h('h1', { className: 'vg-h1' }, '我是天才'),
            h('p', { className: 'vg-sub' }, '计算向量空间中你与「天才」的相似度 · 仅供娱乐'),
            cfg ? h('p', { className: 'vg-sub' }, '当前：' + (cfg.model || '') + (cfg.configured ? ' · API 已配置（' + (cfg.keySource || '') + '）' : ' · 未配置 API Key')) : null
          ),
          h('div', { className: 'vg-row' },
            h('button', { className: 'vg-btn', onClick: () => setShowCfg(x => !x) }, showCfg ? '收起配置' : '⚙ 配置')
          )
        ),
        showCfg ? h('div', { className: 'vg-cfg' },
          h('p', { className: 'vg-cfg-title' }, '配置 Embeddings API（任意 OpenAI 兼容服务）'),
          h('p', { className: 'vg-hint', style: { margin: '0 0 10px' } },
            '需要支持 /v1/embeddings 的嵌入模型 API；普通聊天模型 API（如 DeepSeek 官方）没有嵌入接口，不能用。'
          ),
          h('div', { className: 'vg-row' },
            h('span', null, 'Base URL：'),
            h('input', { className: 'vg-cfg-input', placeholder: 'https://api.siliconflow.cn/v1', value: cfgBase, onChange: (e) => setCfgBase(e.target.value) })
          ),
          h('div', { className: 'vg-row' },
            h('span', null, 'API Key：'),
            h('input', { className: 'vg-cfg-input', type: 'password', placeholder: cfg && cfg.configured ? '已配置（' + (cfg.masked || '••••••••') + '），留空则不改' : '粘贴 API Key', value: cfgKey, onChange: (e) => setCfgKey(e.target.value) })
          ),
          h('div', { className: 'vg-row' },
            h('span', null, '模型：'),
            h('input', { className: 'vg-cfg-input', list: 'vg-model-list', placeholder: '选一个或手填模型名', value: cfgModel, onChange: (e) => setCfgModel(e.target.value) }),
            h('button', { className: 'vg-btn', disabled: cfgBusy, onClick: getModels }, cfgBusy ? '拉取中…' : '获取模型'),
            h('button', { className: 'vg-btn vg-btn-primary', disabled: cfgBusy, onClick: saveCfg }, '保存')
          ),
          modelList.length ? h('div', { className: 'vg-row' },
            h('span', null, '可用模型：'),
            h('select', {
              className: 'vg-cfg-input', value: cfgModel,
              onChange: (e) => setCfgModel(e.target.value),
            }, modelList.map(id => h('option', { key: id, value: id }, id + (/vl/i.test(id) ? '（多模态）' : ''))))
          ) : null,
          h('datalist', { id: 'vg-model-list' }, modelList.map(id => h('option', { key: id, value: id, label: /vl/i.test(id) ? '多模态' : '' }))),
          cfgMsg ? h('div', { className: 'vg-notice' }, cfgMsg) : null,
          h('div', { className: 'vg-hint' },
            '钥匙存在 DSH 凭据库，不回显、不进包；留空则不改。或者填任意兼容服务的 Base URL 与模型。'
          ),
          h('div', { className: 'vg-divider' }),
          h('p', { className: 'vg-invite' },
            '没有嵌入模型 API？',
            h('a', { className: 'vg-link', href: 'https://cloud.siliconflow.cn/i/iMAwn9JZ', target: '_blank', rel: 'noreferrer' }, '点这里注册硅基流动，得 16 元券。')
          )
        ) : null,
        h('div', { className: 'vg-tabs' },
          h('button', { className: 'vg-tab' + (mode === 'radial' ? ' vg-tab-on' : ''), onClick: () => { setMode('radial'); setRes(null) } }, '与目标比（星形图）'),
          h('button', { className: 'vg-tab' + (mode === 'all' ? ' vg-tab-on' : ''), onClick: () => { setMode('all'); setRes(null); setBoxes(arr => arr.slice(0, MAX_ITEMS)) } }, '两两全比（完全图）')
        ),
        mode === 'radial'
          ? h('div', { className: 'vg-row' },
              h('span', null, '中心：'),
              h('input', { className: 'vg-input', style: { maxWidth: 180 }, placeholder: '天才', value: target, onChange: (e) => setTarget(e.target.value) })
            )
          : null,
        h('div', { className: 'vg-row' }, h('span', null, '逐项填写（' + (mode === 'radial' ? '最多 ' + maxItems + ' 项，含中心' : '最多 ' + maxItems + ' 项') + '）：')),
        h('div', { className: 'vg-boxes' },
          boxes.map((v, i) => h('input', {
            key: i, className: 'vg-input', placeholder: placeholders[i] || '',
            value: v, onChange: (e) => setBoxes(arr => arr.map((x, k) => k === i ? e.target.value : x)),
          }))
        ),
        h('div', { className: 'vg-row' },
          h('button', { className: 'vg-btn', disabled: boxes.length >= maxBoxes, onClick: () => setBoxes(arr => [...arr, '']) }, '＋ 加一栏'),
          boxes.length > 1 ? h('button', { className: 'vg-btn', onClick: () => setBoxes(arr => arr.slice(0, -1)) }, '－ 减一栏') : null,
          h('button', { className: 'vg-btn vg-btn-primary', disabled: busy, onClick: run }, busy ? '算着…' : '算一下')
        ),
        err ? h('div', { className: 'vg-notice' }, err) : null,
        res ? h('div', null,
          h('div', { className: 'vg-fighead' },
            h('button', { className: 'vg-btn vg-btn-primary', onClick: downloadPng }, '下载 PNG')
          ),
          h('div', { className: 'vg-card' }, h('div', { className: 'vg-svg', dangerouslySetInnerHTML: { __html: buildSvg(res) } }))
        ) : null,
        table(),
        h('div', { className: 'vg-hint' },
          (res ? '模型：' + res.model + ' · ' + res.dim + ' 维，最多 ' + maxItems + ' 项。' : '最多 ' + maxItems + ' 项。') +
          '线越粗越亮表示相似度越高。'
        )
      ))
    }

    function GraphIcon(props) {
      const size = (props && props.size) || 20
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('circle', { cx: 12, cy: 12, r: 2.6, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 12, cy: 3.5, r: 1.8 }),
        h('circle', { cx: 19.4, cy: 7.8, r: 1.8 }),
        h('circle', { cx: 19.4, cy: 16.2, r: 1.8 }),
        h('circle', { cx: 12, cy: 20.5, r: 1.8 }),
        h('circle', { cx: 4.6, cy: 16.2, r: 1.8 }),
        h('circle', { cx: 4.6, cy: 7.8, r: 1.8 }),
        h('path', { d: 'M12 12 L12 3.5 M12 12 L19.4 7.8 M12 12 L19.4 16.2 M12 12 L12 20.5 M12 12 L4.6 16.2 M12 12 L4.6 7.8' })
      )
    }

    function apply(ctx) {
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: 'vector-graph', order: 16, label: '我是天才',
      }, GraphIcon))
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main', key: 'vector-graph',
      }, VectorPlay))
    }

    return { inject: ['slots'], apply, name: 'vector-graph' }
  },
})
