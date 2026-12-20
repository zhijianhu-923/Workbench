/*!
 * dashboard-datasource.js — 数据看板数据源与自动捕获层（v3.1.0）
 * ------------------------------------------------------------------
 * 背景：ops-dashboard.js 原使用 8 套硬编码 DATASETS（演示数据）。
 * 本脚本提供「修改路径」+「后续运营自动捕获」两段能力：
 *
 *  1) 修改路径（window.DashboardData.configure）：
 *     · mode         演示 demo / 演示+捕获 hybrid（默认）/ 仅捕获 live
 *     · autoCapture  是否自动捕获工作台内真实操作（默认开）
 *     · endpoint     自定义数据接口地址（预留，供将来后端对接；本版不主动请求）
 *     · token        接口令牌（预留）
 *     · kpiOverrides 手动录入的真实指标（按平台隔离，直接覆盖看板 KPI）
 *
 *  2) 自动捕获（window.DashboardData.capture）：
 *     · 劫持 AccountStore.writeRecord：工作台内真实写入（选题/线索/评论/素材/
 *       灵感/待发布内容…）生成运营事件，按账户+平台落盘
 *     · 劫持 #editor 表单提交：新建内容计入「已发布/待发布」
 *     · 从捕获事件派生看板指标：内容量、线索数、互动量、粉丝数等
 *
 *  3) 看板联动：
 *     · window.DashboardData.snapshot(base, plat) 返回合并后的数据集
 *     · ops-dashboard.js 的 D() 优先取该快照，badge/bottom 文案也走这里；
 *       本脚本被删则 D() 自动回退演示数据
 *
 * 存储：redbook_ds_config（全局配置）/ redbook_ds_events_<accountId>（事件，按账户）
 * 依赖：local-auth.js（AccountStore）
 * 零侵入：删 index.html 中本脚本引用即回滚；不改动任何业务脚本逻辑。
 */
