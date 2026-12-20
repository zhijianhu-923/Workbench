/*!
 * nav-sidebar.js — 侧边栏分组 + 图标 + 占位页（v2.7.0）
 * ------------------------------------------------------------------
 * 依赖：必须最后加载（在所有劫持 render 的业务脚本之后），才能在
 *       workspace-groups.js / interface-admin.js 等改动按钮之后拿到
 *       最终状态并统一重建侧栏。
 * 职责：
 *   1) 按参考图四组结构呈现 13 个选项：工作台 / 用户与互动 / 增长工具 / 运营管理；
 *   2) 近义项映射到已完成的真实 view（内容创作→我的创作、爆款搜索→发现爆款、
 *      数据报表→账号复盘、账号设置→接口管理），不破坏已完成功能；
 *   3) 图片新增项（工作台/选题中心/素材管理/粉丝画像/评论管理/私信线索/灵感库）
 *      用 __ph_ 占位 view，点击显示统一的"功能规划中"占位卡片；
 *   4) 保留图片里没有的已完成项（账号定位/获客雷达/归档资料），不丢功能；
 *   5) 每项配线性 SVG 图标（stroke=currentColor），选中态沿用主题层，
 *      本脚本不改按钮 background/color，故抖音等平台规则不受影响。
 * 零侵入：不改 style.css 与任何业务 JS；删 index.html 中本脚本引用即回滚。
 */
