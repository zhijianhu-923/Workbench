/*!
 * ai-library.js — 每个工作台的 AI 资料库（v3.2.0）
 * ------------------------------------------------------------------
 * 需求：为每个平台工作台添加一个对应的 AI 资料库，用于 AI 提示词、AI 生成内容等。
 *
 * 设计：
 *   · 视图「AI资料库」动态追加到侧栏「增长工具」组（利用 nav.onclick 事件委托，
 *     不改 nav-sidebar.js；每次 render 由本脚本重建按钮并精确设置选中态）
 *   · 数据用 AccountStore.writeRecord 以 kind=`ai_lib` 存当前账户分区——
 *     账户绑定平台，故天然按「平台工作台 + 账户」双重隔离，随备份导出、随账户删除清理
 *   · 分类：提示词 / 生成内容 / 脚本模板 / 技巧笔记；支持搜索、一键复制、增删改、
 *     按平台载入示例提示词、按账户导入导出 JSON
 *   · 全部配色走 --p-* 主题变量；抖音走专属黑底青绿字（绕过全局 button 强制品牌色）
 *
 * 依赖：local-auth.js（AccountStore）、app.js（全局 render / view / go / tell）
 * 加载顺序：必须在 modules.js 之后（最外层 render 劫持）。
 * 零侵入：删 index.html 中本脚本引用即回滚，侧栏按钮与数据保留但未挂载功能。
 */
