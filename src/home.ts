import { THEME_NAMES, THEMES } from './themes.js';
import { escapeXml } from './svg.js';

interface HomePageProps {
  origin: string;
  defaultTheme: string;
  defaultLang: string;
  defaultSteamId: string;
  hasApiKey: boolean;
}

export function renderHomePage(props: HomePageProps): string {
  const safeOrigin = escapeXml(props.origin);
  const safeSteamId = escapeXml(props.defaultSteamId || 'demo');
  const safeTheme = escapeXml(props.defaultTheme || 'dark');
  const safeLang = props.defaultLang === 'en' ? 'en' : 'zh';

  const themeOptions = THEME_NAMES.map(
    (name) =>
      `<option value="${name}"${name === safeTheme ? ' selected' : ''}>${escapeXml(
        THEMES[name].label
      )} (${name})</option>`
  ).join('\n            ');

  const statusPill = props.hasApiKey
    ? `<span class="pill pill-ok">STEAM_API_KEY 已配置</span>`
    : `<span class="pill pill-warn">未配置 STEAM_API_KEY（可使用 demo 预览）</span>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Steam Card · 动态 Steam 个人卡片生成服务</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0b1120;
      --surface: #111827;
      --surface-2: #1e293b;
      --border: #263449;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --accent-2: #818cf8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', Roboto, sans-serif;
      background: radial-gradient(circle at top, #172554 0%, var(--bg) 55%);
      color: var(--text);
      min-height: 100vh;
      padding: 36px 20px 64px;
    }
    .container {
      max-width: 980px;
      margin: 0 auto;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 28px;
    }
    h1 {
      margin: 0;
      font-size: 28px;
      letter-spacing: -0.02em;
      background: linear-gradient(90deg, #f8fafc, var(--accent));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .subtitle {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: 14px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid var(--border);
    }
    .pill-ok { background: rgba(74, 222, 128, 0.12); color: #4ade80; border-color: rgba(74, 222, 128, 0.35); }
    .pill-warn { background: rgba(251, 191, 36, 0.12); color: #fbbf24; border-color: rgba(251, 191, 36, 0.35); }
    .grid {
      display: grid;
      grid-template-columns: 340px 1fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid { grid-template-columns: 1fr; }
    }
    .panel {
      background: rgba(17, 24, 39, 0.88);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 20px;
      backdrop-filter: blur(8px);
    }
    .field { margin-bottom: 14px; }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 6px;
    }
    input[type="text"], input[type="number"], select {
      width: 100%;
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: #0f172a;
      color: var(--text);
      font-size: 14px;
      outline: none;
    }
    input:focus, select:focus { border-color: var(--accent); }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .checks {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 6px;
    }
    .check {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      color: var(--text);
      background: var(--surface-2);
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      user-select: none;
    }
    .check input { margin: 0; accent-color: var(--accent); }
    .preview-stage {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 240px;
      padding: 24px;
      border-radius: 12px;
      background-color: #090e1a;
      background-image:
        linear-gradient(45deg, #111827 25%, transparent 25%),
        linear-gradient(-45deg, #111827 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, #111827 75%),
        linear-gradient(-45deg, transparent 75%, #111827 75%);
      background-size: 20px 20px;
      background-position: 0 0, 0 10px, 10px -10px, -10px 0;
      border: 1px solid var(--border);
      margin-bottom: 18px;
      overflow-x: auto;
    }
    .preview-stage img {
      max-width: 100%;
      height: auto;
      display: block;
    }
    .snippet {
      margin-bottom: 12px;
    }
    .snippet-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
      font-size: 12px;
      color: var(--muted);
      font-weight: 600;
    }
    .copy-btn {
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 4px 10px;
      font-size: 11.5px;
      cursor: pointer;
    }
    .copy-btn:hover { border-color: var(--accent); color: var(--accent); }
    pre {
      margin: 0;
      padding: 11px 12px;
      background: #0b1220;
      border: 1px solid var(--border);
      border-radius: 10px;
      color: #cbd5e1;
      font-size: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }
    footer {
      margin-top: 28px;
      text-align: center;
      font-size: 12.5px;
      color: var(--muted);
    }
    code { color: var(--accent); }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>Steam Card</h1>
        <p class="subtitle">动态 Steam 个人资料 SVG 卡片服务 · 同时支持 Cloudflare Workers 与 Vercel 部署</p>
      </div>
      ${statusPill}
    </header>

    <div class="grid">
      <div class="panel">
        <div class="field">
          <label for="steamid">SteamID64 / 自定义 URL / Profile 链接（输入 demo 可预览）</label>
          <input id="steamid" type="text" value="${safeSteamId}" placeholder="76561198... 或 gabelogannewell 或 demo" />
        </div>
        <div class="row">
          <div class="field">
            <label for="theme">主题</label>
            <select id="theme">
              ${themeOptions}
            </select>
          </div>
          <div class="field">
            <label for="lang">语言</label>
            <select id="lang">
              <option value="zh"${safeLang === 'zh' ? ' selected' : ''}>中文 (zh)</option>
              <option value="en"${safeLang === 'en' ? ' selected' : ''}>English (en)</option>
            </select>
          </div>
        </div>
        <div class="row">
          <div class="field">
            <label for="radius">圆角半径</label>
            <input id="radius" type="number" min="0" max="28" value="14" />
          </div>
          <div class="field">
            <label for="title">自定义标题（可选）</label>
            <input id="title" type="text" placeholder="留空使用 Steam 昵称" />
          </div>
        </div>
        <div class="field">
          <label>外观选项</label>
          <div class="checks">
            <label class="check"><input id="compact" type="checkbox" />紧凑模式</label>
            <label class="check"><input id="transparent" type="checkbox" />透明背景</label>
            <label class="check"><input id="border" type="checkbox" checked />显示边框</label>
          </div>
        </div>
        <div class="field" style="margin-bottom:0">
          <label>隐藏模块</label>
          <div class="checks">
            <label class="check"><input name="hide" type="checkbox" value="avatar" />头像</label>
            <label class="check"><input name="hide" type="checkbox" value="level" />等级</label>
            <label class="check"><input name="hide" type="checkbox" value="stats" />统计</label>
            <label class="check"><input name="hide" type="checkbox" value="recent" />最近游戏</label>
            <label class="check"><input name="hide" type="checkbox" value="status" />状态</label>
            <label class="check"><input name="hide" type="checkbox" value="footer" />页脚</label>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="preview-stage">
          <img id="preview" src="/api/card?steamid=${encodeURIComponent(props.defaultSteamId || 'demo')}&theme=${encodeURIComponent(props.defaultTheme || 'dark')}&lang=${safeLang}" alt="Steam Card Preview" />
        </div>

        <div class="snippet">
          <div class="snippet-head">
            <span>SVG URL</span>
            <button class="copy-btn" data-target="out-url">复制</button>
          </div>
          <pre id="out-url"></pre>
        </div>

        <div class="snippet">
          <div class="snippet-head">
            <span>Markdown (GitHub README)</span>
            <button class="copy-btn" data-target="out-md">复制</button>
          </div>
          <pre id="out-md"></pre>
        </div>

        <div class="snippet" style="margin-bottom:0">
          <div class="snippet-head">
            <span>HTML</span>
            <button class="copy-btn" data-target="out-html">复制</button>
          </div>
          <pre id="out-html"></pre>
        </div>
      </div>
    </div>

    <footer>
      API 端点：<code>/api/card</code> · <code>/card/:id.svg</code> · <code>/api/profile</code> · <code>/api/health</code>
    </footer>
  </div>

  <script>
    const origin = ${JSON.stringify(safeOrigin)};
    const el = (id) => document.getElementById(id);

    function buildPath() {
      const params = new URLSearchParams();
      const steamid = el('steamid').value.trim() || 'demo';
      params.set('steamid', steamid);
      params.set('theme', el('theme').value);
      params.set('lang', el('lang').value);
      const radius = el('radius').value.trim();
      if (radius && radius !== '14') params.set('radius', radius);
      const title = el('title').value.trim();
      if (title) params.set('title', title);
      if (el('compact').checked) params.set('compact', 'true');
      if (el('transparent').checked) params.set('transparent', 'true');
      if (!el('border').checked) params.set('border', 'false');
      const hidden = Array.from(document.querySelectorAll('input[name="hide"]:checked')).map((i) => i.value);
      if (hidden.length > 0) params.set('hide', hidden.join(','));
      return '/api/card?' + params.toString();
    }

    let timer;
    function update() {
      const path = buildPath();
      const fullUrl = origin + path;
      el('out-url').textContent = fullUrl;
      el('out-md').textContent = '![Steam Card](' + fullUrl + ')';
      el('out-html').textContent = '<img src="' + fullUrl + '" alt="Steam Card" />';
      clearTimeout(timer);
      timer = setTimeout(() => { el('preview').src = path; }, 180);
    }

    document.querySelectorAll('input, select').forEach((node) => {
      node.addEventListener('input', update);
      node.addEventListener('change', update);
    });

    document.querySelectorAll('.copy-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = el(btn.dataset.target).textContent;
        try {
          await navigator.clipboard.writeText(text);
          const orig = btn.textContent;
          btn.textContent = '已复制';
          setTimeout(() => { btn.textContent = orig; }, 1200);
        } catch {}
      });
    });

    update();
  </script>
</body>
</html>`;
}
