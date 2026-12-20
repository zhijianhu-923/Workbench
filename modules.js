/*!
 * modules.js — 7 个「规划中」占位模块升级为真实本地功能（v3.0.0）
 * ------------------------------------------------------------------
 * 覆盖 nav-sidebar.js 的 __ph_* 占位渲染，提供可用的 CRUD：
 *   工作台 / 选题中心 / 素材管理 / 粉丝画像 / 评论管理 / 私信线索 / 灵感库
 * 数据：存于当前账户分区（AccountStore.records + writeRecord），按账户隔离，
 *      随全账户备份导出/恢复、随账户删除清理；kind 前缀 mod_ 避免与原有 posts 冲突。
 * 依赖：local-auth.js（AccountStore）、app.js（全局 go / tell / render）。
 * 加载顺序：必须在 nav-sidebar.js 之后（覆盖其占位渲染）。
 * 零侵入：不改任何业务 JS；删 index.html 中本脚本引用即回滚到占位页。
 */
(function () {
  'use strict';
  var Store = window.AccountStore;
  if (!Store) return;

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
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

  /* ---------- 记录读写（当前账户分区） ---------- */
  function all(kind) {
    return Store.records().filter(function (r) { return r.kind === kind && !r.archived; })
      .map(function (r) { return Object.assign({ _id: r.id, _created: r.created }, r.data); })
      .sort(function (a, b) { return (b._created || 0) - (a._created || 0); });
  }
  function save(kind, obj) {
    var id = obj._id || (kind + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    var data = {};
    Object.keys(obj).forEach(function (k) { if (k.charAt(0) !== '_') data[k] = obj[k]; });
    Store.writeRecord({ kind: kind, id: id, data: data, action: 'save' });
    return id;
  }
  function remove(kind, id) {
    Store.writeRecord({ kind: kind, id: id, action: 'archive' });
  }

  /* ---------- 模块定义 ---------- */
  // fields: {key,label,type,placeholder,options,required}
  // render(row): 自定义列表行 HTML（可选，默认按 fields 生成）
  var MODULES = {
    '__ph_home': {
      label: '工作台', kind: 'mod_home', icon: '⌂',
      desc: '总览入口，聚合内容创作、数据复盘与增长工具的快捷操作。',
      aggregate: true
    },
    '__ph_topics': {
      label: '选题中心', kind: 'mod_topics', icon: '⊞',
      desc: '集中管理选题池：记录角度、赛道与状态，让每个灵感都能落地成内容。',
      fields: [
        { key: 'title', label: '选题标题', type: 'text', placeholder: '例如：普通人如何找到自己的内容定位', required: true },
        { key: 'category', label: '内容赛道', type: 'select', options: ['个人成长', '美妆护肤', '穿搭时尚', '家居生活', '商业IP', '其他'] },
        { key: 'status', label: '状态', type: 'select', options: ['选题', '草稿', '待发布', '已发布'] },
        { key: 'angle', label: '切入角度 / 备注', type: 'textarea', placeholder: '这条选题打算怎么讲？给谁看？' }
      ],
      cols: ['title', 'category', 'status', 'angle']
    },
    '__ph_assets': {
      label: '素材管理', kind: 'mod_assets', icon: '▧',
      desc: '沉淀图片、文案与视频素材，创作时可随时查阅调用。',
      fields: [
        { key: 'name', label: '素材名称', type: 'text', placeholder: '例如：封面模板 / 金句合集', required: true },
        { key: 'type', label: '类型', type: 'select', options: ['图片', '文案', '视频', '链接', '其他'] },
        { key: 'url', label: '链接 / 位置', type: 'text', placeholder: '素材链接或本地存放位置（可选）' },
        { key: 'note', label: '备注', type: 'textarea', placeholder: '适用场景、来源、使用建议…' }
      ],
      cols: ['name', 'type', 'url', 'note']
    },
    '__ph_fans': {
      label: '粉丝画像', kind: 'mod_fans', icon: '♙',
      desc: '手动记录各平台粉丝结构与关键数据，辅助判断内容方向。',
      fields: [
        { key: 'date', label: '记录日期', type: 'date', required: true },
        { key: 'platform', label: '平台', type: 'select', options: ['小红书', '抖音', '视频号', '微博', 'B站', '公众号', '快手', '知乎'] },
        { key: 'followers', label: '粉丝数', type: 'number', placeholder: '例如：12000' },
        { key: 'profile', label: '画像特征', type: 'textarea', placeholder: '例如：女性 70%，25-35 岁，关注职场与自我提升…' }
      ],
      cols: ['date', 'platform', 'followers', 'profile']
    },
    '__ph_comments': {
      label: '评论管理', kind: 'mod_comments', icon: '✉',
      desc: '归集各平台高频评论与问题，沉淀选题灵感与回复话术。',
      fields: [
        { key: 'source', label: '来源平台', type: 'select', options: ['小红书', '抖音', '视频号', '微博', 'B站', '公众号', '快手', '知乎'] },
        { key: 'content', label: '评论内容', type: 'textarea', placeholder: '粘贴或记录这条评论 / 问题', required: true },
        { key: 'status', label: '状态', type: 'select', options: ['待处理', '已回复', '已沉淀选题'] },
        { key: 'reply', label: '回复 / 跟进', type: 'textarea', placeholder: '你的回复或后续动作（可选）' }
      ],
      cols: ['content', 'source', 'status', 'reply']
    },
    '__ph_leads': {
      label: '私信线索', kind: 'mod_leads', icon: '✆',
      desc: '登记私信咨询与获客线索，跟进转化进度，不让机会流失。',
      fields: [
        { key: 'name', label: '联系人', type: 'text', placeholder: '对方昵称或称呼', required: true },
        { key: 'platform', label: '来源平台', type: 'select', options: ['小红书', '抖音', '视频号', '微博', 'B站', '公众号', '快手', '知乎'] },
        { key: 'need', label: '需求摘要', type: 'textarea', placeholder: '对方想咨询 / 购买什么？' },
        { key: 'status', label: '跟进状态', type: 'select', options: ['新线索', '跟进中', '已转化', '已放弃'] }
      ],
      cols: ['name', 'platform', 'need', 'status']
    },
    '__ph_ideas': {
      label: '灵感库', kind: 'mod_ideas', icon: '✦',
      desc: '收藏灵感片段、脚本模板与选题角度，随时取用。',
      fields: [
        { key: 'title', label: '灵感标题', type: 'text', placeholder: '一句话记下这个灵感', required: true },
        { key: 'tag', label: '标签', type: 'text', placeholder: '例如：开头 / 结构 / 金句（可选）' },
        { key: 'content', label: '内容', type: 'textarea', placeholder: '灵感片段、脚本结构或可复用的角度…' }
      ],
      cols: ['title', 'tag', 'content']
    }
  };

  /* ---------- 工作台聚合页 ---------- */
  function homeHTML() {
    var entries = [
      { v: '__ph_topics', icon: '⊞', t: '选题中心', d: '管理选题池与切入角度' },
      { v: '我的创作', icon: '✎', t: '内容创作', d: '撰写与保存内容' },
      { v: '发布排期', icon: '▦', t: '发布排期', d: '安排内容日历' },
      { v: '__ph_assets', icon: '▧', t: '素材管理', d: '沉淀可复用素材' },
      { v: '发现爆款', icon: '♨', t: '爆款搜索', d: '找参考笔记与灵感' },
      { v: '__ph_fans', icon: '♙', t: '粉丝画像', d: '记录粉丝结构数据' },
      { v: '__ph_comments', icon: '✉', t: '评论管理', d: '归集高频问题' },
      { v: '__ph_leads', icon: '✆', t: '私信线索', d: '跟进获客线索' },
      { v: '数据看板', icon: '◫', t: '数据看板', d: '查看运营概览' }
    ];
    var counts = [
      ['选题', all('mod_topics').length], ['素材', all('mod_assets').length],
      ['灵感', all('mod_ideas').length], ['粉丝记录', all('mod_fans').length],
      ['评论', all('mod_comments').length], ['线索', all('mod_leads').length]
    ];
    return '<article class="card md-card"><div class="md-head"><h2 style="margin:0">工作台</h2>' +
      '<span class="md-badge">当前账户 · ' + esc((Store.active() || {}).name || '') + '</span></div>' +
      '<p>把常用功能聚合在这里，一键直达。所有记录只保存在当前账户。</p>' +
      '<div class="stats md-stats">' + counts.map(function (c) {
        return '<div class="metric"><span>' + c[0] + '</span><strong>' + c[1] + '</strong></div>';
      }).join('') + '</div>' +
      '<div class="md-grid">' + entries.map(function (e) {
        return '<button type="button" class="md-tile" data-md-go="' + e.v + '">' +
          '<span class="md-tile-ico">' + e.icon + '</span><b>' + e.t + '</b><small>' + e.d + '</small></button>';
      }).join('') + '</div></article>';
  }

  /* ---------- 通用列表模块 ---------- */
  function moduleHTML(view) {
    var m = MODULES[view];
    var rows = all(m.kind);
    var head = '<article class="card md-card"><div class="md-head"><h2 style="margin:0">' + m.icon + ' ' + m.label + '</h2>' +
      '<button type="button" class="md-add" data-md-add="' + view + '">＋ 新增' + m.label + '</button></div>' +
      '<p>' + esc(m.desc) + '</p>';
    if (!rows.length) {
      return head + '<div class="md-empty"><div class="md-empty-ico">' + m.icon + '</div>' +
        '<p>还没有记录，点击右上角「新增' + m.label + '」开始。</p></div></article>';
    }
    return head + '<div class="md-list">' + rows.map(function (r) {
      var cells = m.cols.map(function (k) {
        var f = m.fields.filter(function (x) { return x.key === k; })[0] || {};
        var val = r[k];
        if (f.type === 'date' || f.type === 'number' || k === 'date' || k === 'followers') {
          val = (k === 'date' || k === 'followers') ? esc(val) : esc(val);
        } else val = esc(String(val || '').replace(/\s+/g, ' ').slice(0, 120));
        return '<div class="md-cell"><small>' + esc(f.label || k) + '</small><span>' + (val || '—') + '</span></div>';
      }).join('');
      return '<div class="md-row">' + cells +
        '<div class="md-row-acts"><button type="button" data-md-edit="' + view + '" data-id="' + esc(r._id) + '">编辑</button>' +
        '<button type="button" class="md-del" data-md-del="' + m.kind + '" data-id="' + esc(r._id) + '">删除</button></div>' +
        '<div class="md-row-date">' + stamp(r._created) + '</div></div>';
    }).join('') + '</div></article>';
  }

  /* ---------- 表单弹窗 ---------- */
  var modal = null;
  function openForm(view, editRow) {
    var m = MODULES[view];
    if (!m || !m.fields) return;
    closeForm();
    modal = document.createElement('div');
    modal.className = 'md-modal';
    var fieldsHTML = m.fields.map(function (f) {
      var val = editRow ? (editRow[f.key] || '') : '';
      var lab = '<label><span>' + esc(f.label) + (f.required ? ' *' : '') + '</span>';
      if (f.type === 'textarea') lab += '<textarea data-k="' + f.key + '" rows="3" maxlength="2000" placeholder="' + esc(f.placeholder || '') + '"' + (f.required ? ' required' : '') + '>' + esc(val) + '</textarea>';
      else if (f.type === 'select') {
        lab += '<select data-k="' + f.key + '">' + f.options.map(function (o) {
          return '<option value="' + esc(o) + '"' + (val === o ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select>';
      } else {
        var t = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : 'text');
        lab += '<input data-k="' + f.key + '" type="' + t + '" value="' + esc(val) + '" maxlength="500" placeholder="' + esc(f.placeholder || '') + '"' + (f.required ? ' required' : '') + '>';
      }
      return lab + '</label>';
    }).join('');
    modal.innerHTML = '<div class="md-modal-card"><h3>' + (editRow ? '编辑' : '新增') + m.label + '</h3>' +
      fieldsHTML + '<div class="md-modal-acts"><button type="button" data-md-cancel>取消</button>' +
      '<button type="button" class="md-save" data-md-confirm="' + view + '" data-id="' + (editRow ? esc(editRow._id) : '') + '">保存</button></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeForm(); });
    modal.querySelector('[data-md-cancel]').onclick = closeForm;
    modal.querySelector('[data-md-confirm]').onclick = function (ev) {
      var obj = {};
      var valid = true;
      modal.querySelectorAll('[data-k]').forEach(function (el) {
        var key = el.getAttribute('data-k');
        var f = m.fields.filter(function (x) { return x.key === key; })[0] || {};
        var v = el.value.trim();
        if (f.required && !v) valid = false;
        obj[key] = v;
      });
      if (!valid) { toast('请填写必填项'); return; }
      if (!m.fields.some(function (f) { return f.key === 'status'; }) && !obj.status) obj.status = '';
      var id = ev.target.getAttribute('data-id');
      if (id) obj._id = id;
      if (editRow) obj._created = editRow._created;
      save(m.kind, obj);
      closeForm();
      toast('已保存到当前账户');
      render();
    };
  }
  function closeForm() { if (modal) { modal.remove(); modal = null; } }

  /* ---------- 样式（主题变量，自动适配 8 平台；抖音专属不动） ---------- */
  var css = [
    '.md-card{margin-bottom:16px}',
    '.md-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:6px}',
    '.md-badge{font-size:12px;color:var(--p-muted);background:var(--p-brand-soft);padding:4px 10px;border-radius:999px}',
    '.md-add{background:var(--p-brand)!important;color:var(--p-on-brand)!important;border:none;border-radius:8px;padding:8px 16px;cursor:pointer;font-weight:600}',
    '.md-stats{margin:14px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px}',
    '.md-stats .metric{background:var(--p-brand-soft);border-radius:10px;padding:10px 14px;display:flex;flex-direction:column;gap:4px}',
    '.md-stats .metric span{font-size:12px;color:var(--p-muted)}',
    '.md-stats .metric strong{font-size:20px;color:var(--p-brand)}',
    '.md-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:16px}',
    '.md-tile{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;padding:16px;border:1px solid var(--p-border);border-radius:12px;background:var(--p-card);cursor:pointer;color:var(--p-text)!important;transition:transform .15s,box-shadow .15s}',
    'html:not([data-platform="douyin"]) .md-tile{background:var(--p-brand-soft)!important;color:var(--p-text)!important;box-shadow:none!important;opacity:1!important}',
    'html:not([data-platform="douyin"]) .md-tile:hover{background:var(--p-brand)!important;color:var(--p-on-brand)!important;transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.06)}',
    'html:not([data-platform="douyin"]) .md-tile:hover .md-tile-ico,html:not([data-platform="douyin"]) .md-tile:hover small{color:var(--p-on-brand)!important}',
    /* 抖音专属：黑底青绿字（与侧栏/导航一致），避免黑底深色字看不清 */
    'html[data-platform="douyin"] .md-tile{background:#161823!important;color:#25f4ee!important;border-color:#2a2d3a!important}',
    'html[data-platform="douyin"] .md-tile .md-tile-ico{color:#25f4ee!important}',
    'html[data-platform="douyin"] .md-tile small{color:#8be9e2!important}',
    'html[data-platform="douyin"] .md-tile:hover{background:#202434!important;box-shadow:inset 3px 0 0 #25f4ee!important}',
    '.md-tile-ico{font-size:24px;color:var(--p-brand);line-height:1}',
    '.md-tile b{font-size:15px}.md-tile small{font-size:12px;color:var(--p-muted)}',
    '.md-empty{text-align:center;padding:44px 20px;color:var(--p-muted)}',
    '.md-empty-ico{font-size:44px;color:var(--p-brand);opacity:.5;margin-bottom:12px}',
    '.md-list{display:flex;flex-direction:column;gap:10px;margin-top:14px}',
    '.md-row{border:1px solid var(--p-border);border-radius:10px;padding:12px 14px;position:relative;background:var(--p-card)}',
    '.md-cell{margin-bottom:6px}.md-cell small{display:block;font-size:11px;color:var(--p-muted);margin-bottom:2px}',
    '.md-cell span{font-size:14px;color:var(--p-text);white-space:pre-wrap;word-break:break-word}',
    '.md-row-acts{display:flex;gap:8px;margin-top:8px}',
    '.md-row-acts button{border:1px solid var(--p-border);background:transparent;color:var(--p-brand);border-radius:6px;padding:4px 12px;font-size:12px;cursor:pointer}',
    '.md-row-acts button.md-del{color:#c0392b}',
    '.md-row-date{position:absolute;top:12px;right:14px;font-size:11px;color:var(--p-muted)}',
    '.md-modal{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px}',
    '.md-modal-card{background:var(--p-card);border-radius:14px;padding:24px;width:min(560px,96vw);max-height:88vh;overflow:auto;color:var(--p-text)}',
    '.md-modal-card h3{margin:0 0 16px;color:var(--p-text)}',
    '.md-modal-card label{display:block;margin-bottom:12px}',
    '.md-modal-card label span{display:block;font-size:13px;font-weight:600;margin-bottom:5px;color:var(--p-text)}',
    '.md-modal-card input,.md-modal-card select,.md-modal-card textarea{width:100%;padding:9px 11px;border:1px solid var(--p-border);border-radius:8px;background:#fff;color:#222;font-size:14px;box-sizing:border-box}',
    '.md-modal-acts{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}',
    '.md-modal-acts button{border:1px solid var(--p-border);border-radius:8px;padding:8px 18px;cursor:pointer;background:transparent;color:var(--p-text)}',
    '.md-modal-acts .md-save{background:var(--p-brand)!important;color:var(--p-on-brand)!important;border:none;font-weight:600}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'modules-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ---------- 事件委托 ---------- */
  document.addEventListener('click', function (e) {
    var goBtn = e.target.closest('[data-md-go]');
    if (goBtn) { if (window.go) window.go(goBtn.getAttribute('data-md-go')); return; }
    var addBtn = e.target.closest('[data-md-add]');
    if (addBtn) { openForm(addBtn.getAttribute('data-md-add'), null); return; }
    var editBtn = e.target.closest('[data-md-edit]');
    if (editBtn) {
      var v = editBtn.getAttribute('data-md-edit');
      var id = editBtn.getAttribute('data-id');
      var row = all(MODULES[v].kind).filter(function (r) { return r._id === id; })[0];
      openForm(v, row || null);
      return;
    }
    var delBtn = e.target.closest('[data-md-del]');
    if (delBtn) {
      var kind = delBtn.getAttribute('data-md-del');
      var did = delBtn.getAttribute('data-id');
      if (window.confirm('删除这条记录？该操作不可撤销。')) { remove(kind, did); toast('已删除'); render(); }
      return;
    }
  });

  /* ---------- render 劫持：覆盖占位页 ---------- */
  var previous = render;
  render = function () {
    previous(); // 含 nav-sidebar 的 decorate + 占位渲染
    if (!MODULES[view]) return;
    var m = MODULES[view];
    var page = document.getElementById('page');
    if (!page) return;
    var heading = document.getElementById('heading');
    var headerP = document.querySelector('header p');
    var notice = document.querySelector('main > .notice');
    var proto = document.querySelector('.prototype');
    var newBtn = document.getElementById('new');

    // 恢复被 nav-sidebar 占位逻辑隐藏的 UI
    if (notice) notice.hidden = false;
    if (proto) proto.hidden = false;
    if (newBtn) newBtn.hidden = false;
    if (heading) heading.textContent = m.label;
    if (headerP) headerP.textContent = m.desc;

    page.innerHTML = m.aggregate ? homeHTML() : moduleHTML(view);
  };

  window.Modules = { installed: true, modules: Object.keys(MODULES) };
})();
