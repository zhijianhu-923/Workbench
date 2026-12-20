/*!
 * account-links.js — 平台账号链接面板（v3.0.0）
 * ------------------------------------------------------------------
 * 职责：在「账号定位」视图顶部注入「平台账号互连」卡片：
 *   · 展示当前账户已保存的主页链接 / 连接状态
 *   · 打开主页 / 复制链接 / 设置链接（调用 AccountStore.setLink）
 *   · 明确说明：本地仅保存链接以便跳转与后续接口对接，不自动访问、不代表已授权
 * 依赖：local-auth.js（AccountStore）、account-switcher.js（管理弹窗入口）
 * 零侵入：不改业务 JS；删 index.html 中本脚本引用即回滚。
 */
(function () {
  'use strict';
  if (!window.AccountStore) return;
  var Store = window.AccountStore;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var css = [
    '.al-card{margin-bottom:16px}',
    '.al-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}',
    '.al-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;background:var(--p-brand-soft);color:var(--p-brand)}',
    '.al-badge.off{background:#f0f0f0;color:#888}',
    '.al-url{font-size:13px;color:var(--p-muted);word-break:break-all;background:var(--p-brand-soft);padding:8px 12px;border-radius:8px;margin:8px 0}',
    '.al-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
    '.al-tip{font-size:12px;color:var(--p-muted);line-height:1.7;margin-top:10px}',
    '.al-card button.secondary{cursor:pointer}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'account-links-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function panelHTML() {
    var acc = Store.active();
    var linked = !!acc.link;
    var plat = acc.platformName || '平台';
    var badge = linked
      ? '<span class="al-badge">🔗 已关联 ' + esc(plat) + '主页</span>'
      : '<span class="al-badge off">○ 未关联 · 点击右上角账户管理设置</span>';
    return '<article class="card al-card" id="alPanel">' +
      '<div class="al-head"><h2 style="margin:0">平台账号互连</h2>' + badge + '</div>' +
      '<p>把当前工作台账户与真实平台账号的主页关联起来，便于一键跳转核对，并为后续数据连通预留入口。</p>' +
      (linked
        ? '<div class="al-url" id="alUrl">' + esc(acc.link) + '</div>' +
          '<div class="al-acts">' +
            '<button class="secondary" id="alOpen" type="button">打开主页 ↗</button>' +
            '<button class="secondary" id="alCopy" type="button">复制链接</button>' +
            '<button class="secondary" id="alEdit" type="button">修改链接</button>' +
            '<button class="secondary" id="alClear" type="button">清除</button>' +
          '</div>'
        : '<div class="al-acts">' +
            '<button class="secondary" id="alSet" type="button">＋ 设置主页链接</button>' +
          '</div>' +
          (acc.hint ? '<p class="al-tip">粘贴示例：' + esc(acc.hint) + '</p>' : '')) +
      '<p class="al-tip">说明：链接仅保存在本机浏览器，用于跳转与后续接口对接；工作台不会自动访问该地址，也不代表已获得平台授权。真正的数据连通需接入平台开放接口。</p>' +
      '</article>';
  }

  function bind() {
    var acc = Store.active();
    function setLink() {
      var hint = acc.hint ? ('\n\n示例：' + acc.hint) : '';
      var v = window.prompt('设置「' + acc.name + '」的' + (acc.platformName || '平台') + '主页链接' + hint, acc.link || '');
      if (v === null) return;
      v = v.trim();
      if (v && !/^https?:\/\//i.test(v)) { window.alert('链接需以 http:// 或 https:// 开头'); return; }
      Store.setLink(acc.id, v);
    }
    var openBtn = document.getElementById('alOpen');
    if (openBtn) openBtn.onclick = function () { if (acc.link) window.open(acc.link, '_blank', 'noopener'); };
    var copyBtn = document.getElementById('alCopy');
    if (copyBtn) copyBtn.onclick = function () {
      if (!acc.link) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(acc.link).then(function () { window.alert('链接已复制'); }, function () { window.prompt('请手动复制：', acc.link); });
      } else window.prompt('请手动复制：', acc.link);
    };
    var editBtn = document.getElementById('alEdit');
    if (editBtn) editBtn.onclick = setLink;
    var setBtn = document.getElementById('alSet');
    if (setBtn) setBtn.onclick = setLink;
    var clearBtn = document.getElementById('alClear');
    if (clearBtn) clearBtn.onclick = function () {
      if (window.confirm('清除「' + acc.name + '」的主页链接？')) Store.setLink(acc.id, '');
    };
  }

  var previous = render;
  render = function () {
    previous();
    if (view !== '账号定位') return;
    var page = document.getElementById('page');
    if (!page) return;
    if (document.getElementById('alPanel')) return; // 已注入则跳过
    page.insertAdjacentHTML('afterbegin', panelHTML());
    bind();
  };

  // 账户切换后样式/数据刷新由 render 重建完成；这里补触发一次以更新面板
  document.addEventListener('redbook-auth', function () {
    if (view === '账号定位') render();
  });

  window.AccountLinks = { installed: true };
})();
