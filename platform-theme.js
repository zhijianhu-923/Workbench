/*!
 * platform-theme.js — 多平台主题换肤层（v2.3.0）
 * ------------------------------------------------------------------
 * 依赖：local-auth.js 暴露的 window.AccountStore
 * 职责：不同平台用不同主题色，切换账户时整站视觉随之切换，一眼区分平台。
 * 原理：给 <html> 打 data-platform=<平台键>，CSS 用 [data-platform] 选择器
 *       覆盖 --p-* 变量，一份通用规则引用变量完成整站换肤。
 * 零侵入：不改 style.css 与任何业务 JS；删 index.html 中本脚本引用即可回滚。
 */
(function () {
  'use strict';
  var Store = window.AccountStore;
  if (!Store) return;

  /* ---------- 平台主题色板（键与 PLATFORMS 一致；新增平台在此加一行即可） ---------- */
  /* wash：白色基底上的三点主题淡色晕染 [左上, 右上, 底部]，越靠前越浓；改这里即可调整各平台背景观感 */
  var THEMES = {
    xhs: {
      name: '小红书', brand: '#f1478b', brand2: '#ef4389', brandSoft: '#fcebf3',
      bg: '#fff6fa', bg2: '#fff0f7', side: '#ffedf5', card: '#fffbfd',
      text: '#30252d', muted: '#977c89', border: '#f4dce7', accent: '#e74a89', onBrand: '#fff',
      wash: ['#ffdce9', '#ffeaf3', '#fff0f6']
    },
    douyin: {
      name: '抖音', brand: '#161823', brand2: '#fe2c55', brandSoft: '#fdeaf0',
      bg: '#f5f6f8', bg2: '#eef0f4', side: '#e9ebf0', card: '#fdfdfe',
      text: '#1a1c24', muted: '#717585', border: '#dfe2ea', accent: '#fe2c55', onBrand: '#25f4ee',
      wash: ['#d6f5f0', '#fbe1e9', '#eef3f5']
    },
    sph: {
      name: '视频号', brand: '#07c160', brand2: '#06ad56', brandSoft: '#e6f7ee',
      bg: '#f5fbf7', bg2: '#ecf8f1', side: '#e4f5eb', card: '#fbfffc',
      text: '#1e3128', muted: '#6f8b7b', border: '#d4ecdd', accent: '#07a154', onBrand: '#fff',
      wash: ['#d3f2df', '#e7f8ec', '#eef9f2']
    },
    weibo: {
      name: '微博', brand: '#e6162d', brand2: '#ff8200', brandSoft: '#fff0e8',
      bg: '#fff8f5', bg2: '#fff1ea', side: '#ffede4', card: '#fffdfb',
      text: '#33241f', muted: '#96796d', border: '#f6ded2', accent: '#e6162d', onBrand: '#fff',
      wash: ['#ffdfd4', '#ffece2', '#fff4ee']
    },
    bilibili: {
      name: 'B站', brand: '#00a1d6', brand2: '#fb7299', brandSoft: '#e6f6fd',
      bg: '#f5fbff', bg2: '#eaf7fe', side: '#e3f3fb', card: '#fbfdff',
      text: '#1f2d38', muted: '#748d9e', border: '#d6ebf5', accent: '#00a1d6', onBrand: '#fff',
      wash: ['#cfeaf9', '#e3f4fc', '#eef8fd']
    },
    gzh: {
      name: '公众号', brand: '#2ba245', brand2: '#1f8a38', brandSoft: '#eaf6ed',
      bg: '#f6fbf7', bg2: '#edf8f0', side: '#e6f4ea', card: '#fbfffc',
      text: '#1f3026', muted: '#70897a', border: '#d7eddd', accent: '#2ba245', onBrand: '#fff',
      wash: ['#d8f1df', '#eaf7ed', '#f1faf3']
    },
    kuaishou: {
      name: '快手', brand: '#ff4906', brand2: '#ff7a1a', brandSoft: '#fff0e6',
      bg: '#fff9f5', bg2: '#fff2e8', side: '#ffeee2', card: '#fffdfb',
      text: '#33251c', muted: '#9b7c6a', border: '#f7e0d0', accent: '#ff4906', onBrand: '#fff',
      wash: ['#ffe3d2', '#ffeee1', '#fff6ef']
    },
    zhihu: {
      name: '知乎', brand: '#056de8', brand2: '#0066cc', brandSoft: '#e8f1ff',
      bg: '#f6faff', bg2: '#ecf4ff', side: '#e6f0fd', card: '#fbfdff',
      text: '#1f2b3a', muted: '#72879c', border: '#d9e6f5', accent: '#056de8', onBrand: '#fff',
      wash: ['#d8e8fd', '#e8f2ff', '#f0f6ff']
    }
  };

  /* ---------- 注入主题 CSS：变量按平台切换 + 一份通用覆盖规则 ---------- */
  var varDecls = Object.keys(THEMES).map(function (k) {
    var t = THEMES[k];
    var w = t.wash || [t.bg2, t.bg, t.bg];
    return 'html[data-platform="' + k + '"]{' +
      '--p-brand:' + t.brand + ';--p-brand2:' + t.brand2 + ';--p-brand-soft:' + t.brandSoft +
      ';--p-bg:' + t.bg + ';--p-bg2:' + t.bg2 + ';--p-side:' + t.side +
      ';--p-card:' + t.card + ';--p-text:' + t.text + ';--p-muted:' + t.muted +
      ';--p-border:' + t.border + ';--p-accent:' + t.accent + ';--p-on-brand:' + t.onBrand +
      ';--p-w1:' + w[0] + ';--p-w2:' + w[1] + ';--p-w3:' + w[2] +
      '}';
  }).join('\n');

  var rules = [
    /* 整站底色：白色基底 + 三点主题淡色晕染（左上主色 / 右上辅色 / 底部停留色），白色仍占主导 */
    'body{background:radial-gradient(ellipse 55% 42% at 12% 0,var(--p-w1),transparent 68%),radial-gradient(ellipse 45% 38% at 92% 8%,var(--p-w2),transparent 70%),radial-gradient(ellipse 70% 45% at 50% 100%,var(--p-w3),transparent 72%),#fff!important;color:var(--p-text)!important}',
    'aside{background:linear-gradient(160deg,var(--p-w1),#fff 42%,var(--p-w2))!important;border-right-color:var(--p-border)!important}',
    'aside p,header p,footer{color:var(--p-muted)!important}',
    'h1,h2{color:var(--p-text)!important}',
    /* 品牌标识 */
    '.brand b{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    /* 导航：选中态用主题色 */
    'nav button{color:var(--p-text)!important}',
    'nav button.active,nav a.active{background:var(--p-brand)!important;color:var(--p-on-brand)!important;box-shadow:0 5px 16px var(--p-brand)!important;opacity:.92}',
    'nav a{color:var(--p-brand)!important;border-color:var(--p-border)!important}',
    /* 主按钮 / 次按钮 */
    'button{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    '.secondary{background:var(--p-brand-soft)!important;color:var(--p-brand)!important}',
    /* 提示条 / 卡片 */
    '.notice{border-color:var(--p-border)!important;background:var(--p-card)!important;color:var(--p-muted)!important}',
    '.card{background:linear-gradient(140deg,#fff,var(--p-card))!important;border-color:var(--p-border)!important;box-shadow:0 3px 9px var(--p-border)!important}',
    '.stats .card{background:linear-gradient(120deg,#fff,var(--p-bg2))!important}',
    /* 强调色：指标、排名、进度、消息 */
    '.metric em,.ranknum,.core i,.core em,.live-search #msg,.analysis-message,.remix-progress{color:var(--p-accent)!important}',
    '.metric:after{color:var(--p-brand-soft)!important}',
    '.week-chart i{background:linear-gradient(var(--p-brand-soft),var(--p-brand))!important}',
    '.audience .bar,.goal+.bar{background:var(--p-brand-soft)!important}',
    /* 链接 / 标签 / 页签 */
    'a,.live-search a,.public-analysis a{color:var(--p-brand)!important}',
    '.discovery-tabs .active,.creation-tabs .active{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    '.tag,.stack .tag{background:var(--p-brand-soft)!important;color:var(--p-brand)!important}',
    /* 表格 / 分割线 */
    '.compare-table th,.compare-table td,.inbox-row,.rankrow{border-color:var(--p-border)!important}',
    '.writing-tools,.core>div{background:var(--p-brand-soft)!important}',
    '.work-toast{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    /* 账户切换器：跟随平台主题 */
    '.as-trigger{border-color:var(--p-border)!important;background:var(--p-card)!important}',
    '.as-trigger:hover{border-color:var(--p-brand)!important}',
    '.as-item.active{background:var(--p-brand-soft)!important}',
    '.as-check{color:var(--p-brand)!important}',
    '.as-add,.as-card .as-primary{background:var(--p-brand)!important;color:var(--p-on-brand)!important;border-color:var(--p-brand)!important}'
  ].join('\n');

  var styleEl = document.createElement('style');
  styleEl.id = 'platform-theme-style';
  styleEl.textContent = varDecls + '\nhtml[data-platform]{transition:background .25s}\n' + rules;
  (document.head || document.documentElement).appendChild(styleEl);

  /* ---------- 应用主题 ---------- */
  var currentPlatform = null;
  // 统一同步所有"XX工作台"字样，跟随当前平台主题
  // 覆盖：brand 主标题 / 图标 / 副标题、页脚小字、头部小标、主内容区 #heading
  function syncLabels(t, platform) {
    try {
      var brandSpan = document.querySelector('.brand span');
      if (brandSpan) {
        var first = brandSpan.firstChild;
        if (first && first.nodeType === 3) first.nodeValue = t.name + '工作台';
        else brandSpan.insertBefore(document.createTextNode(t.name + '工作台'), brandSpan.firstChild);
      }
      var brandB = document.querySelector('.brand b');
      if (brandB) brandB.textContent = platform === 'bilibili' ? 'B' : t.name.charAt(0);
      var brandSmall = document.querySelector('.brand small');
      if (brandSmall) brandSmall.textContent = t.name + ' · 让好内容，持续生长';
      var footSmall = document.querySelector('aside footer small');
      if (footSmall) footSmall.textContent = t.name + '工作台';
      var headingSmall = document.querySelector('header small');
      if (headingSmall) headingSmall.textContent = 'WORKSPACE / ' + t.name;
      var heading = document.querySelector('#heading');
      // 只在"数据看板"或已是"XX工作台"时改，避免覆盖"我的创作"等其他视图标题
      if (heading && (heading.textContent === '数据看板' || /工作台$/.test(heading.textContent))) {
        heading.textContent = t.name + '工作台';
      }
    } catch (e) {}
  }
  function applyTheme() {
    var acc;
    try { acc = Store.active() || {}; } catch (e) { acc = {}; }
    var platform = acc.platform || 'xhs';
    if (!THEMES[platform]) platform = 'xhs'; // 未知平台回退，不报错
    var t = THEMES[platform];
    currentPlatform = platform;
    document.documentElement.setAttribute('data-platform', platform);
    // 同步侧栏/页脚/主标题品牌字样，强化"当前在哪个平台"的辨识
    syncLabels(t, platform);
    return platform;
  }

  /* 手动切主题（供测试 / 控制台用），仅改视觉不改账户数据 */
  function switchTo(platform) {
    if (!THEMES[platform]) return false;
    document.documentElement.setAttribute('data-platform', platform);
    currentPlatform = platform;
    var t = THEMES[platform];
    syncLabels(t, platform);
    return true;
  }

  document.addEventListener('redbook-auth', applyTheme);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyTheme);
  else applyTheme();

  window.PlatformTheme = {
    apply: applyTheme,
    switchTo: switchTo,
    current: function () { return currentPlatform || document.documentElement.getAttribute('data-platform'); },
    THEMES: THEMES
  };
})();
