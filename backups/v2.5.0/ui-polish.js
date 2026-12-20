/*!
 * ui-polish.js — 视觉打磨层（v2.4.0）
 * ------------------------------------------------------------------
 * 依赖：platform-theme.js 之后加载（需在主题层之后注入 <style> 才能覆盖其 !important 规则）
 * 职责：
 *   1) 字体清晰：升级跨平台字体栈 + 字体平滑；把每个平台的 muted 灰调深到对比度 ≥4.5:1；
 *      对最难读的小灰字 +1~2px 并加字重。
 *   2) 悬停修正：把切换器硬编码的 #f5f5f5 白灰块改为主题柔色（深色主题不再突兀变亮）；
 *      去掉全局亮度滤镜与导航实心光晕，改为柔和阴影 + 主题浅底反馈。
 * 零侵入：不改 style.css 与任何业务 JS；删 index.html 中本脚本引用即回滚。
 */
(function () {
  'use strict';

  /* ---------- 1) 每个平台更深的 muted（压暗但保留色相，目标对比度 ≥4.5:1） ---------- */
  var DEEP_MUTED = {
    xhs: '#6b5560',      // 原 #977c89（对比 3.56）
    douyin: '#555968',   // 原 #717585
    sph: '#4f6658',      // 原 #6f8b7b
    weibo: '#6b5147',    // 原 #96796d
    bilibili: '#52687a', // 原 #748d9e
    gzh: '#4f6657',      // 原 #70897a
    kuaishou: '#6d5343', // 原 #9b7c6a
    zhihu: '#53667a'     // 原 #72879c
  };

  var varDecls = Object.keys(DEEP_MUTED).map(function (k) {
    return 'html[data-platform="' + k + '"]{--p-muted:' + DEEP_MUTED[k] + '!important}';
  }).join('\n');

  /* ---------- 2) 覆盖规则 ---------- */
  var rules = [
    /* 字体栈 + 平滑：跨平台一致，中文更清晰 */
    'html{-webkit-text-size-adjust:100%}',
    'body{-webkit-font-smoothing:antialiased!important;-moz-osx-font-smoothing:grayscale!important;text-rendering:optimizeLegibility!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Source Han Sans CN",sans-serif!important}',
    'button,input,select,textarea{font-family:inherit!important}',
    'input,select,textarea{font-size:14px!important}',

    /* 难读的小灰字：加深（走变量）+ 字重 + 适度放大，提升可读性 */
    'aside p,header p,footer,.notice{font-weight:500!important}',
    'small{font-size:13px!important;color:var(--p-muted)!important;font-weight:500!important}',
    '.notice{font-size:14px!important;line-height:1.65!important}',
    'aside p{font-size:14px!important}',
    '.as-plat,.as-group,.as-count,.as-item .as-txt small{font-size:12px!important;color:var(--p-muted)!important}',
    '.metric em{font-size:12px!important;font-weight:500!important}',
    '.rankhead{font-size:12px!important}',
    '.discovery-tabs p{font-size:13px!important}',
    '.core em,.goal{font-size:13px!important}',

    /* 悬停修正：去掉亮度滤镜与实心光晕 */
    'button:hover{filter:none!important}',
    'nav button.active{box-shadow:0 4px 12px -4px var(--p-brand)!important;opacity:1!important}',
    'nav button:not(.active):hover{background:var(--p-brand-soft)!important;color:var(--p-text)!important}',
    '.discovery-tabs .active,.creation-tabs .active{box-shadow:0 3px 10px -4px var(--p-brand)!important}',

    /* 切换器悬停：主题柔色替代硬编码白灰块，深色主题下不再刺眼变亮 */
    '.as-item:hover,.as-edit:hover,.as-tools button:hover,.as-foot button:hover,.as-card button:hover{background:var(--p-brand-soft)!important;color:var(--p-text)!important}',
    '.as-item.active:hover{background:var(--p-brand-soft)!important}',
    '.as-trigger:hover{background:var(--p-card)!important}',

    /* 抖音专属：导航 + 选项栏统一黑底青绿字
       修复：非激活导航按钮原为黑底近黑字（看不见）、非激活选项栏原为浅粉底（抖音里突兀）。
       激活态靠青绿边框 + 加粗区分，非激活态为黑底淡青绿字。仅作用于抖音，其他平台不受影响。 */
    'html[data-platform="douyin"] nav button{background:#161823!important;color:#8be9e2!important}',
    'html[data-platform="douyin"] nav button.active{background:#161823!important;color:#25f4ee!important;box-shadow:inset 3px 0 0 #25f4ee!important;font-weight:600!important;opacity:1!important}',
    'html[data-platform="douyin"] nav button:not(.active):hover{background:#232638!important;color:#25f4ee!important}',
    'html[data-platform="douyin"] .discovery-tabs button,html[data-platform="douyin"] .creation-tabs button{background:#161823!important;color:#25f4ee!important;border:1px solid rgba(37,244,238,.28)!important;opacity:1!important}',
    'html[data-platform="douyin"] .discovery-tabs button.active,html[data-platform="douyin"] .creation-tabs button.active{background:#1f2233!important;color:#25f4ee!important;border-color:#25f4ee!important;font-weight:700!important;box-shadow:0 0 0 1px #25f4ee!important}',

    /* 统一柔和过渡 */
    'button,nav button,.as-item,.as-edit,.as-tools button,.as-foot button,.as-trigger{transition:background .18s ease,color .18s ease,box-shadow .18s ease!important}'
  ].join('\n');

  var styleEl = document.createElement('style');
  styleEl.id = 'ui-polish-style';
  styleEl.textContent = varDecls + '\n' + rules;
  (document.head || document.documentElement).appendChild(styleEl);

  window.UIPolish = {
    deepMuted: DEEP_MUTED,
    installed: true
  };
})();