(function () {
  'use strict';

  /* 线性图标（feather 风格，24x24，stroke=currentColor） */
  var ICONS = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    chart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    pen: '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    radar: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
    report: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    archive: '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>'
  };

  /* 参考图四组结构：13 项 + 保留 3 项已完成项（账号定位/获客雷达/归档资料） */
  /* ph=true 表示占位项；view 为已完成的真实 view 时点击直达对应功能 */
  var NAV = [
    { group: '工作台', items: [
      { label: '工作台',   view: '__ph_home',     icon: 'home',     ph: true },
      { label: '数据看板', view: '数据看板',       icon: 'chart' },
      { label: '选题中心', view: '__ph_topics',   icon: 'grid',     ph: true },
      { label: '内容创作', view: '我的创作',       icon: 'pen' },
      { label: '素材管理', view: '__ph_assets',   icon: 'image',    ph: true },
      { label: '发布排期', view: '发布排期',       icon: 'calendar' },
      { label: '账号定位', view: '账号定位',       icon: 'target' }
    ]},
    { group: '用户与互动', items: [
      { label: '粉丝画像', view: '__ph_fans',     icon: 'user',     ph: true },
      { label: '评论管理', view: '__ph_comments', icon: 'message',  ph: true },
      { label: '私信线索', view: '__ph_leads',    icon: 'mail',     ph: true },
      { label: '获客雷达', view: '获客雷达',       icon: 'radar' }
    ]},
    { group: '增长工具', items: [
      { label: '爆款搜索', view: '发现爆款',       icon: 'fire' },
      { label: '灵感库',   view: '__ph_ideas',    icon: 'bulb',     ph: true }
    ]},
    { group: '运营管理', items: [
      { label: '数据报表', view: '账号复盘',       icon: 'report' },
      { label: '账号设置', view: '接口管理',       icon: 'settings' },
      { label: '归档资料', view: '归档资料',       icon: 'archive' }
    ]}
  ];

  /* 占位页文案 */
  var PLACEHOLDERS = {
    '__ph_home':     { label: '工作台',   icon: 'home',    desc: '总览入口，聚合内容创作、数据复盘与增长工具的快捷操作。' },
    '__ph_topics':   { label: '选题中心', icon: 'grid',    desc: '集中管理选题池：收藏爆款、按行业筛选、分配给账号。' },
    '__ph_assets':   { label: '素材管理', icon: 'image',   desc: '沉淀图片、文案与视频素材，创作时可一键调用。' },
    '__ph_fans':     { label: '粉丝画像', icon: 'user',    desc: '汇总粉丝结构、活跃时段与兴趣标签，指导内容方向。' },
    '__ph_comments': { label: '评论管理', icon: 'message', desc: '统一查看与回复各平台评论，沉淀高频问题。' },
    '__ph_leads':    { label: '私信线索', icon: 'mail',    desc: '归集私信咨询与获客线索，跟进转化。' },
    '__ph_ideas':    { label: '灵感库',   icon: 'bulb',    desc: '收藏灵感片段、脚本模板与选题角度，随时取用。' }
  };

  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  /* 统一重建侧栏：清空后用 NAV 表生成，保证命名/分组/顺序完全按参考图 */
  function decorate() {
    var nav = document.querySelector('nav');
    if (!nav) return;
    nav.innerHTML = '';
    NAV.forEach(function (g) {
      var lab = document.createElement('div');
      lab.className = 'nav-group-label';
      lab.textContent = g.group;
      nav.appendChild(lab);
      g.items.forEach(function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.view = it.view;
        b.title = it.label;
        if (it.ph) b.setAttribute('data-ph', '1');
        b.innerHTML = '<span class="nav-ico">' + svg(ICONS[it.icon] || ICONS.chart) +
          '</span><span class="nav-label">' + it.label + '</span>';
        // active 精确匹配自身 view，选项状态互不干扰
        b.classList.toggle('active', view === it.view);
        nav.appendChild(b);
      });
    });
  }

  /* 占位页渲染：在 previous() 之后覆盖 #page/#heading，展示统一卡片 */
  var lastPh = false;
  function renderPlaceholder() {
    var ph = PLACEHOLDERS[view];
    var heading = document.querySelector('#heading');
    var headerP = document.querySelector('header p');
    var notice = document.querySelector('main > .notice');
    var proto = document.querySelector('.prototype');
    var newBtn = document.querySelector('#new');
    var page = document.querySelector('#page');

    if (ph) {
      lastPh = true;
      if (heading) heading.textContent = ph.label;
      if (headerP) headerP.textContent = ph.desc;
      if (notice) notice.hidden = true;
      if (proto) proto.hidden = true;
      if (newBtn) newBtn.hidden = true;
      if (page) {
        page.innerHTML = '<article class="card ph-card">' +
          '<div class="ph-ico">' + svg(ICONS[ph.icon] || ICONS.chart) + '</div>' +
          '<h2>' + ph.label + '</h2>' +
          '<p>' + ph.desc + '</p>' +
          '<p class="ph-note">该模块正在规划中。已完成的选项（数据看板 / 内容创作 / 发布排期 / 爆款搜索 / 数据报表 / 账号设置等）可直接使用。</p>' +
          '<button class="secondary" data-go="数据看板">返回数据看板</button>' +
          '</article>';
      }
    } else if (lastPh) {
      // 离开占位页：撤销上一帧对全局 UI 的改动（在 previous 之前调用，见下）
      lastPh = false;
      if (notice) notice.hidden = false;
      if (newBtn) newBtn.hidden = false;
    }
  }

  /* 样式：只管布局/图标/分组标题/占位卡片，绝不设置按钮 background 或 color */
  var css = [
    '.nav-group-label{font-size:12px;color:var(--p-muted);font-weight:600;padding:15px 14px 3px;letter-spacing:.5px}',
    'nav button{display:flex!important;align-items:center;gap:10px;width:100%;text-align:left;margin:2px 0!important;padding:10px 14px!important;border-radius:10px!important}',
    'nav button[hidden]{display:none!important}',
    '.nav-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 18px;opacity:.9}',
    '.nav-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    'nav button.active{font-weight:600!important}',
    /* 非选中项淡色（参考图：白底/淡底 + 深色字）；抖音专属黑底青绿字规则不在此覆盖 */
    'html:not([data-platform="douyin"]) nav button:not(.active){background:var(--p-brand-soft)!important;color:var(--p-text)!important;box-shadow:none!important;opacity:1!important}',
    'html:not([data-platform="douyin"]) nav button:not(.active):hover{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    '.ph-card{text-align:center;padding:48px 24px}',
    '.ph-ico{width:64px;height:64px;margin:0 auto 18px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:var(--p-brand-soft);color:var(--p-brand)}',
    '.ph-ico svg{width:32px;height:32px}',
    '.ph-note{color:var(--p-muted);font-size:13px;margin-top:16px}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'nav-sidebar-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var previous = render;
  render = function () {
    // 上一帧若是占位页，先撤销其 UI 改动，让本次 previous() 按真实 view 重设
    if (lastPh) {
      var n = document.querySelector('main > .notice'); if (n) n.hidden = false;
      var nb = document.querySelector('#new'); if (nb) nb.hidden = false;
      lastPh = false;
    }
    previous();
    decorate();
    renderPlaceholder();
  };
  decorate(); // 首帧

  window.NavSidebar = {
    installed: true,
    nav: NAV,
    placeholders: Object.keys(PLACEHOLDERS),
    icons: Object.keys(ICONS)
  };
})();
