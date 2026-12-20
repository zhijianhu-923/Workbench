/*!
 * account-switcher.js — 多平台账户切换器（顶部下拉）
 * 依赖：local-auth.js 暴露的 window.AccountStore
 * 职责：在 header 注入「当前账户」按钮 + 下拉面板；支持切换 / 新增 / 改名 / 删除账户。
 * 切换账户后派发 redbook-auth 事件，让 app.js 及各业务模块重新加载当前账户分区数据。
 */
(function () {
  'use strict';
  var Store = window.AccountStore;
  if (!Store) return;

  /* ---------- 样式（内联注入，不改动原 style.css） ---------- */
  var CSS = [
    '.as-wrap{position:relative;display:inline-flex;align-items:center;margin-left:auto;margin-right:12px}',
    '.as-trigger{display:inline-flex;align-items:center;gap:9px;padding:6px 12px;border:1px solid rgba(0,0,0,.12);',
    'border-radius:999px;background:#fff;cursor:pointer;font-size:13px;line-height:1.2;min-width:150px;transition:border-color .15s}',
    '.as-trigger:hover{border-color:rgba(0,0,0,.32)}',
    '.as-avatar{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;',
    'color:#fff;font-size:12px;font-weight:600;flex:0 0 auto}',
    '.as-meta{display:flex;flex-direction:column;text-align:left;overflow:hidden}',
    '.as-name{font-weight:600;color:#1a1a1a;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.as-plat{font-size:11px;color:#888;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.as-caret{margin-left:auto;color:#888;font-size:10px}',
    '.as-menu{position:absolute;top:calc(100% + 8px);right:0;width:296px;max-height:460px;overflow:auto;background:#fff;',
    'border:1px solid rgba(0,0,0,.12);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.12);z-index:9999;padding:8px}',
    '.as-menu[hidden]{display:none}',
    '.as-tabs{display:flex;align-items:center;justify-content:space-between;padding:6px 8px 10px;border-bottom:1px solid rgba(0,0,0,.07);margin-bottom:6px}',
    '.as-tabs b{font-size:13px;color:#1a1a1a;font-weight:600}',
    '.as-add{border:0;background:#1a1a1a;color:#fff;border-radius:8px;padding:5px 10px;font-size:12px;cursor:pointer}',
    '.as-group{padding:6px 4px 2px;font-size:11px;color:#999}',
    '.as-item{display:flex;align-items:center;gap:9px;width:100%;padding:8px;border:0;background:transparent;',
    'border-radius:9px;cursor:pointer;text-align:left;font-size:13px;color:#1a1a1a}',
    '.as-item:hover{background:#f5f5f5}',
    '.as-item.active{background:#eef3ff}',
    '.as-item .as-avatar{width:24px;height:24px;font-size:11px}',
    '.as-item .as-txt{flex:1;min-width:0}',
    '.as-item .as-txt b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.as-item .as-txt small{display:block;color:#999;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.as-check{color:#2563eb;font-size:13px;flex:0 0 auto}',
    '.as-count{color:#999;font-size:11px;flex:0 0 auto}',
    '.as-foot{display:flex;justify-content:flex-end;gap:8px;padding-top:8px;margin-top:6px;border-top:1px solid rgba(0,0,0,.07)}',
    '.as-foot button{border:1px solid rgba(0,0,0,.12);background:#fff;border-radius:8px;padding:5px 10px;font-size:12px;cursor:pointer;color:#333}',
    '.as-foot button:hover{background:#f5f5f5}',
    '.as-mask{position:absolute;inset:0;z-index:9998}',
    '.as-modal{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:10000}',
    '.as-modal[hidden]{display:none}',
    '.as-card{width:420px;max-width:92vw;background:#fff;border-radius:16px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.2)}',
    '.as-card h3{margin:0 0 14px;font-size:15px;font-weight:600;color:#1a1a1a}',
    '.as-card label{display:block;font-size:12px;color:#666;margin:10px 0 4px}',
    '.as-card input,.as-card select{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid rgba(0,0,0,.15);',
    'border-radius:8px;font-size:13px;color:#1a1a1a;background:#fff}',
    '.as-card .as-row{display:flex;gap:10px}',
    '.as-card .as-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}',
    '.as-card button{border:1px solid rgba(0,0,0,.15);background:#fff;border-radius:8px;padding:7px 14px;font-size:13px;cursor:pointer}',
    '.as-card .as-primary{background:#1a1a1a;color:#fff;border-color:#1a1a1a}',
    '.as-list{max-height:220px;overflow:auto;margin:6px 0 4px}',
    '.as-list .as-item{padding:6px 8px}',
    '.as-edit{border:1px solid rgba(0,0,0,.12);background:#fff;color:#333;font-size:11px;cursor:pointer;padding:3px 7px;border-radius:6px;white-space:nowrap}',
    '.as-edit:hover{background:#f5f5f5}',
    '.as-del{border:0;background:transparent;color:#c0392b;font-size:12px;cursor:pointer;padding:4px 6px}',
    '.as-tools{display:flex;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(0,0,0,.07)}',
    '.as-tools button{flex:1;border:1px solid rgba(0,0,0,.15);background:#fff;border-radius:8px;padding:7px 8px;font-size:12px;cursor:pointer;color:#333}',
    '.as-tools button:hover{background:#f5f5f5}'
  ].join('\n');
  var styleEl = document.createElement('style');
  styleEl.textContent = CSS;
  (document.head || document.documentElement).appendChild(styleEl);

  /* ---------- DOM 结构 ---------- */
  var wrap = document.createElement('div');
  wrap.className = 'as-wrap';
  wrap.innerHTML =
    '<button class="as-trigger" id="asTrigger" type="button" title="切换账户">' +
      '<span class="as-avatar" id="asAvatar">号</span>' +
      '<span class="as-meta"><span class="as-name" id="asName">账户</span>' +
      '<span class="as-plat" id="asPlat">平台</span></span>' +
      '<span class="as-caret">▼</span>' +
    '</button>' +
    '<div class="as-menu" id="asMenu" hidden></div>';
  var mask = document.createElement('div');
  mask.className = 'as-mask';
  mask.hidden = true;
  document.body.appendChild(mask);

  var header = document.querySelector('header');
  if (!header) return;
  header.appendChild(wrap);

  var modal = document.createElement('div');
  modal.className = 'as-modal';
  modal.hidden = true;
  modal.innerHTML =
    '<div class="as-card">' +
      '<h3>账户管理</h3>' +
      '<div class="as-list" id="asManageList"></div>' +
      '<label>平台</label><select id="asPlatform"></select>' +
      '<div class="as-row"><div style="flex:1"><label>账户名称</label>' +
      '<input id="asNewName" maxlength="40" placeholder="如：主号 / 副号"></div>' +
      '<div style="flex:1"><label>账号标识（可选）</label>' +
      '<input id="asNewHandle" maxlength="60" placeholder="如：@myname"></div></div>' +
      '<div class="as-row" style="margin-top:8px"><div style="flex:1"><label>主页链接（可选 · 用于平台互连）</label>' +
      '<input id="asNewLink" maxlength="500" placeholder="粘贴该平台账号主页链接"></div></div>' +
      '<div class="as-actions"><button id="asCancel" type="button">取消</button>' +
      '<button id="asSave" class="as-primary" type="button">新增账户</button></div>' +
      '<div class="as-tools"><button id="asExport" type="button">导出全部备份</button>' +
      '<button id="asImport" type="button">从备份恢复</button></div>' +
      '<input id="asImportFile" type="file" accept="application/json,.json" hidden>' +
    '</div>';
  document.body.appendChild(modal);

  var $ = function (id) { return document.getElementById(id); };
  var menu = $('asMenu');

  /* ---------- 渲染当前账户按钮 ---------- */
  function renderTrigger() {
    var acc = Store.active();
    $('asAvatar').textContent = acc.icon || '号';
    $('asAvatar').style.background = acc.color || '#888';
    $('asName').textContent = acc.name || '账户';
    $('asPlat').textContent = (acc.platformName || '平台') + (acc.handle ? ' · ' + acc.handle : '');
  }

  /* ---------- 渲染下拉（按平台分组） ---------- */
  function renderMenu() {
    var list = Store.list();
    var groups = {};
    list.forEach(function (a) {
      var key = a.platformName || '其他';
      (groups[key] = groups[key] || []).push(a);
    });
    var html = '<div class="as-tabs"><b>切换账户 · ' + list.length + ' 个</b>' +
      '<button class="as-add" id="asAddBtn" type="button">＋ 新增</button></div>';
    Object.keys(groups).forEach(function (gname) {
      html += '<div class="as-group">' + gname + '</div>';
      groups[gname].forEach(function (a) {
        html += '<button class="as-item' + (a.active ? ' active' : '') + '" data-id="' + a.id + '" type="button">' +
          '<span class="as-avatar" style="background:' + a.color + '">' + a.icon + '</span>' +
          '<span class="as-txt"><b>' + esc(a.name) + '</b>' +
          '<small>' + (a.handle ? esc(a.handle) : '未设置标识') + '</small></span>' +
          '<span class="as-count">' + a.count + ' 条</span>' +
          (a.active ? '<span class="as-check">✓</span>' : '') +
          '</button>';
      });
    });
    html += '<div class="as-foot"><button id="asManageBtn" type="button">管理账户</button>' +
      '<button id="asCloseBtn" type="button">关闭</button></div>';
    menu.innerHTML = html;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function openMenu() { renderMenu(); menu.hidden = false; mask.hidden = false; }
  function closeMenu() { menu.hidden = true; mask.hidden = true; }
  function refreshAll() { renderTrigger(); renderMenu(); }

  /* ---------- 切换账户 ---------- */
  menu.addEventListener('click', function (e) {
    if (e.target.closest('#asCloseBtn')) { closeMenu(); return; }
    if (e.target.closest('#asAddBtn')) { closeMenu(); openModal(); return; }
    if (e.target.closest('#asManageBtn')) { closeMenu(); openModal(); return; }
    var item = e.target.closest('.as-item[data-id]');
    if (item) {
      var id = item.getAttribute('data-id');
      if (id && id !== Store.activeId()) {
        Store.switchTo(id);
        renderTrigger();
        closeMenu();
      }
    }
  });

  $('asTrigger').addEventListener('click', function (e) {
    e.stopPropagation();
    if (menu.hidden) openMenu(); else closeMenu();
  });
  mask.addEventListener('click', closeMenu);
  document.addEventListener('click', function (e) {
    if (!wrap.contains(e.target) && !menu.hidden) closeMenu();
  });
  document.addEventListener('redbook-auth', renderTrigger);

  /* ---------- 账户管理弹窗 ---------- */
  function renderManageList() {
    var list = Store.list();
    var html = '';
    list.forEach(function (a) {
      html += '<div class="as-item">' +
        '<span class="as-avatar" style="background:' + a.color + '">' + a.icon + '</span>' +
        '<span class="as-txt"><b>' + esc(a.name) + (a.active ? '（当前）' : '') + '</b>' +
        '<small>' + a.platformName + (a.handle ? ' · ' + esc(a.handle) : '') + (a.link ? ' · 🔗已关联' : ' · 未关联') + '</small></span>' +
        '<button class="as-edit" data-rename="' + a.id + '" type="button">改名</button>' +
        '<button class="as-edit" data-handle="' + a.id + '" type="button">标识</button>' +
        '<button class="as-edit" data-link="' + a.id + '" type="button">' + (a.link ? '改链接' : '链接') + '</button>' +
        (list.length > 1 ? '<button class="as-del" data-del="' + a.id + '" type="button">删除</button>' : '') +
        '</div>';
    });
    $('asManageList').innerHTML = html;
  }
  function openModal() {
    var sel = $('asPlatform');
    sel.innerHTML = Object.keys(Store.PLATFORMS).map(function (k) {
      return '<option value="' + k + '">' + Store.PLATFORMS[k].name + '</option>';
    }).join('');
    $('asNewName').value = '';
    $('asNewHandle').value = '';
    $('asNewLink').value = '';
    renderManageList();
    modal.hidden = false;
  }
  function closeModal() { modal.hidden = true; }
  $('asCancel').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

  $('asManageList').addEventListener('click', function (e) {
    var renameBtn = e.target.closest('[data-rename]');
    var handleBtn = e.target.closest('[data-handle]');
    var linkBtn = e.target.closest('[data-link]');
    var delBtn = e.target.closest('[data-del]');
    if (!renameBtn && !handleBtn && !linkBtn && !delBtn) return;
    var id = (renameBtn || handleBtn || linkBtn || delBtn).getAttribute(
      renameBtn ? 'data-rename' : handleBtn ? 'data-handle' : linkBtn ? 'data-link' : 'data-del');
    var acc = Store.list().filter(function (a) { return a.id === id; })[0];
    if (!acc) return;

    if (renameBtn) {
      var name = window.prompt('修改账户名称', acc.name);
      if (name === null) return;
      name = name.trim();
      if (!name) { window.alert('名称不能为空'); return; }
      if (Store.rename(id, name)) { renderTrigger(); renderManageList(); }
      return;
    }
    if (handleBtn) {
      var handle = window.prompt('设置账号标识（如 @myname，留空清除）', acc.handle || '');
      if (handle === null) return;
      if (Store.setHandle(id, handle.trim())) { renderTrigger(); renderManageList(); }
      return;
    }
    if (linkBtn) {
      var hint = acc.hint ? ('\n\n示例：' + acc.hint) : '';
      var link = window.prompt(
        '设置「' + acc.name + '」的主页链接（用于平台互连 / 数据连通预留）' + hint +
        '\n\n留空可清除。工作台不会自动访问该链接，仅保存以便跳转与后续接口对接。',
        acc.link || '');
      if (link === null) return;
      link = link.trim();
      if (link && !/^https?:\/\//i.test(link)) { window.alert('链接需以 http:// 或 https:// 开头'); return; }
      if (Store.setLink(id, link)) { renderTrigger(); renderManageList(); }
      return;
    }
    if (delBtn) {
      if (!window.confirm('删除账户「' + acc.name + '」？该账户下的所有本地数据将一并删除，且不可恢复。')) return;
      if (Store.remove(id)) { renderTrigger(); renderManageList(); }
    }
  });

  $('asSave').addEventListener('click', function () {
    var name = $('asNewName').value.trim();
    var handle = $('asNewHandle').value.trim();
    var link = $('asNewLink').value.trim();
    var platform = $('asPlatform').value;
    if (!name) { window.alert('请填写账户名称'); return; }
    if (link && !/^https?:\/\//i.test(link)) { window.alert('主页链接需以 http:// 或 https:// 开头'); return; }
    Store.add({ platform: platform, name: name, handle: handle, link: link });
    $('asNewName').value = ''; $('asNewHandle').value = ''; $('asNewLink').value = '';
    renderTrigger(); renderManageList();
  });

  /* ---------- 全账户备份 / 恢复 ---------- */
  $('asExport').addEventListener('click', function () {
    var snapshot = Store.exportAll();
    var text = JSON.stringify(snapshot, null, 2);
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = '盟主工作台全账户备份_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  $('asImport').addEventListener('click', function () { $('asImportFile').click(); });
  $('asImportFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var payload;
      try { payload = JSON.parse(reader.result); }
      catch (err) { window.alert('备份文件不是有效的 JSON'); return; }
      if (!payload || payload.format !== 'redbook-multi-account-backup') {
        window.alert('这不是本工作台的全账户备份文件'); return;
      }
      var accCount = (payload.accounts || []).length;
      var recCount = 0;
      Object.keys(payload.data || {}).forEach(function (k) {
        recCount += (payload.data[k].records || []).length;
      });
      e.target.value = '';
      var mode;
      if (window.confirm('备份含 ' + accCount + ' 个账户、' + recCount + ' 条资料。\n\n点「确定」= 替换（清空现有账户后整体恢复）\n点「取消」= 选择合并模式')) {
        mode = 'replace';
      } else if (window.confirm('合并导入？保留现有账户，追加或覆盖同名账户的資料。\n\n点「确定」= 合并，点「取消」= 放弃恢复')) {
        mode = 'merge';
      } else {
        return;
      }
      var result = Store.importAll(payload, mode);
      if (result && result.ok) {
        window.alert('恢复完成：' + result.accounts + ' 个账户，' + result.records + ' 条资料');
        renderTrigger(); renderManageList();
      } else {
        window.alert((result && result.error) || '恢复失败');
      }
    };
    reader.readAsText(file);
  });

  /* ---------- 初始化 ---------- */
  function init() { renderTrigger(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
