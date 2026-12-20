/*!
 * nav-sidebar.js — 侧边栏分组 + 图标样式层（v2.5.0）
 * ------------------------------------------------------------------
 * 依赖：必须最后加载（在所有劫持 render 的业务脚本之后），才能在
 *       workspace-groups.js 改名/隐藏按钮之后拿到最终导航状态。
 * 职责：
 *   1) 保留全部现有导航项，按「工作台 / 用户与互动 / 增长工具 / 运营管理」四组归类；
 *   2) 每项配线性 SVG 图标（stroke=currentColor，自动跟随主题色与选中态）；
 *   3) 选中态沿用主题层（--p-brand 粉红底白字），本脚本不改 background/color，
 *      故抖音等平台专属规则不受影响。
 * 零侵入：不改 style.css 与任何业务 JS；删 index.html 中本脚本引用即回滚。
 */
(function () {
  'use strict';

  /* 线性图标（feather 风格，24x24，stroke=currentColor） */
  var ICONS = {
    '数据看板': '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    '我的创作': '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
    '发布排期': '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    '账号定位': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    '归档资料': '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
    '发现爆款': '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    '获客雷达': '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    '账号复盘': '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    '接口管理': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  };

  /* 图2四组；把现有项按语义归类（仅用已存在的 data-view，不新增功能） */
  var GROUPS = ['工作台', '用户与互动', '增长工具', '运营管理'];
  var MAP = {
    '数据看板': '工作台', '我的创作': '工作台', '发布排期': '工作台', '账号定位': '工作台',
    '获客雷达': '用户与互动',
    '发现爆款': '增长工具', '账号复盘': '增长工具', '低粉高赞': '增长工具',
    '归档资料': '运营管理', '接口管理': '运营管理'
  };

  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  // 去掉业务脚本加的前缀符号（◇　⌕　◎　⚙　▥ 等），取纯中文标签
  function pureLabel(text, fallback) {
    return String(text || '').replace(/^\s*[^\u4e00-\u9fa5A-Za-z0-9]+\s*/, '').trim() || fallback;
  }

  function decorate() {
    var nav = document.querySelector('nav');
    if (!nav) return;
    // 清理上一次注入的分组标题
    [].slice.call(nav.querySelectorAll('.nav-group-label')).forEach(function (el) { el.remove(); });

    var buttons = [].slice.call(nav.querySelectorAll('[data-view]'));
    // 重设可见按钮内容：SVG 图标 + 纯标签（覆盖 workspace-groups.js 的 textContent 改名）
    buttons.forEach(function (b) {
      if (b.hidden) return;
      var key = b.dataset.view;
      var label = pureLabel(b.textContent, key);
      b.innerHTML = '<span class="nav-ico">' + svg(ICONS[key] || ICONS['数据看板']) +
        '</span><span class="nav-label">' + label + '</span>';
      b.setAttribute('title', label);
    });

    // 按组重排 DOM（appendChild 移动现有按钮，事件委托到 nav 仍有效）
    GROUPS.forEach(function (g) {
      var opened = false;
      buttons.forEach(function (b) {
        if (b.hidden) return;
        if ((MAP[b.dataset.view] || '运营管理') !== g) return;
        if (!opened) {
          var lab = document.createElement('div');
          lab.className = 'nav-group-label';
          lab.textContent = g;
          nav.appendChild(lab);
          opened = true;
        }
        nav.appendChild(b);
      });
    });
  }

  /* 样式：只管布局/图标/分组标题，绝不设置 background 或 color（交还给主题层） */
  var css = [
    '.nav-group-label{font-size:12px;color:var(--p-muted);font-weight:600;padding:15px 14px 3px;letter-spacing:.5px}',
    'nav button{display:flex!important;align-items:center;gap:10px;width:100%;text-align:left;margin:2px 0!important;padding:10px 14px!important;border-radius:10px!important}',
    'nav button[hidden]{display:none!important}',
    '.nav-ico{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 18px;opacity:.9}',
    '.nav-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    'nav button.active{font-weight:600!important}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'nav-sidebar-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var previous = render;
  render = function () { previous(); decorate(); };
  decorate(); // 首帧

  window.NavSidebar = { installed: true, groups: GROUPS, map: MAP, icons: Object.keys(ICONS) };
})();
