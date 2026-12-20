/*!
 * radar-entry.js — 获客雷达（v2.5.0 原生版）
 * ------------------------------------------------------------------
 * v2.5.0：去除 iframe 嵌入，改为工作台内原生页面（参考设计稿）：
 *   描述输入(0/200) + 轻/中/重三档位卡片(中档默认选中) + 开始找客户 + 历史任务。
 * 数据：任务记录按账户分区存 localStorage（键 redbook_radar_<accountId>），切换账户自动换库。
 * 说明：无真实后端，任务状态为本地模拟；接入真实接口时把 createTask 换成 cloudApi 调用即可。
 */
(() => {
  const previous = render;
  let tier = 'mid';

  var TIERS = [
    { key: 'light', name: '轻档', limit: 100, kw: 1, desc: '适合先试一下效果' },
    { key: 'mid',   name: '中档', limit: 200, kw: 2, desc: '适合日常挖掘客户' },
    { key: 'heavy', name: '重档', limit: 300, kw: 3, desc: '适合话题大、评论很全' }
  ];

  function accountKey() {
    try { return 'redbook_radar_' + (window.AccountStore && AccountStore.activeId ? AccountStore.activeId() : 'default'); }
    catch (e) { return 'redbook_radar_default'; }
  }
  function loadTasks() {
    try { var d = JSON.parse(localStorage.getItem(accountKey()) || '{}'); return Array.isArray(d.tasks) ? d.tasks : []; }
    catch (e) { return []; }
  }
  function saveTasks(tasks) {
    try { localStorage.setItem(accountKey(), JSON.stringify({ tasks: tasks.slice(0, 50) })); } catch (e) {}
  }

  function tiersHtml() {
    return TIERS.map(function (t) {
      return '<button type="button" class="radar-tier' + (tier === t.key ? ' on' : '') + '" data-tier="' + t.key + '">' +
        '<span class="t-mark" aria-hidden="true">✓</span>' +
        '<span class="t-kicker">' + t.name + '</span>' +
        '<b>' + t.name + '</b>' +
        '<span class="t-limit">最多分析 <b>' + t.limit + '</b> 条评论</span>' +
        '<ul><li>用 ' + t.kw + ' 个关键词搜索</li><li>' + t.desc + '</li></ul>' +
        '</button>';
    }).join('');
  }

  function tasksHtml() {
    var arr = loadTasks();
    if (!arr.length) {
      return '<div class="radar-empty"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/></svg><p>还没有任务</p></div>';
    }
    return arr.map(function (t) {
      var cfg = TIERS.filter(function (x) { return x.key === t.tier; })[0] || TIERS[1];
      var d = new Date(t.created);
      var time = isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', { hour12: false });
      var label = t.status === 'done' ? '已完成' : '分析中';
      return '<div class="radar-task"><div class="grow"><b>' + esc(t.query) + '</b><small>' + cfg.name + ' · ' + time + '</small></div><span class="badge">' + label + '</span></div>';
    }).join('');
  }

  function pageHtml() {
    return '<article class="card radar-card">' +
      '<div class="radar-row"><h2>你想找什么客户</h2><small class="radar-count">0 / 200</small></div>' +
      '<textarea class="radar-query" maxlength="200" rows="4" placeholder="用一句话说清楚：哪个城市、什么行业、要找什么样的人。例如：帮我找上海需要全屋定制的客户"></textarea>' +
      '<div class="radar-row radar-tier-head"><h2>选择档位</h2><small>档位越高，覆盖城市、要查的评论越多</small></div>' +
      '<div class="radar-tiers">' + tiersHtml() + '</div>' +
      '<p class="radar-tip">实际分析的评论数会大于页面对话的comment。讨论少时少于上限，耗时约 5-20 分钟。</p>' +
      '<div class="radar-actions"><button type="button" class="radar-start">开始找客户</button></div>' +
      '</article>' +
      '<article class="card radar-card radar-history">' +
      '<div class="radar-row"><div><h2>历史任务</h2><small>报告保留 7 天，到期自动删除</small></div><button type="button" class="secondary radar-refresh">刷新列表</button></div>' +
      '<div class="radar-task-list">' + tasksHtml() + '</div>' +
      '</article>';
  }

  var cssInjected = false;
  function injectCss() {
    if (cssInjected) return;
    cssInjected = true;
    var css = [
      '.radar-card{padding:22px 24px!important;border-radius:16px!important}',
      '.radar-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:12px}',
      '.radar-row h2{margin:0!important;font-size:16px!important}',
      '.radar-row small,.radar-count,.radar-history .radar-row small{color:var(--p-muted);font-size:12px!important}',
      '.radar-history .radar-row>div small{display:block;margin-top:4px}',
      '.radar-query{width:100%;box-sizing:border-box;border:1px solid var(--p-border)!important;border-radius:10px!important;background:#fff!important;color:var(--p-text)!important;padding:14px!important;font-size:14px!important;line-height:1.6;resize:vertical;min-height:96px}',
      '.radar-query::placeholder{color:var(--p-muted)}',
      '.radar-tier-head{margin-top:22px}',
      '.radar-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}',
      '.radar-tier{position:relative;text-align:left!important;background:#fff!important;color:var(--p-text)!important;border:1px solid var(--p-border)!important;border-radius:12px!important;padding:14px 16px!important;box-shadow:none!important;cursor:pointer}',
      '.radar-tier:hover{border-color:var(--p-brand)!important}',
      '.radar-tier.on{border-color:var(--p-brand)!important;box-shadow:0 0 0 1px var(--p-brand)!important}',
      '.radar-tier .t-mark{position:absolute;top:10px;right:10px;width:18px;height:18px;border-radius:50%;border:1px solid var(--p-border);display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:transparent;line-height:1}',
      '.radar-tier.on .t-mark{background:var(--p-brand);border-color:var(--p-brand);color:#fff}',
      '.radar-tier .t-kicker{display:block;font-size:11px;color:var(--p-muted);margin-bottom:2px}',
      '.radar-tier b{display:block;font-size:17px!important;margin-bottom:4px;color:var(--p-text)!important}',
      '.radar-tier .t-limit{display:block;font-size:12px;color:var(--p-text);margin-bottom:8px}',
      '.radar-tier .t-limit b{display:inline;font-size:12px!important;color:var(--p-brand)!important}',
      '.radar-tier ul{margin:0;padding-left:16px;font-size:12px;color:var(--p-muted);line-height:1.7}',
      '.radar-tip{font-size:12px!important;color:var(--p-muted);margin:14px 0 18px!important}',
      '.radar-actions{display:flex;justify-content:flex-end}',
      '.radar-start{min-width:132px}',
      '.radar-history{margin-top:18px}',
      '.radar-empty{text-align:center;color:var(--p-muted);padding:26px 0;font-size:13px}',
      '.radar-empty svg{display:block;margin:0 auto 8px;opacity:.6}',
      '.radar-empty p{margin:0}',
      '.radar-task{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--p-border)}',
      '.radar-task:last-child{border-bottom:0}',
      '.radar-task .grow b{display:block;font-size:14px}',
      '.radar-task .grow small{display:block;margin-top:3px;color:var(--p-muted);font-size:12px}',
      '@media(max-width:720px){.radar-tiers{grid-template-columns:1fr}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'radar-native-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function bind() {
    var root = document.querySelector('#page');
    if (!root) return;
    var q = root.querySelector('.radar-query');
    var cnt = root.querySelector('.radar-count');
    if (q && cnt) q.oninput = function () { cnt.textContent = q.value.length + ' / 200'; };

    [].slice.call(root.querySelectorAll('.radar-tier')).forEach(function (b) {
      b.onclick = function () {
        tier = b.dataset.tier;
        [].slice.call(root.querySelectorAll('.radar-tier')).forEach(function (x) {
          x.classList.toggle('on', x === b);
        });
      };
    });

    var start = root.querySelector('.radar-start');
    if (start) start.onclick = function () {
      var query = (q && q.value || '').trim();
      if (!query) { tell('请先描述你想找的客户'); if (q) q.focus(); return; }
      var cfg = TIERS.filter(function (x) { return x.key === tier; })[0] || TIERS[1];
      var task = { id: 'r' + Date.now(), query: query.slice(0, 200), tier: tier, created: Date.now(), status: 'running' };
      var tasks = loadTasks();
      tasks.unshift(task);
      saveTasks(tasks);
      tell('任务已创建：' + cfg.name + '，正在本地分析');
      render();
      // 本地模拟完成（无真实后端）；接真实接口时改用 cloudApi('radar/task',{query,tier}) 轮询状态
      setTimeout(function () {
        var arr = loadTasks();
        var item = arr.filter(function (x) { return x.id === task.id; })[0];
        if (item && item.status === 'running') {
          item.status = 'done';
          saveTasks(arr);
          if (view === '获客雷达') { render(); tell('任务已完成，可在历史任务查看'); }
        }
      }, 2600);
    };

    var refresh = root.querySelector('.radar-refresh');
    if (refresh) refresh.onclick = function () { render(); tell('已刷新任务列表'); };
  }

  render = function () {
    previous();
    if (!document.querySelector('nav [data-view="获客雷达"]')) {
      var b = document.createElement('button');
      b.dataset.view = '获客雷达';
      b.textContent = '◎　获客雷达';
      document.querySelector('nav').appendChild(b);
    }
    if (view !== '获客雷达') return;
    history.replaceState(null, '', '#radar');
    document.querySelector('#heading').textContent = '获客雷达';
    document.querySelector('header p').textContent = '描述目标客户，批量查找公开需求线索。';
    document.querySelector('#new').hidden = true;
    document.querySelector('main > .notice').hidden = true;
    injectCss();
    var page = document.querySelector('#page');
    if (page) { page.innerHTML = pageHtml(); bind(); }
  };

  document.addEventListener('redbook-logout', function () { if (view === '获客雷达') render(); });
  document.addEventListener('redbook-auth', function () { if (view === '获客雷达') render(); });
  if (window.redbookInitialHash === '#radar') view = '获客雷达';
  render();
})();
