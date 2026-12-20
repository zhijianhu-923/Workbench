/*!
 * ops-dashboard.js — 内容运营数据看板（v2.8.0）
 * ------------------------------------------------------------------
 * 依赖：必须在 nav-sidebar.js 之后加载（render 劫持最外层）。
 * 职责：view==='数据看板' 时在 #page 顶部注入高保真运营仪表盘（演示数据），
 *       原"公开数据看板 / 同行复盘"表单与云底部按钮原样保留在下方。
 * 约束：不改动 header / 账户切换器 / 侧栏；全部配色走 --p-* 主题变量，
 *       自动适配 8 平台（小红书粉 / B站蓝 / 抖音黑底青绿字等）。
 * 零侵入：删 index.html 中本脚本引用即可回滚。
 */
(function () {
  'use strict';

  function platName() {
    try {
      var P = window.PlatformTheme || {};
      var key = (P.current && P.current()) || 'xhs';
      return ((P.THEMES || {})[key] || {}).name || '小红书';
    } catch (e) { return '小红书'; }
  }

  /* ---------- 通用小工具 ---------- */
  function up(v, txt) {
    return '<em>▲ ' + txt + '</em>';
  }
  function down(v, txt) {
    return '<em class="od-down">▼ ' + txt + '</em>';
  }
  function pos(label, value, delta, icon) {
    return '<div class="od-mini"><span class="od-mini-ico">' + icon + '</span><span class="od-mini-t">' + label +
      '</span><strong>' + value + '</strong>' + up(null, delta) + '</div>';
  }

  /* 环形图：segs=[{pct,color}]，color 为 CSS 颜色或 var() */
  function donut(segs, radius, centerTop, centerMain) {
    var r = radius, c = 2 * Math.PI * r, off = 0, out = '', box = 2 * r + 16;
    segs.forEach(function (s) {
      var len = c * s.pct / 100;
      out += '<circle cx="' + (r + 8) + '" cy="' + (r + 8) + '" r="' + r +
        '" fill="none" style="stroke:' + s.color + '" stroke-width="14" stroke-linecap="butt" ' +
        'stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) +
        '" transform="rotate(-90 ' + (r + 8) + ' ' + (r + 8) + ')"/>';
      off += len;
    });
    return '<svg class="od-donut" viewBox="0 0 ' + box + ' ' + box + '" role="img">' +
      '<circle cx="' + (r + 8) + '" cy="' + (r + 8) + '" r="' + r + '" fill="none" style="stroke:var(--p-brand-soft)" stroke-width="14"/>' +
      out +
      '<text x="' + (r + 8) + '" y="' + (r + 2) + '" text-anchor="middle" style="fill:var(--p-muted)" font-size="11">' + centerTop + '</text>' +
      '<text x="' + (r + 8) + '" y="' + (r + 20) + '" text-anchor="middle" style="fill:var(--p-text)" font-size="17" font-weight="800">' + centerMain + '</text>' +
      '</svg>';
  }

  /* ---------- 趋势图 ---------- */
  function trendChart() {
    var xs = [45, 145, 245, 345, 445, 545, 645];
    var exp = [122, 108, 94, 76, 62, 45, 34];   // 曝光量（万）11..36
    var inter = [158, 157, 156, 155, 154, 153, 152]; // 互动量（万）0.66..2.16
    var expLbl = ['11万', '15万', '19万', '24万', '28万', '33万', '36万'];
    var intLbl = ['0.66万', '0.90万', '1.14万', '1.44万', '1.68万', '1.98万', '2.16万'];
    var days = ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'];
    var expPts = xs.map(function (x, i) { return x + ',' + exp[i]; }).join(' ');
    var intPts = xs.map(function (x, i) { return x + ',' + inter[i]; }).join(' ');
    var area = '45,160 ' + expPts + ' 645,160';
    var grid = [20, 55, 90, 125, 160].map(function (y) {
      return '<line x1="45" y1="' + y + '" x2="645" y2="' + y + '" style="stroke:var(--p-border)" stroke-width="1" stroke-dasharray="3 4"/>';
    }).join('');
    var yLbl = [['40万', 24], ['30万', 59], ['20万', 94], ['10万', 129], ['0', 164]].map(function (a) {
      return '<text x="8" y="' + a[1] + '" style="fill:var(--p-muted)" font-size="11">' + a[0] + '</text>';
    }).join('');
    var expDots = xs.map(function (x, i) {
      return '<circle cx="' + x + '" cy="' + exp[i] + '" r="4" style="fill:#fff;stroke:var(--p-brand)" stroke-width="2"/>' +
        '<text x="' + x + '" y="' + (exp[i] - 9) + '" text-anchor="middle" style="fill:var(--p-brand)" font-size="11" font-weight="700">' + expLbl[i] + '</text>';
    }).join('');
    var intDots = xs.map(function (x, i) {
      return '<circle cx="' + x + '" cy="' + inter[i] + '" r="3" style="fill:var(--p-brand2)"/>';
    }).join('');
    var intTexts = xs.map(function (x, i) {
      return '<text x="' + x + '" y="175" text-anchor="middle" style="fill:var(--p-muted)" font-size="9">' + intLbl[i] + '</text>';
    }).join('');
    var xTexts = xs.map(function (x, i) {
      return '<text x="' + x + '" y="198" text-anchor="middle" style="fill:var(--p-muted)" font-size="11">' + days[i] + '</text>';
    }).join('');
    return '<svg class="od-trend" viewBox="0 0 660 210" role="img" aria-label="近7天曝光量与互动量增长趋势">' +
      '<defs><linearGradient id="odArea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" style="stop-color:var(--p-brand);stop-opacity:.28"/>' +
      '<stop offset="1" style="stop-color:var(--p-brand);stop-opacity:0"/></linearGradient></defs>' +
      grid + yLbl +
      '<polygon points="' + area + '" fill="url(#odArea)"/>' +
      '<polyline points="' + expPts + '" fill="none" style="stroke:var(--p-brand)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<polyline points="' + intPts + '" fill="none" style="stroke:var(--p-brand2)" stroke-width="2" stroke-linejoin="round"/>' +
      expDots + intDots + intTexts + xTexts + '</svg>';
  }

  /* ---------- 赛道分布 ---------- */
  function trackBars() {
    var rows = [
      ['商业认知', '12.24万', 34, 100],
      ['个人成长', '9.7万', 25, 79],
      ['职场经验', '6.48万', 18, 53],
      ['内容创作', '4.32万', 12, 35],
      ['创业记录', '2.52万', 7, 21],
      ['效率工具', '1.44万', 4, 12]
    ];
    return rows.map(function (r) {
      return '<div class="od-track"><span class="od-track-name">' + r[0] + '</span>' +
        '<span class="od-track-bar"><i style="width:' + r[3] + '%"></i></span>' +
        '<span class="od-track-val">' + r[1] + '</span><span class="od-track-pct">' + r[2] + '%</span></div>';
    }).join('');
  }

  /* ---------- 主 HTML ---------- */
  function dashboardHTML() {
    var name = platName();
    var rank = [
      ['1', '你的专业技能解决什么问题', '9.8万', '0.61万'],
      ['2', '客户为什么愿意选择你', '8.2万', '0.47万'],
      ['3', '一篇内容开头怎么写', '8.5万', '0.36万'],
      ['4', '把客户提问变成选题', '5.1万', '0.36万'],
      ['5', '每周复盘的三个问题', '3.7万', '0.21万']
    ].map(function (r) {
      return '<div class="od-rank"><span class="od-rank-n">' + r[0] + '</span>' +
        '<span class="od-rank-cover od-c' + r[0] + '">✦</span>' +
        '<span class="od-rank-t">' + r[1] + '</span>' +
        '<span class="od-rank-v">' + r[2] + '</span><span class="od-rank-v">' + r[3] + '</span></div>';
    }).join('');

    var core = [
      ['总笔记数', '16篇', '+14.3%', '▤'], ['笔记互动率', '6.0%', '+0.8pp', '♡'],
      ['内容播放量', '24.6万', '+17.2%', '▶'], ['收藏量', '0.64万', '+21.4%', '▣'],
      ['分享量', '0.18万', '+16.8%', '↗'], ['主页访问量', '1.28万', '+13.6%', '⌂']
    ].map(function (r) {
      return pos(r[0], r[1], r[2], r[3]);
    }).join('');

    var source = donut([
      { pct: 49, color: 'var(--p-brand)' },
      { pct: 31, color: 'var(--p-brand2)' },
      { pct: 14, color: 'var(--p-accent)' },
      { pct: 6, color: 'var(--p-border)' }
    ], 42, '总流量', '36万');
    var sourceLegend = [
      ['推荐流量', '49%', 'var(--p-brand)'], ['搜索流量', '31%', 'var(--p-brand2)'],
      ['关注流量', '14%', 'var(--p-accent)'], ['其他来源', '6%', 'var(--p-border)']
    ].map(function (r) {
      return '<span><i style="background:' + r[2] + '"></i>' + r[0] + ' ' + r[1] + '</span>';
    }).join('');

    var kws = ['专业定位', '客户需求', '内容表达', '选题复盘', '创业记录', '效率工具']
      .map(function (k) { return '<span class="od-kw">' + k + '</span>'; }).join('');

    var pending = [
      ['专业服务的三个常见问题', '预计 12.01 19:30 发布', '草稿'],
      ['一次客户沟通复盘', '预计 12.01 19:30 发布', '待排期'],
      ['一周内容计划怎么做', '预计 12.02 19:30 发布', '待排期'],
      ['我的工作台开发记录', '预计 12.04 19:30 发布', '草稿']
    ].map(function (r) {
      return '<div class="od-pending"><span class="od-pending-t">' + r[0] + '</span>' +
        '<small>' + r[1] + '</small><span class="od-chip">' + r[2] + '</span></div>';
    }).join('');

    var todo = [
      ['发布「内容选题规划」笔记', 1], ['回复昨日评论与私信', 1], ['审核并优化已发布内容', 1],
      ['整理下周选题方向', 0], ['更新内容发布排期表', 0]
    ].map(function (r) {
      return '<div class="od-todo"><span class="od-todo-box ' + (r[1] ? 'done' : '') + '">' + (r[1] ? '✓' : '') + '</span>' +
        '<span class="' + (r[1] ? 'od-todo-done' : '') + '">' + r[0] + '</span>' +
        '<small class="' + (r[1] ? 'od-todo-state' : '') + '">' + (r[1] ? '已完成' : '待完成') + '</small></div>';
    }).join('');

    var fans = donut([
      { pct: 68, color: 'var(--p-brand)' },
      { pct: 29, color: 'var(--p-brand2)' },
      { pct: 3, color: 'var(--p-accent)' }
    ], 40, '女性', '68%');
    var fansLegend = [
      ['女性', '68%', 'var(--p-brand)'], ['男性', '29%', 'var(--p-brand2)'], ['其他', '3%', 'var(--p-accent)']
    ].map(function (r) {
      return '<span><i style="background:' + r[2] + '"></i>' + r[0] + ' <b>' + r[1] + '</b></span>';
    }).join('');
    var age = [
      ['18-24岁', '14%', 34], ['25-34岁', '41%', 100], ['35-44岁', '32%', 78], ['45岁+', '13%', 32]
    ].map(function (r) {
      return '<div class="od-age"><span>' + r[0] + '</span><i><b style="width:' + r[2] + '%"></b></i><em>' + r[1] + '</em></div>';
    }).join('');

    var efficiency = [
      ['平均创作时长', '2.1小时', '9.8%', 1], ['平均发布频率', '4篇/周', '22.4%', 0],
      ['素材复用率', '63%', '7.2pp', 0], ['AI辅助率', '47%', '11.6pp', 0]
    ].map(function (r) {
      return '<div class="od-eff"><span>' + r[0] + '</span><strong>' + r[1] + '</strong>' +
        (r[3] ? down(null, r[2]) : up(null, r[2])) + '</div>';
    }).join('');

    var goals = [
      ['发布笔记 ≥ 6篇', '4/6', 67, '67%'], ['总曝光 ≥ 45万', '36万', 80, '80%'],
      ['新增粉丝 ≥ 1,200', '840', 70, '70%'], ['获取线索 ≥ 90', '54', 60, '60%']
    ].map(function (r) {
      return '<div class="od-goal"><span class="od-goal-t">' + r[0] + '</span>' +
        '<span class="od-goal-bar"><i style="width:' + r[2] + '%"></i></span>' +
        '<span class="od-goal-v">' + r[1] + ' <em>(' + r[3] + ')</em></span></div>';
    }).join('');

    return '<div class="ops-dash">' +
      /* 顶部条（内容区内，不动全局 header） */
      '<div class="od-meta">' +
        '<div><div class="od-title">盟主 · ' + name + '内容运营工作台 <span class="od-badge">产品原型 · 演示数据</span></div>' +
        '<div class="od-crumb">内容运营 <b>›</b> 数据分析 <b>›</b> 选题创作 <b>›</b> 增长转化</div></div>' +
        '<div class="od-meta-r"><span class="od-date">◷ 2026.11.30 周一</span><span class="od-bell">♢</span>' +
        '<button type="button" data-go="我的创作">✎ 发布笔记</button></div>' +
      '</div>' +

      /* 4 大指标 */
      '<div class="stats od-kpis">' +
        '<article class="card metric od-kpi"><span>内容曝光量</span><strong>36万</strong>' + up(null, '15.6%') + '<small>较上7日</small></article>' +
        '<article class="card metric od-kpi"><span>互动总量</span><strong>2.16万</strong>' + up(null, '11.3%') + '<small>较上7日</small></article>' +
        '<article class="card metric od-kpi"><span>新增粉丝</span><strong>840</strong>' + up(null, '7.5%') + '<small>较上7日</small></article>' +
        '<article class="card metric od-kpi"><span>潜在客户线索</span><strong>54</strong>' + up(null, '10.2%') + '<small>较上7日</small></article>' +
      '</div>' +

      /* 趋势 + 赛道 */
      '<div class="od-row od-row-2">' +
        '<article class="card od-card"><div class="od-hd"><h3>近7天内容增长趋势</h3>' +
          '<div class="od-legend"><span><i style="background:var(--p-brand)"></i>曝光量</span><span><i style="background:var(--p-brand2)"></i>互动量</span></div></div>' +
          trendChart() + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>热门赛道分布</h3><small>近7天</small></div>' + trackBars() + '</article>' +
      '</div>' +

      /* 爆款榜 + 核心数据 + 关键词/流量 */
      '<div class="od-row od-row-3">' +
        '<article class="card od-card"><div class="od-hd"><h3>本周爆款榜 TOP5</h3><small>全部榜单 ›</small></div>' +
          '<div class="od-rank-head"><span>排名</span><span>笔记标题</span><span>曝光量</span><span>互动量</span></div>' + rank + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>账号核心数据</h3><small>近7天</small></div>' +
          '<div class="od-core">' + core + '</div></article>' +
        '<div class="od-stack">' +
          '<article class="card od-card"><div class="od-hd"><h3>运营关键词</h3><small>换一批 ⟳</small></div>' +
            '<div class="od-kws">' + kws + '</div></article>' +
          '<article class="card od-card"><div class="od-hd"><h3>流量来源结构</h3></div>' +
            '<div class="od-source"><div class="od-source-donut">' + source + '</div>' +
            '<div class="od-source-legend">' + sourceLegend + '</div></div></article>' +
        '</div>' +
      '</div>' +

      /* 待发布 + 执行清单 + 爆款拆解 */
      '<div class="od-row od-row-4">' +
        '<article class="card od-card"><div class="od-hd"><h3>待发布内容</h3><small>4条 · 全部 ›</small></div>' + pending + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>今日执行清单</h3><small>5项</small></div>' + todo + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>爆款内容拆解</h3><small>更多 ›</small></div>' +
          '<div class="od-tear"><div class="od-tear-cover">爆款<br>案例</div>' +
          '<div class="od-tear-main"><b>你的专业能解决什么问题？</b>' +
          '<div class="od-tear-nums"><span>◉ 9.8万</span><span>♡ 0.61万</span><span>▣ 176</span><span>↗ 0.24万</span></div>' +
          '<div class="od-tear-hl"><b>核心亮点</b>' +
          '<span>✓ 痛点切入：具体用户问题</span><span>✓ 内容结构：场景+方法+示例</span><span>✓ 互动引导：邀请读者补充</span></div></div></div></article>' +
      '</div>' +

      /* 粉丝画像 + 创作效率 + 目标 */
      '<div class="od-row od-row-5">' +
        '<article class="card od-card"><div class="od-hd"><h3>粉丝画像</h3><small>近30天</small></div>' +
          '<div class="od-fans"><div class="od-fans-donut">' + fans + '</div>' +
          '<div class="od-fans-legend">' + fansLegend + '</div></div>' +
          '<div class="od-age-title">年龄分布</div>' + age + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>创作效率</h3><small>近7天</small></div>' +
          '<div class="od-eff-grid">' + efficiency + '</div></article>' +
        '<article class="card od-card"><div class="od-hd"><h3>本周运营目标</h3><small>进度总览 · 进行中</small></div>' +
          '<div class="od-goals">' + goals + '</div></article>' +
      '</div>' +

      '<div class="od-bottom">◉ 设计预览 ｜ 部分功能开发中，具体以开放版本为准，此数据仅作演示</div>' +
      '</div>';
  }

  /* ---------- 样式（作用域 .ops-dash，全部走主题变量） ---------- */
  var css = [
    '.ops-dash{margin:-4px 0 24px;font-size:13px}',
    '.od-meta{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:16px}',
    '.od-title{font-size:19px;font-weight:800;color:var(--p-text);display:flex;align-items:center;gap:10px}',
    '.od-badge{font-size:11px;font-weight:600;color:var(--p-on-brand);background:var(--p-brand);padding:3px 10px;border-radius:999px;white-space:nowrap}',
    '.od-crumb{font-size:12px;color:var(--p-muted);margin-top:6px}.od-crumb b{color:var(--p-brand);margin:0 3px}',
    '.od-meta-r{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--p-muted)}',
    '.od-date{white-space:nowrap}.od-bell{font-size:18px;color:var(--p-brand)}',
    '.od-meta-r button{padding:8px 16px;font-size:13px;font-weight:600}',
    '.od-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}',
    '.od-kpi{padding:14px 16px!important;position:relative;overflow:hidden}',
    '.od-kpi>span{display:block;font-size:12px;color:var(--p-muted);font-weight:600}',
    '.od-kpi>strong{display:block;font-size:30px!important;line-height:1.45;margin:2px 0 0}',
    '.od-kpi em{font-style:normal;font-size:12px;color:var(--p-accent)!important;font-weight:700}',
    '.od-kpi>small{display:block;font-size:11px;color:var(--p-muted);margin-top:2px}',
    '.od-kpi:after{content:"▂▃▅▆█";position:absolute;right:12px;bottom:10px;letter-spacing:2px;font-size:20px;color:var(--p-brand-soft);opacity:.9}',
    '.od-row{display:grid;gap:12px;margin-top:12px}',
    '.od-row-2{grid-template-columns:1.9fr 1fr}',
    '.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1.2fr 1fr 1.05fr}',
    '.od-card{padding:14px 16px!important;min-width:0;overflow:hidden}',
    '.od-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}',
    '.od-hd h3{font-size:14px;font-weight:700;color:var(--p-text);margin:0;display:flex;align-items:center;gap:7px}',
    '.od-hd h3:before{content:"";width:4px;height:14px;border-radius:3px;background:var(--p-brand);display:inline-block}',
    '.od-hd small{font-size:11px;color:var(--p-muted);white-space:nowrap}',
    '.od-legend{display:flex;gap:12px;font-size:11px;color:var(--p-muted)}',
    '.od-legend i,.od-source-legend i,.od-fans-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px;vertical-align:middle}',
    '.od-trend{width:100%;height:auto;display:block}',
    '.od-track{display:grid;grid-template-columns:64px 1fr 52px 34px;align-items:center;gap:8px;margin:9px 0;font-size:12px}',
    '.od-track-name{color:var(--p-text);white-space:nowrap}',
    '.od-track-bar{height:8px;background:var(--p-brand-soft);border-radius:5px;overflow:hidden}',
    '.od-track-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--p-brand),var(--p-brand2))}',
    '.od-track-val{color:var(--p-text);font-weight:700;text-align:right}',
    '.od-track-pct{color:var(--p-muted);text-align:right}',
    '.od-rank-head{display:grid;grid-template-columns:34px 1fr 50px 50px;gap:6px;font-size:11px;color:var(--p-muted);padding-bottom:6px;border-bottom:1px solid var(--p-border)}',
    '.od-rank{display:grid;grid-template-columns:34px 34px 1fr 50px 50px;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid var(--p-border);font-size:12px}',
    '.od-rank-n{font-weight:800;color:var(--p-accent);font-size:14px}',
    '.od-rank-cover{width:32px;height:32px;border-radius:6px;display:grid;place-items:center;color:#fff;font-size:14px;background:linear-gradient(135deg,var(--p-brand-soft),var(--p-brand))}',
    '.od-c2{background:linear-gradient(135deg,var(--p-brand2),var(--p-accent))}',
    '.od-c3{background:linear-gradient(135deg,var(--p-accent),var(--p-brand))}',
    '.od-rank-t{color:var(--p-text);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.od-rank-v{color:var(--p-muted);text-align:right;font-size:11px}',
    '.od-core{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.od-mini{background:var(--p-brand-soft);border-radius:9px;padding:9px 11px;position:relative;min-width:0}',
    '.od-mini-ico{position:absolute;right:9px;top:7px;font-size:16px;color:var(--p-brand);opacity:.55}',
    '.od-mini-t{display:block;font-size:11px;color:var(--p-muted)}',
    '.od-mini strong{display:block;font-size:20px;color:var(--p-text);line-height:1.4}',
    '.od-mini em,.od-eff em{font-style:normal;font-size:11px;color:var(--p-accent)!important;font-weight:700}',
    '.od-mini em.od-down,.od-eff em.od-down{color:#5aa673!important}',
    '.od-stack{display:flex;flex-direction:column;gap:12px;min-width:0}',
    '.od-kws{display:flex;flex-wrap:wrap;gap:7px}',
    '.od-kw{background:var(--p-brand-soft);color:var(--p-brand);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600}',
    '.od-source{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
    '.od-donut{width:112px;height:112px;flex:0 0 auto;display:block}',
    '.od-source-legend,.od-fans-legend{display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--p-muted);flex:1;min-width:92px}',
    '.od-source-legend span,.od-fans-legend span{white-space:nowrap}',
    '.od-pending{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:8px 0;border-bottom:1px solid var(--p-border)}',
    '.od-pending-t{color:var(--p-text);font-weight:600;line-height:1.35}',
    '.od-pending small{grid-column:1;font-size:11px;color:var(--p-muted)}',
    '.od-chip{grid-column:2;grid-row:1/3;align-self:center;background:var(--p-brand-soft);color:var(--p-brand);border-radius:6px;padding:3px 8px;font-size:11px;white-space:nowrap}',
    '.od-todo{display:grid;grid-template-columns:18px 1fr auto;align-items:center;gap:8px;padding:8px 0;font-size:12px;color:var(--p-text)}',
    '.od-todo-box{width:16px;height:16px;border:1.5px solid var(--p-border);border-radius:4px;display:grid;place-items:center;font-size:11px;color:#fff}',
    '.od-todo-box.done{background:var(--p-brand);border-color:var(--p-brand)}',
    '.od-todo-done{text-decoration:line-through;color:var(--p-muted)}',
    '.od-todo small{font-size:11px;color:var(--p-brand)}.od-todo small.od-todo-state{color:var(--p-muted)}',
    '.od-tear{display:flex;gap:12px;align-items:flex-start}',
    '.od-tear-cover{width:76px;height:96px;flex:0 0 auto;border-radius:8px;display:grid;place-items:center;text-align:center;line-height:1.5;color:#fff;font-size:12px;font-weight:700;background:linear-gradient(150deg,var(--p-brand2),var(--p-brand))}',
    '.od-tear-main{min-width:0;flex:1}',
    '.od-tear-main>b{display:block;color:var(--p-text);font-size:13px;line-height:1.4;margin-bottom:6px}',
    '.od-tear-nums{display:flex;flex-wrap:wrap;gap:8px;font-size:11px;color:var(--p-muted);margin-bottom:8px}',
    '.od-tear-hl{background:var(--p-brand-soft);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--p-text)}',
    '.od-tear-hl b{color:var(--p-brand)}',
    '.od-fans{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.od-fans-legend b{color:var(--p-text)}',
    '.od-age-title{font-size:11px;color:var(--p-muted);margin:10px 0 4px}',
    '.od-age{display:grid;grid-template-columns:52px 1fr 32px;align-items:center;gap:7px;margin:5px 0;font-size:11px;color:var(--p-text)}',
    '.od-age i{height:6px;background:var(--p-brand-soft);border-radius:4px;overflow:hidden;display:block}',
    '.od-age i b{display:block;height:100%;background:var(--p-brand);border-radius:4px}',
    '.od-age em{font-style:normal;color:var(--p-muted);text-align:right}',
    '.od-eff-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.od-eff{background:var(--p-brand-soft);border-radius:9px;padding:9px 11px}',
    '.od-eff>span{display:block;font-size:11px;color:var(--p-muted)}',
    '.od-eff strong{display:block;font-size:20px;color:var(--p-text);line-height:1.4}',
    '.od-goals{display:flex;flex-direction:column;gap:11px}',
    '.od-goal{display:grid;grid-template-columns:96px 1fr 78px;align-items:center;gap:8px;font-size:11px}',
    '.od-goal-t{color:var(--p-text);white-space:nowrap}',
    '.od-goal-bar{height:8px;background:var(--p-brand-soft);border-radius:5px;overflow:hidden}',
    '.od-goal-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--p-brand),var(--p-brand2))}',
    '.od-goal-v{color:var(--p-text);font-weight:700;text-align:right;white-space:nowrap}',
    '.od-goal-v em{font-style:normal;color:var(--p-muted);font-weight:400}',
    '.od-bottom{margin-top:16px;text-align:center;font-size:12px;color:var(--p-on-brand);background:var(--p-brand);border-radius:10px;padding:10px}',
    '@media(max-width:1180px){.od-row-2{grid-template-columns:1fr}.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1fr 1fr}.od-stack{grid-column:1/-1;flex-direction:row}.od-stack>article{flex:1}}',
    '@media(max-width:820px){.od-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1fr}.od-stack{flex-direction:column}}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'ops-dashboard-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ---------- render 劫持：只在数据看板视图注入一次 ---------- */
  var previous = render;
  render = function () {
    previous();
    if (view === '数据看板') {
      var page = document.querySelector('#page');
      if (page && !page.querySelector('.ops-dash')) {
        page.insertAdjacentHTML('afterbegin', dashboardHTML());
      }
    }
  };

  window.OpsDashboard = { installed: true, version: 'v2.8.0', demo: true };
})();