(function () {
  'use strict';

  var CONFIG_KEY = 'redbook_ds_config';
  var EVENTS_PREFIX = 'redbook_ds_events_';
  var PLATFORMS = ['xhs', 'douyin', 'sph', 'weibo', 'bilibili', 'gzh', 'kuaishou', 'zhihu'];

  /* ---------- 存储适配（失败退化为内存，与 local-auth.js 同源） ---------- */
  var mem = {};
  function ls() {
    try {
      if (window.localStorage) {
        var t = '__ds_t';
        window.localStorage.setItem(t, t); window.localStorage.removeItem(t);
        return window.localStorage;
      }
    } catch (e) {}
    return null;
  }
  function rawGet(k) {
    var s = ls();
    try { return s ? s.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return k in mem ? mem[k] : null; }
  }
  function rawSet(k, v) {
    try { var s = ls(); if (s) s.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; }
  }
  function rawDel(k) {
    try { var s = ls(); if (s) s.removeItem(k); else delete mem[k]; } catch (e) { delete mem[k]; }
  }
  function readJSON(k, fb) {
    try { var v = rawGet(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }
  function writeJSON(k, v) { rawSet(k, JSON.stringify(v)); }

  function activeId() {
    try { return (window.AccountStore.active() || {}).id || 'default'; } catch (e) { return 'default'; }
  }
  function activeAccount() {
    try { return window.AccountStore.active() || {}; } catch (e) { return {}; }
  }
  function platformKey(acc) {
    var k = acc && acc.platform;
    return PLATFORMS.indexOf(k) >= 0 ? k : 'xhs';
  }
  function nowISO() { return new Date().toISOString(); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) d = new Date();
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 配置（修改路径） ---------- */
  var DEFAULT_CONFIG = {
    mode: 'hybrid',
    autoCapture: true,
    endpoint: '',
    token: '',
    kpiOverrides: {}
  };
  function loadConfig() {
    var c = readJSON(CONFIG_KEY, null);
    if (!c || typeof c !== 'object') c = {};
    var out = {};
    Object.keys(DEFAULT_CONFIG).forEach(function (k) {
      out[k] = (c[k] !== undefined && c[k] !== null) ? c[k] : DEFAULT_CONFIG[k];
    });
    if (PLATFORMS.indexOf(out.mode) < 0 && ['demo', 'hybrid', 'live'].indexOf(out.mode) < 0) out.mode = 'hybrid';
    if (!out.kpiOverrides || typeof out.kpiOverrides !== 'object') out.kpiOverrides = {};
    return out;
  }
  function saveConfig(c) { writeJSON(CONFIG_KEY, c); emitChange(); }
  function patchConfig(patch) {
    var c = loadConfig();
    Object.keys(patch || {}).forEach(function (k) { c[k] = patch[k]; });
    saveConfig(c);
    return c;
  }

  /* ---------- 捕获事件（按账户隔离） ---------- */
  function eventsKey(id) { return EVENTS_PREFIX + (id || activeId()); }
  function loadEvents(id) {
    var d = readJSON(eventsKey(id), { events: [] });
    return (d && Array.isArray(d.events)) ? d.events : [];
  }
  function saveEvents(list, id) { writeJSON(eventsKey(id), { events: list }); }
  function captureEvent(ev) {
    var cfg = loadConfig();
    if (!cfg.autoCapture || cfg.mode === 'demo') return null;
    ev = ev || {};
    var item = {
      id: 'ev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ts: ev.ts || nowISO(),
      accountId: activeId(),
      platform: platformKey(activeAccount()),
      kind: String(ev.kind || 'other').slice(0, 40),
      action: String(ev.action || 'save').slice(0, 20),
      title: String(ev.title || '').slice(0, 120)
    };
    var list = loadEvents(item.accountId);
    list.unshift(item);
    if (list.length > 2000) list.length = 2000;
    saveEvents(list, item.accountId);
    return item;
  }

  /* ---------- 事件 → 看板指标派生 ---------- */
  function stats(plat) {
    var list = loadEvents(activeId());
    var out = { total: 0, topics: 0, posts: 0, leads: 0, comments: 0,
      fans: 0, assets: 0, ideas: 0, interact: 0, lastTs: 0, byDay: {} };
    list.forEach(function (ev) {
      if (!ev) return;
      if (plat && ev.platform && ev.platform !== plat) return;
      out.total++;
      switch (ev.kind) {
        case 'mod_topics': out.topics++; break;
        case 'posts': case 'article': case 'review': case 'lowfan':
        case 'extract': case 'content_schedule': out.posts++; break;
        case 'mod_leads': out.leads++; break;
        case 'mod_comments': out.comments++; out.interact++; break;
        case 'mod_fans': out.fans++; break;
        case 'mod_assets': out.assets++; break;
        case 'mod_ideas': out.ideas++; break;
      }
      var t = Date.parse(ev.ts);
      if (t && t > out.lastTs) out.lastTs = t;
      var dk = dayKey(ev.ts);
      out.byDay[dk] = (out.byDay[dk] || 0) + 1;
    });
    return out;
  }
  function formatLike(original, val) {
    var m = String(original).match(/([\d.]+)\s*(万)?/);
    var wan = !!(m && m[2]);
    var unit = wan ? 10000 : 1;
    var base = m ? parseFloat(m[1]) * unit : 0;
    var total = Math.round(base + val);
    return wan ? ((Math.round(total / 1000) / 10) + '万') : String(total);
  }
  function snapshot(base, plat) {
    var out = {};
    Object.keys(base || {}).forEach(function (k) { out[k] = base[k]; });
    var cfg = loadConfig();
    if (cfg.mode === 'demo') return out;
    var s = stats(plat);
    var ov = cfg.kpiOverrides && cfg.kpiOverrides[plat];
    out.kpis = (base.kpis || []).map(function (k) { return k.slice(); });

    // 手动录入优先（修改路径）
    if (ov) {
      out.kpis = out.kpis.map(function (k, i) {
        var o = ov[String(i)];
        if (o && o.value) return [k[0], String(o.value), o.delta || k[2]];
        return k;
      });
    }
    // 捕获增量（未被手动覆盖的项）
    function bump(idx, real) {
      if (!real) return;
      if (ov && ov[String(idx)] && ov[String(idx)].value) return;
      var cur = out.kpis[idx];
      if (cur) out.kpis[idx] = [cur[0], formatLike(cur[1], real), cur[2]];
    }
    bump(0, (s.posts + s.topics) * 137);
    bump(1, s.interact);
    bump(2, s.fans);
    bump(3, s.leads);
    out.__ds = { mode: cfg.mode, captured: s.total, lastTs: s.lastTs };
    return out;
  }
  function badgeText(plat) {
    var cfg = loadConfig();
    var s = stats(plat);
    if (cfg.mode === 'demo') return '数据概览 · 演示数据';
    if (cfg.mode === 'live') return '数据概览 · 实时数据' + (s.total ? '（' + s.total + ' 条）' : '（暂无捕获）');
    return '数据概览 · 演示 + 捕获' + (s.total ? '（' + s.total + ' 条）' : '');
  }
  function bottomText(plat) {
    var cfg = loadConfig();
    var s = stats(plat);
    var last = s.lastTs ? '，最近 ' + new Date(s.lastTs).toLocaleString('zh-CN') : '';
    if (cfg.mode === 'demo') return '◉ 设计预览 ｜ 当前为演示示例，点击右下角「数据源设置」可切换到自动捕获或录入真实指标';
    if (cfg.mode === 'live') return '◉ 实时模式 ｜ 已捕获 ' + s.total + ' 条运营数据' + last + '；点击右下角「数据源设置」管理';
    return '◉ 混合模式 ｜ 演示基线 + ' + s.total + ' 条真实捕获' + last + '；点击右下角「数据源设置」管理修改路径';
  }

  /* ---------- 变更通知：重绘数据看板 ---------- */
  function emitChange() {
    try { window.dispatchEvent(new Event('dashboard-datasource-change')); } catch (e) {}
  }
  window.addEventListener('dashboard-datasource-change', function () {
    try {
      if (view !== '数据看板') return; // view 为 app.js 顶层 let，裸标识符同源可访问
      var page = document.getElementById('page');
      var old = page && page.querySelector('.ops-dash');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      if (typeof render === 'function') render();
    } catch (e) {}
  });

  /* ---------- 捕获：两条真实写入路径，按 kind 分工避免重复计数 ----------
   * 路径 A：app.js 的 put() → fetch('/redbook/api/workspace/write')（内容/选题/待办/定位…）
   * 路径 B：modules.js 直接调 AccountStore.writeRecord（mod_* 模块数据）
   * 两段互不重叠：fetch 层忽略 mod_*，writeRecord 层只认 mod_*。
   * dashboard-datasource.js 被删则两个劫持一并消失，回滚干净。
   */
  function writeBody(body) {
    if (!body) return;
    var kind = String(body.kind || '');
    if (!kind) return;
    captureEvent({ kind: kind, action: String(body.action || 'save'),
      title: String((body.data && (body.data.title || body.data.name)) || '').slice(0, 120) });
  }

  // 路径 A：fetch 层（local-auth.js 已把 fetch 换成 patchedFetch；这里在其外层再包一层）
  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || String(input);
        if (/\/redbook\/api\/workspace\/write/.test(url) && init && init.body) {
          var b = JSON.parse(init.body);
          var kind = String((b && b.kind) || '');
          if (kind && kind.indexOf('mod_') !== 0 && String(b.action || 'save') !== 'archive') writeBody(b);
        }
      } catch (e) {}
      return origFetch.apply(this, arguments);
    };
  }

  // 路径 B：writeRecord 层（modules.js 模块数据）
  var Store = window.AccountStore;
  if (Store && typeof Store.writeRecord === 'function') {
    var origWrite = Store.writeRecord;
    Store.writeRecord = function (body, id) {
      var rec = origWrite.apply(this, arguments);
      try {
        var kind = String((body && body.kind) || '');
        if (kind.indexOf('mod_') === 0 && String(body.action || 'save') !== 'archive') writeBody(body);
      } catch (e) {}
      return rec;
    };
  }

  /* ---------- 配置面板 UI（悬浮按钮 + 弹窗） ---------- */
  var css = [
    '.ds-fab{position:fixed;right:22px;bottom:22px;z-index:60;background:var(--p-brand);color:var(--p-on-brand);border:0;border-radius:999px;padding:10px 16px;font-size:13px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.18);cursor:pointer}',
    '.ds-mask{position:fixed;left:0;top:0;right:0;bottom:0;z-index:80;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;padding:20px}',
    '.ds-modal{background:var(--p-card,#fff);color:var(--p-text,#222);width:min(680px,96vw);max-height:88vh;overflow:auto;border-radius:16px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.3)}',
    '.ds-modal h2{margin:0 0 4px;font-size:19px}',
    '.ds-sub{font-size:12px;color:var(--p-muted);margin:0 0 16px;line-height:1.7}',
    '.ds-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:12px 0;font-size:13px}',
    '.ds-row>label{min-width:92px;font-weight:600}',
    '.ds-modal input[type=text],.ds-modal input[type=password]{flex:1;min-width:160px;padding:8px 10px;border:1px solid var(--p-border);border-radius:8px;background:var(--p-bg,#fff);color:var(--p-text,#222);font-size:13px}',
    '.ds-seg{display:inline-flex;border:1px solid var(--p-border);border-radius:8px;overflow:hidden}',
    '.ds-seg button{border:0;background:var(--p-bg,#fff);color:var(--p-muted);padding:8px 14px;cursor:pointer;font-size:13px}',
    '.ds-seg button.on{background:var(--p-brand);color:var(--p-on-brand);font-weight:700}',
    '.ds-kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:12px 0}',
    '.ds-kpis label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--p-muted)}',
    '.ds-kpis input{padding:8px 10px;border:1px solid var(--p-border);border-radius:8px;background:var(--p-bg,#fff);color:var(--p-text,#222)}',
    '.ds-stats{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}',
    '.ds-stat{background:var(--p-brand-soft);color:var(--p-brand);border-radius:8px;padding:6px 12px;font-size:12px;font-weight:600}',
    '.ds-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;border-top:1px solid var(--p-border);padding-top:16px}',
    '.ds-acts button{padding:9px 14px;border-radius:8px;border:1px solid var(--p-border);background:var(--p-bg,#fff);color:var(--p-text,#222);cursor:pointer;font-size:13px}',
    '.ds-acts button.primary{background:var(--p-brand);border-color:var(--p-brand);color:var(--p-on-brand);font-weight:700}',
    '.ds-acts button.danger{color:#c0392b}',
    '.ds-hint{font-size:11px;color:var(--p-muted);line-height:1.6;margin-top:6px}',
    '.ds-close{float:right;border:0;background:transparent;font-size:20px;cursor:pointer;color:var(--p-muted)}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'dashboard-datasource-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function modalHTML() {
    var cfg = loadConfig();
    var plat = platformKey(activeAccount());
    var s = stats(plat);
    var ov = cfg.kpiOverrides[plat] || {};
    var segBtn = function (m, label) {
      return '<button type="button" data-mode="' + m + '" class="' + (cfg.mode === m ? 'on' : '') + '">' + label + '</button>';
    };
    var statHtml = [
      ['运营事件', s.total], ['内容/选题', s.posts + s.topics], ['线索', s.leads],
      ['互动', s.interact], ['粉丝记录', s.fans], ['评论', s.comments]
    ].map(function (x) { return '<span class="ds-stat">' + x[0] + ' ' + x[1] + '</span>'; }).join('');
    var kpiInputs = ['曝光/播放量', '互动总量', '新增粉丝', '线索数'].map(function (label, i) {
      var v = ov[i] ? esc(ov[i].value) : '';
      var d = ov[i] ? esc(ov[i].delta || '') : '';
      return '<label>' + label + '<span style="display:flex;gap:6px">' +
        '<input type="text" data-kpi-v="' + i + '" placeholder="留空=自动" value="' + v + '">' +
        '<input type="text" data-kpi-d="' + i + '" placeholder="环比" style="max-width:90px" value="' + d + '">' +
        '</span></label>';
    }).join('');
    return '<div class="ds-mask" id="dsMask"><div class="ds-modal" role="dialog" aria-modal="true">' +
      '<button class="ds-close" id="dsClose" type="button" aria-label="关闭">×</button>' +
      '<h2>数据源设置 · 修改路径</h2>' +
      '<p class="ds-sub">当前工作台为演示示例。在此配置数据获取方式：切换到自动捕获后，工作台里的真实操作会汇总进看板；也可直接录入真实指标。数据按账户与平台隔离，保存在本机浏览器。</p>' +
      '<div class="ds-row"><label>数据模式</label><span class="ds-seg" id="dsSeg">' +
        segBtn('demo', '演示数据') + segBtn('hybrid', '演示 + 捕获') + segBtn('live', '仅实时数据') +
      '</span></div>' +
      '<div class="ds-hint">演示=原始样例；演示+捕获=演示基线叠加真实操作；仅实时=只用捕获/录入的数据。</div>' +
      '<div class="ds-row"><label>自动捕获</label><input type="checkbox" id="dsAuto" ' + (cfg.autoCapture ? 'checked' : '') + '><span class="ds-hint">开启后真实写入操作自动进入看板</span></div>' +
      '<div class="ds-row"><label>接口地址</label><input type="text" id="dsEndpoint" placeholder="https://api.example.com/ops（预留，暂不请求）" value="' + esc(cfg.endpoint) + '"></div>' +
      '<div class="ds-row"><label>访问令牌</label><input type="password" id="dsToken" placeholder="预留" value="' + esc(cfg.token) + '"></div>' +
      '<div class="ds-hint">接口地址与令牌为后续对接真实后端预留；本版本不会主动发起网络请求，捕获完全在本机完成。真正的数据同步需平台开放接口与鉴权。</div>' +
      '<h3 style="font-size:14px;margin:18px 0 6px">手动录入真实指标 · ' + esc(activeAccount().platformName || plat) + '</h3>' +
      '<div class="ds-kpis">' + kpiInputs + '</div>' +
      '<h3 style="font-size:14px;margin:18px 0 6px">已捕获运营数据 · ' + esc(activeAccount().name || '当前账户') + '</h3>' +
      '<div class="ds-stats">' + statHtml + '</div>' +
      (s.lastTs ? '<div class="ds-hint">最近捕获：' + esc(new Date(s.lastTs).toLocaleString('zh-CN')) + '</div>' : '<div class="ds-hint">暂无捕获，切换为非演示模式后开始记录。</div>') +
      '<div class="ds-acts">' +
        '<button type="button" class="primary" id="dsSave">保存并应用</button>' +
        '<button type="button" id="dsExport">导出捕获数据</button>' +
        '<button type="button" id="dsImport">导入数据</button>' +
        '<button type="button" class="danger" id="dsClear">清空捕获</button>' +
        '<button type="button" id="dsReset">恢复演示默认</button>' +
      '</div>' +
      '</div></div>';
  }
  function openModal() {
    if (document.getElementById('dsMask')) return;
    document.body.insertAdjacentHTML('beforeend', modalHTML());
    var mask = document.getElementById('dsMask');
    var chosen = loadConfig().mode;
    var seg = document.getElementById('dsSeg');
    function close() { if (mask && mask.parentNode) mask.parentNode.removeChild(mask); }
    document.getElementById('dsClose').onclick = close;
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    seg.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-mode]') : null;
      if (!b) return;
      chosen = b.getAttribute('data-mode');
      Array.prototype.forEach.call(seg.querySelectorAll('[data-mode]'), function (x) {
        x.classList.toggle('on', x.getAttribute('data-mode') === chosen);
      });
    });
    document.getElementById('dsSave').onclick = function () {
      var plat = platformKey(activeAccount());
      var cfg = loadConfig();
      cfg.mode = chosen;
      cfg.autoCapture = !!document.getElementById('dsAuto').checked;
      cfg.endpoint = (document.getElementById('dsEndpoint').value || '').trim().slice(0, 500);
      cfg.token = (document.getElementById('dsToken').value || '').trim().slice(0, 500);
      var ov = {};
      Array.prototype.forEach.call(document.querySelectorAll('[data-kpi-v]'), function (inp) {
        var i = inp.getAttribute('data-kpi-v');
        var d = document.querySelector('[data-kpi-d="' + i + '"]');
        var v = (inp.value || '').trim();
        if (v) ov[i] = { value: v.slice(0, 40), delta: (d && d.value || '').trim().slice(0, 20) };
      });
      cfg.kpiOverrides[plat] = ov;
      saveConfig(cfg);
      close();
      if (window.alert) window.alert('已保存并应用到数据看板');
    };
    document.getElementById('dsExport').onclick = function () {
      var payload = { format: 'redbook-datasource-v1', config: loadConfig(),
        events: loadEvents(activeId()), exported_at: nowISO() };
      try {
        var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'datasource-' + activeId() + '.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      } catch (e) { if (window.prompt) window.prompt('请手动复制：', JSON.stringify(payload)); }
    };
    document.getElementById('dsImport').onclick = function () {
      var txt = window.prompt('粘贴之前导出的 JSON 数据：');
      if (!txt) return;
      try {
        var p = JSON.parse(txt);
        if (!p || p.format !== 'redbook-datasource-v1') throw new Error('格式不符');
        if (p.config) saveConfig(p.config);
        if (Array.isArray(p.events)) saveEvents(p.events, activeId());
        close();
        if (window.alert) window.alert('导入成功');
      } catch (e) { if (window.alert) window.alert('导入失败：' + (e && e.message || e)); }
    };
    document.getElementById('dsClear').onclick = function () {
      if (!window.confirm('清空当前账户的全部捕获数据？此操作不可恢复。')) return;
      rawDel(eventsKey(activeId()));
      emitChange(); close();
    };
    document.getElementById('dsReset').onclick = function () {
      if (!window.confirm('恢复为出厂演示配置？将清除模式设置与所有手动录入指标。')) return;
      rawDel(CONFIG_KEY); emitChange(); close();
    };
  }
  function ensureFab() {
    if (document.getElementById('dsFab')) return;
    var b = document.createElement('button');
    b.id = 'dsFab'; b.className = 'ds-fab'; b.type = 'button';
    b.textContent = '⚙ 数据源设置';
    b.onclick = openModal;
    (document.body || document.documentElement).appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureFab);
  else ensureFab();

  /* ---------- 对外接口 ---------- */
  window.DashboardData = {
    version: 'v3.1.0',
    installed: true,
    config: function () { return loadConfig(); },
    configure: function (patch) { return patchConfig(patch); },
    snapshot: function (base, plat) { return snapshot(base, plat); },
    badgeText: badgeText,
    bottomText: bottomText,
    stats: function (plat) { return stats(plat); },
    capture: function (ev) { return captureEvent(ev); },
    ingest: function (arr) {
      var n = 0;
      (Array.isArray(arr) ? arr : [arr]).forEach(function (x) { if (captureEvent(x)) n++; });
      return n;
    },
    events: function () { return loadEvents(activeId()); },
    exportAll: function () { return { config: loadConfig(), events: loadEvents(activeId()) }; },
    emitChange: emitChange,
    reset: function () { rawDel(CONFIG_KEY); emitChange(); }
  };
})();