(function () {
  'use strict';
  var Store = window.AccountStore;
  if (!Store) return;

  var VIEW = 'AI资料库';
  var KIND = 'ai_lib';
  var TYPES = ['提示词', '生成内容', '脚本模板', '技巧笔记'];

  /* 各平台示例提示词（点「载入示例」按当前平台写入，可重复筛选去重） */
  var PRESETS = {
    xhs: [
      { type: '提示词', title: '小红书爆款标题公式', tags: '标题,种草', model: '通用大模型',
        content: '你是资深小红书运营。请为主题「{主题}」生成 10 个标题，要求：①20 字以内 ②含数字或反差 ③口语化、有情绪 ④覆盖痛点/好奇/利益三种角度。逐条输出并标注角度。',
        note: '把 {主题} 换成你的选题；生成后挑 2-3 条手动微调。' },
      { type: '提示词', title: '种草笔记正文结构', tags: '正文,结构', model: '通用大模型',
        content: '按小红书种草文结构写一篇关于「{产品/话题}」的笔记：开头 3 行抓痛点 → 个人真实使用场景 → 3 个核心卖点（分点）→ 注意事项 → 结尾互动提问。语气真诚、口语化，1500 字内。',
        note: '强调真实体验，避免夸大功效。' }
    ],
    douyin: [
      { type: '脚本模板', title: '短视频黄金3秒脚本', tags: '开头,完播', model: '通用大模型',
        content: '为「{主题}」写一条 60 秒短视频口播脚本。开头 3 秒用反差/设问/结果前置留人；中段每 10 秒一个信息点；结尾设问引导评论。输出分镜表：时间轴 + 画面 + 口播 + 字幕。',
        note: '开头务必先写钩子，再补正文。' },
      { type: '提示词', title: '评论区互动话术', tags: '评论,互动', model: '通用大模型',
        content: '针对评论「{评论内容}」生成 3 条回复：一条专业解答、一条幽默接梗、一条引导关注。语气符合我的人设：{人设}。',
        note: '把高频评论沉淀成话术库。' }
    ],
    sph: [
      { type: '提示词', title: '视频号熟人裂变文案', tags: '转发,熟人', model: '通用大模型',
        content: '为「{主题}」写一段适合视频号转发的文案：开头点出对家人/朋友的价值，中段给出清晰结论，结尾引导「转给需要的人」。真诚、不煽情。',
        note: '视频号重社交推荐，文案要利于转发。' }
    ],
    weibo: [
      { type: '提示词', title: '微博热点观点短评', tags: '热点,观点', model: '通用大模型',
        content: '针对热点「{事件}」写一条微博短评：先给鲜明观点，再用 2 个论据支撑，结尾抛出一个讨论问题。300 字内，可配 2-3 个话题标签。',
        note: '观点明确才易被转发，避免模棱两可。' }
    ],
    bilibili: [
      { type: '脚本模板', title: 'B站知识视频结构', tags: '知识,结构', model: '通用大模型',
        content: '为「{知识点}」设计一期 8 分钟 B 站知识视频脚本：开头提出问题与收益 → 背景铺垫 → 3 个核心讲解点（每点配例子）→ 常见误区 → 总结与三连引导。输出分段时间轴与要点。',
        note: '信息密度要高，避免注水。' }
    ],
    gzh: [
      { type: '提示词', title: '公众号深度长文大纲', tags: '长文,私域', model: '通用大模型',
        content: '为「{主题}」生成一篇公众号深度长文大纲：反常识开头 → 3 个小标题（每个含核心论点+案例方向）→ 方法论总结 → 结尾引导在看与关注。要求有系统性和专业壁垒。',
        note: '公众号重私域沉淀，结尾可引导加社群。' }
    ],
    kuaishou: [
      { type: '提示词', title: '快手接地气口播', tags: '口播,真实', model: '通用大模型',
        content: '为「{主题}」写一段快手风格口播：像和老铁聊天，开头打招呼，中段讲真实经历与干货，结尾喊老铁们评论区聊聊。朴实、真诚、少用书面语。',
        note: '真实接地气比精致更重要。' }
    ],
    zhihu: [
      { type: '提示词', title: '知乎高赞回答框架', tags: '回答,专业', model: '通用大模型',
        content: '针对问题「{问题}」写一个知乎高赞回答框架：先给结论，再用「背景-方法论-案例-注意事项」四段展开，每段有小标题，穿插可验证的数据或经历，结尾引导关注。',
        note: '专业背书+结构清晰是知乎高赞关键。' }
    ]
  };
  PRESETS.other = PRESETS.xhs;

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function platKey() {
    try {
      var p = (Store.active() || {}).platform;
      return PRESETS[p] ? p : 'xhs';
    } catch (e) { return 'xhs'; }
  }
  function platName() {
    try { return (Store.active() || {}).platformName || '当前工作台'; } catch (e) { return '当前工作台'; }
  }
  function accName() {
    try { return (Store.active() || {}).name || '当前账户'; } catch (e) { return '当前账户'; }
  }
  function stamp(ts) {
    try { return new Date(ts * 1000).toLocaleDateString('zh-CN'); } catch (e) { return ''; }
  }
  function toast(msg) {
    if (window.tell) return window.tell(msg);
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#333;color:#fff;padding:10px 18px;border-radius:8px;z-index:99999';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }
  function copyText(txt) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.cssText = 'position:fixed;top:-9999px';
      document.body.appendChild(ta); ta.select();
      var okFlag = false;
      try { okFlag = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (okFlag) toast('已复制到剪贴板');
      else if (window.prompt) window.prompt('请手动复制：', txt);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('已复制到剪贴板'); }, fallback);
    } else fallback();
  }

  /* ---------- 数据读写（当前账户分区，kind=ai_lib） ---------- */
  function all() {
    return Store.records().filter(function (r) { return r.kind === KIND && !r.archived; })
      .map(function (r) { return Object.assign({ _id: r.id, _created: r.created }, r.data); })
      .sort(function (a, b) { return (b._created || 0) - (a._created || 0); });
  }
  function save(obj) {
    var id = obj._id || (KIND + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    var data = {};
    Object.keys(obj).forEach(function (k) { if (k.charAt(0) !== '_') data[k] = obj[k]; });
    data.platform = data.platform || platKey();
    Store.writeRecord({ kind: KIND, id: id, data: data, action: 'save' });
    return id;
  }
  function remove(id) { Store.writeRecord({ kind: KIND, id: id, action: 'archive' }); }

  /* ---------- 列表状态 ---------- */
  var state = { filter: '全部', q: '' };

  /* ---------- 侧栏按钮（动态追加到「增长工具」组） ---------- */
  var NAV_ICO = '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z"/><path d="M18 16l.9 2.6 2.6.9-2.6.9L18 23l-.9-2.6-2.6-.9 2.6-.9L18 16z"/>';
  function navSvg() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + NAV_ICO + '</svg>';
  }
  function ensureNavButton() {
    var nav = document.querySelector('nav');
    if (!nav) return;
    var b = document.getElementById('ailNavBtn');
    if (!b) {
      b = document.createElement('button');
      b.id = 'ailNavBtn';
      b.type = 'button';
      b.setAttribute('data-view', VIEW);
      b.title = VIEW;
      b.innerHTML = '<span class="nav-ico">' + navSvg() + '</span><span class="nav-label">' + VIEW + '</span>';
      // 插到「增长工具」组末尾（其下一个分组标题之前）
      var labels = nav.querySelectorAll('.nav-group-label');
      var target = null;
      Array.prototype.forEach.call(labels, function (l) {
        if (l.textContent.trim() === '增长工具') target = l;
      });
      if (target) {
        var cursor = target.nextElementSibling;
        while (cursor && !(cursor.classList && cursor.classList.contains('nav-group-label'))) cursor = cursor.nextElementSibling;
        if (cursor) nav.insertBefore(b, cursor); else nav.appendChild(b);
      } else nav.appendChild(b);
    }
    b.classList.toggle('active', view === VIEW);
  }

  /* ---------- 渲染 ---------- */
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return all().filter(function (r) {
      if (state.filter !== '全部' && r.type !== state.filter) return false;
      if (!q) return true;
      return [r.title, r.tags, r.content, r.note, r.model].some(function (v) {
        return String(v || '').toLowerCase().indexOf(q) >= 0;
      });
    });
  }
  function countByType() {
    var rows = all(), out = { 全部: rows.length };
    TYPES.forEach(function (t) { out[t] = rows.filter(function (r) { return r.type === t; }).length; });
    return out;
  }
  function listHTML() {
    var rows = filtered();
    if (!rows.length) {
      return '<div class="ail-empty"><div class="ail-empty-ico">✦</div><p>' +
        (state.q || state.filter !== '全部' ? '没有匹配的资料，试试调整筛选或搜索。' : '还没有资料，点击右上角「新增资料」或「载入示例」。') +
        '</p></div>';
    }
    return rows.map(function (r) {
      var preview = String(r.content || '').replace(/\s+/g, ' ').slice(0, 160);
      var tags = String(r.tags || '').split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
      return '<article class="ail-item" data-id="' + esc(r._id) + '">' +
        '<div class="ail-item-head"><span class="ail-type ail-t-' + esc(r.type) + '">' + esc(r.type || '未分类') + '</span>' +
        '<b class="ail-item-title">' + esc(r.title || '未命名') + '</b>' +
        '<span class="ail-item-date">' + stamp(r._created) + '</span></div>' +
        (tags.length ? '<div class="ail-tags">' + tags.map(function (t) { return '<span class="ail-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
        '<pre class="ail-content">' + esc(preview) + (String(r.content || '').length > 160 ? ' …' : '') + '</pre>' +
        (r.note ? '<p class="ail-note">用法：' + esc(String(r.note).slice(0, 120)) + '</p>' : '') +
        (r.model ? '<p class="ail-model">适用模型 / 工具：' + esc(r.model) + '</p>' : '') +
        '<div class="ail-acts">' +
          '<button type="button" class="ail-btn ail-copy" data-ail-copy="' + esc(r._id) + '">复制内容</button>' +
          '<button type="button" class="ail-btn" data-ail-edit="' + esc(r._id) + '">编辑</button>' +
          '<button type="button" class="ail-btn ail-del" data-ail-del="' + esc(r._id) + '">删除</button>' +
        '</div></article>';
    }).join('');
  }
  function libraryHTML() {
    var c = countByType();
    return '<article class="card ail-card" id="ailCard">' +
      '<div class="ail-head"><div><h2 style="margin:0">✦ AI资料库 · ' + esc(platName()) + '</h2>' +
      '<p class="ail-desc">当前工作台专属，沉淀 AI 提示词、生成内容与脚本模板。按账户隔离保存，随备份导出。</p></div>' +
      '<div class="ail-head-acts">' +
        '<button type="button" class="ail-btn" data-ail-seed>载入示例</button>' +
        '<button type="button" class="ail-btn" data-ail-export>导出</button>' +
        '<button type="button" class="ail-btn" data-ail-import>导入</button>' +
        '<button type="button" class="ail-btn ail-primary" data-ail-add>＋ 新增资料</button>' +
      '</div></div>' +
      '<div class="ail-stats">' +
        TYPES.map(function (t) { return '<div class="ail-stat"><span>' + t + '</span><strong>' + c[t] + '</strong></div>'; }).join('') +
        '<div class="ail-stat ail-stat-total"><span>合计</span><strong>' + c['全部'] + '</strong></div>' +
      '</div>' +
      '<div class="ail-toolbar">' +
        '<div class="ail-tabs">' + ['全部'].concat(TYPES).map(function (t) {
          return '<button type="button" class="ail-tab' + (state.filter === t ? ' active' : '') + '" data-ail-filter="' + t + '">' + t + ' (' + c[t] + ')</button>';
        }).join('') + '</div>' +
        '<input type="text" class="ail-search" id="ailSearch" placeholder="搜索标题 / 标签 / 内容…" value="' + esc(state.q) + '">' +
      '</div>' +
      '<div class="ail-list" id="ailList">' + listHTML() + '</div>' +
      '</article>';
  }
  function refreshList() {
    var box = document.getElementById('ailList');
    if (box) box.innerHTML = listHTML();
    var card = document.getElementById('ailCard');
    if (card) {
      var tabs = card.querySelectorAll('[data-ail-filter]');
      var c = countByType();
      Array.prototype.forEach.call(tabs, function (t) {
        var k = t.getAttribute('data-ail-filter');
        t.classList.toggle('active', state.filter === k);
        var label = k + ' (' + c[k] + ')';
        if (t.textContent !== label) t.textContent = label;
      });
    }
  }

  /* ---------- 表单弹窗 ---------- */
  var modal = null;
  function openForm(editRow) {
    closeForm();
    modal = document.createElement('div');
    modal.className = 'ail-modal';
    var f = function (key, label, type, val, ph, req) {
      var reqMark = req ? ' *' : '';
      if (type === 'textarea') {
        return '<label><span>' + label + reqMark + '</span><textarea data-k="' + key + '" rows="6" placeholder="' + esc(ph || '') + '"' + (req ? ' required' : '') + '>' + esc(val || '') + '</textarea></label>';
      }
      if (type === 'select') {
        return '<label><span>' + label + reqMark + '</span><select data-k="' + key + '">' +
          TYPES.map(function (t) { return '<option value="' + t + '"' + (val === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>';
      }
      return '<label><span>' + label + reqMark + '</span><input data-k="' + key + '" type="text" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"' + (req ? ' required' : '') + '></label>';
    };
    modal.innerHTML = '<div class="ail-modal-card"><h3>' + (editRow ? '编辑资料' : '新增资料') + '</h3>' +
      f('title', '标题', 'text', editRow && editRow.title, '例如：爆款标题生成提示词', true) +
      f('type', '分类', 'select', editRow ? editRow.type : TYPES[0]) +
      f('tags', '标签', 'text', editRow && editRow.tags, '多个用逗号分隔，如：标题,种草') +
      f('model', '适用模型 / 工具', 'text', editRow && editRow.model, '例如：通用大模型 / 某 AI 工具') +
      f('content', '提示词 / 生成内容正文', 'textarea', editRow && editRow.content, '写下完整提示词或内容，可用 {占位符} 表示变量', true) +
      f('note', '用法备注', 'textarea', editRow && editRow.note, '使用建议、变量说明…', false) +
      '<div class="ail-modal-acts"><button type="button" class="ail-btn" data-ail-cancel>取消</button>' +
      '<button type="button" class="ail-btn ail-primary" data-ail-confirm>保存</button></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeForm(); });
    modal.querySelector('[data-ail-cancel]').onclick = closeForm;
    modal.querySelector('[data-ail-confirm]').onclick = function () {
      var obj = {}, valid = true;
      Array.prototype.forEach.call(modal.querySelectorAll('[data-k]'), function (el) {
        var k = el.getAttribute('data-k');
        var v = el.value.trim();
        if ((k === 'title' || k === 'content') && !v) valid = false;
        obj[k] = v;
      });
      if (!valid) { toast('请填写标题与正文'); return; }
      obj.platform = platKey();
      if (editRow) { obj._id = editRow._id; obj._created = editRow._created; }
      save(obj);
      closeForm();
      toast('已保存到当前工作台');
      render();
    };
  }
  function closeForm() { if (modal) { modal.remove(); modal = null; } }

  /* ---------- 载入示例 ---------- */
  function seed() {
    var list = PRESETS[platKey()] || PRESETS.other;
    var existing = all().map(function (r) { return r.title; });
    var n = 0;
    list.forEach(function (p) {
      if (existing.indexOf(p.title) >= 0) return;
      save(Object.assign({}, p, { platform: platKey() }));
      n++;
    });
    toast(n ? ('已载入 ' + n + ' 条示例资料') : '示例资料已存在，未重复添加');
    render();
  }

  /* ---------- 导入 / 导出 ---------- */
  function exportJSON() {
    var payload = { format: 'redbook-ai-library-v1', account: accName(), platform: platKey(),
      exported_at: new Date().toISOString(), items: all() };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ai-library-' + platKey() + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('已导出 ' + payload.items.length + ' 条资料');
    } catch (e) {
      if (window.prompt) window.prompt('请手动复制：', JSON.stringify(payload));
    }
  }
  function importJSON() {
    var txt = window.prompt('粘贴 AI 资料库 JSON（本工作台导入）：');
    if (!txt) return;
    try {
      var p = JSON.parse(txt);
      var items = Array.isArray(p) ? p : (p && p.items);
      if (!Array.isArray(items)) throw new Error('格式不符');
      var existing = all().map(function (r) { return r.title; });
      var n = 0;
      items.forEach(function (it) {
        if (!it || !it.title || !it.content) return;
        if (existing.indexOf(it.title) >= 0) return;
        save({ title: it.title, type: TYPES.indexOf(it.type) >= 0 ? it.type : TYPES[0],
          tags: it.tags || '', model: it.model || '', content: it.content, note: it.note || '',
          platform: platKey() });
        existing.push(it.title); n++;
      });
      toast('已导入 ' + n + ' 条资料');
      render();
    } catch (e) { toast('导入失败：' + (e && e.message || e)); }
  }

  /* ---------- 事件委托 ---------- */
  document.addEventListener('click', function (e) {
    // 侧栏按钮走 app.js 委托（data-view），这里不拦截
    var add = e.target.closest('[data-ail-add]');
    if (add) { openForm(null); return; }
    var seedBtn = e.target.closest('[data-ail-seed]');
    if (seedBtn) { seed(); return; }
    var ex = e.target.closest('[data-ail-export]');
    if (ex) { exportJSON(); return; }
    var im = e.target.closest('[data-ail-import]');
    if (im) { importJSON(); return; }
    var tab = e.target.closest('[data-ail-filter]');
    if (tab) { state.filter = tab.getAttribute('data-ail-filter'); refreshList(); return; }
    var cp = e.target.closest('[data-ail-copy]');
    if (cp) {
      var r1 = all().filter(function (x) { return x._id === cp.getAttribute('data-ail-copy'); })[0];
      if (r1) copyText(r1.content || '');
      return;
    }
    var ed = e.target.closest('[data-ail-edit]');
    if (ed) {
      var r2 = all().filter(function (x) { return x._id === ed.getAttribute('data-ail-edit'); })[0];
      if (r2) openForm(r2);
      return;
    }
    var del = e.target.closest('[data-ail-del]');
    if (del) {
      if (window.confirm('删除这条资料？该操作不可撤销。')) {
        remove(del.getAttribute('data-ail-del')); toast('已删除'); render();
      }
      return;
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'ailSearch') { state.q = e.target.value; refreshList(); }
  });

  /* ---------- 样式（主题变量；次要按钮淡色 + 抖音专属） ---------- */
  var css = [
    '.ail-card{margin-bottom:16px}',
    '.ail-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap}',
    '.ail-desc{font-size:13px;color:var(--p-muted);margin:8px 0 0;line-height:1.6}',
    '.ail-head-acts{display:flex;gap:8px;flex-wrap:wrap}',
    '.ail-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:10px;margin:16px 0}',
    '.ail-stat{background:var(--p-brand-soft);border-radius:10px;padding:10px 14px;display:flex;flex-direction:column;gap:4px}',
    '.ail-stat span{font-size:12px;color:var(--p-muted)}',
    '.ail-stat strong{font-size:20px;color:var(--p-brand)}',
    '.ail-stat-total strong{color:var(--p-text)}',
    '.ail-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}',
    '.ail-tabs{display:flex;gap:6px;flex-wrap:wrap}',
    '.ail-search{flex:1;min-width:180px;padding:8px 12px;border:1px solid var(--p-border);border-radius:8px;background:var(--p-bg);color:var(--p-text);font-size:13px}',
    '.ail-list{display:flex;flex-direction:column;gap:12px}',
    '.ail-item{border:1px solid var(--p-border);border-radius:12px;padding:14px 16px;background:var(--p-card)}',
    '.ail-item-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.ail-item-title{font-size:15px;color:var(--p-text);flex:1;min-width:160px}',
    '.ail-item-date{font-size:11px;color:var(--p-muted)}',
    '.ail-type{font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;background:var(--p-brand-soft);color:var(--p-brand);white-space:nowrap}',
    '.ail-tags{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}',
    '.ail-tag{font-size:11px;color:var(--p-muted)}',
    '.ail-content{font-family:inherit;font-size:13px;line-height:1.7;color:var(--p-text);white-space:pre-wrap;word-break:break-word;background:var(--p-brand-soft);border-radius:8px;padding:10px 12px;margin:8px 0;max-height:120px;overflow:auto}',
    '.ail-note,.ail-model{font-size:12px;color:var(--p-muted);margin:4px 0;line-height:1.6}',
    '.ail-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
    '.ail-empty{text-align:center;padding:48px 20px;color:var(--p-muted)}',
    '.ail-empty-ico{font-size:44px;color:var(--p-brand);opacity:.5;margin-bottom:12px}',
    /* 按钮通用（覆盖全局 button{} 强制品牌色） */
    'button.ail-btn,button.ail-tab{border:1px solid var(--p-border);border-radius:8px;padding:7px 13px;font-size:12px;cursor:pointer;font-weight:500}',
    'html:not([data-platform="douyin"]) button.ail-btn,html:not([data-platform="douyin"]) button.ail-tab{background:var(--p-brand-soft)!important;color:var(--p-text)!important;border-color:var(--p-border)!important;opacity:1!important}',
    'html:not([data-platform="douyin"]) button.ail-btn:hover,html:not([data-platform="douyin"]) button.ail-tab:hover{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    'html:not([data-platform="douyin"]) button.ail-tab.active{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    'html:not([data-platform="douyin"]) button.ail-primary{background:var(--p-brand)!important;color:var(--p-on-brand)!important}',
    'html:not([data-platform="douyin"]) button.ail-del{color:#c0392b!important}',
    /* 抖音专属：黑底青绿字 */
    'html[data-platform="douyin"] button.ail-btn,html[data-platform="douyin"] button.ail-tab{background:#161823!important;color:#25f4ee!important;border-color:rgba(37,244,238,.28)!important;opacity:1!important}',
    'html[data-platform="douyin"] button.ail-btn:hover,html[data-platform="douyin"] button.ail-tab:hover{background:#232638!important}',
    'html[data-platform="douyin"] button.ail-tab.active{background:#1f2233!important;color:#25f4ee!important;border-color:#25f4ee!important;font-weight:700!important}',
    'html[data-platform="douyin"] button.ail-primary{background:#25f4ee!important;color:#161823!important;font-weight:700!important}',
    'html[data-platform="douyin"] button.ail-del{color:#ff7b7b!important}',
    'html[data-platform="douyin"] .ail-item{background:#161823!important;border-color:#2a2d3a!important}',
    'html[data-platform="douyin"] .ail-type{background:#1f2233!important;color:#25f4ee!important}',
    'html[data-platform="douyin"] .ail-content{background:#1f2233!important;color:#8be9e2!important}',
    /* 弹窗 */
    '.ail-modal{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:20px}',
    '.ail-modal-card{background:var(--p-card);border-radius:14px;padding:24px;width:min(600px,96vw);max-height:88vh;overflow:auto;color:var(--p-text)}',
    '.ail-modal-card h3{margin:0 0 16px;color:var(--p-text)}',
    '.ail-modal-card label{display:block;margin-bottom:12px}',
    '.ail-modal-card label span{display:block;font-size:13px;font-weight:600;margin-bottom:5px;color:var(--p-text)}',
    '.ail-modal-card input,.ail-modal-card select,.ail-modal-card textarea{width:100%;padding:9px 11px;border:1px solid var(--p-border);border-radius:8px;background:#fff;color:#222;font-size:14px;box-sizing:border-box}',
    'html[data-platform="douyin"] .ail-modal-card input,html[data-platform="douyin"] .ail-modal-card select,html[data-platform="douyin"] .ail-modal-card textarea{background:#1f2233!important;color:#8be9e2!important;border-color:#2a2d3a!important}',
    '.ail-modal-acts{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'ai-library-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ---------- render 劫持（最外层） ---------- */
  var lastMine = false;
  var previous = render;
  render = function () {
    // 离开本视图时恢复被隐藏的全局 UI（在 previous 之前，交给 app.js 重设文案）
    if (lastMine) {
      var n0 = document.querySelector('main > .notice'); if (n0) n0.hidden = false;
      var nb0 = document.getElementById('new'); if (nb0) nb0.hidden = false;
      var pb0 = document.querySelector('.prototype'); if (pb0) pb0.hidden = false;
      lastMine = false;
    }
    previous();
    ensureNavButton();
    if (view !== VIEW) return;
    var page = document.getElementById('page');
    if (!page) return;
    var heading = document.getElementById('heading');
    var headerP = document.querySelector('header p');
    var notice = document.querySelector('main > .notice');
    var proto = document.querySelector('.prototype');
    var newBtn = document.getElementById('new');
    if (heading) heading.textContent = VIEW;
    if (headerP) headerP.textContent = '沉淀可复用的 AI 提示词与生成内容，让创作更快起步。';
    if (notice) notice.hidden = true;
    if (proto) proto.hidden = true;
    if (newBtn) newBtn.hidden = true;
    lastMine = true;
    page.innerHTML = libraryHTML();
  };
  ensureNavButton(); // 首帧

  window.AILibrary = {
    installed: true,
    version: 'v3.2.0',
    view: VIEW,
    kinds: [KIND],
    types: TYPES,
    presets: Object.keys(PRESETS),
    count: function () { return all().length; },
    all: function () { return all(); },
    save: function (o) { return save(o); },
    remove: function (id) { return remove(id); },
    seed: seed
  };
})();
