/*!
 * local-auth.js — 多平台账户矩阵 · 本地会话与数据层（免登录补丁 v2）
 * ------------------------------------------------------------------
 * 架构（①本地存储 + ②接口层 融合方案）：
 *   · 账户清单：ACCOUNTS_KEY 存 [{id, platform, name, handle, created}] 与 activeId
 *   · 数据分区：每个账户独立 WS_PREFIX+id 的 records，切换账户即换库，互不串数据
 *   · 接口层  ：window.AccountStore 暴露 list/active/switch/add/rename/remove/records/
 *               writeRecord —— 将来接真实后端时，只替换本文件内部实现，业务脚本零改动
 *   · 兼容    ：首次运行把旧版单账户数据(redbook_local_workspace_v1)迁入首个小红书账户
 * 可回滚：删除 index.html 中 local-auth.js / account-switcher.js 的 <script> 引用即可。
 */
(function () {
  'use strict';

  /* ---------- 平台字典（新增平台只需在这里加一行） ----------
   * homeTpl：主页链接模板，{id} 处替换为账号ID；用于校验/识别各平台主页。
   * hint：给用户的粘贴示例。仅作识别用途，不主动发起任何网络请求。 */
  var PLATFORMS = {
    xhs:      { name: '小红书', icon: '红', color: '#ff2442', host: 'xiaohongshu.com',  homeTpl: 'https://www.xiaohongshu.com/user/profile/{id}', hint: 'https://www.xiaohongshu.com/user/profile/…' },
    douyin:   { name: '抖音',   icon: '抖', color: '#161823', host: 'douyin.com',       homeTpl: 'https://www.douyin.com/user/{id}',           hint: 'https://www.douyin.com/user/…' },
    sph:      { name: '视频号', icon: '视', color: '#07c160', host: 'weixin.qq.com',    homeTpl: '', hint: '粘贴视频号主页或分享链接' },
    weibo:    { name: '微博',   icon: '博', color: '#e6162d', host: 'weibo.com',        homeTpl: 'https://weibo.com/u/{id}',                  hint: 'https://weibo.com/u/…' },
    bilibili: { name: 'B站',    icon: 'B',  color: '#fb7299', host: 'bilibili.com',     homeTpl: 'https://space.bilibili.com/{id}',           hint: 'https://space.bilibili.com/…' },
    gzh:      { name: '公众号', icon: '公', color: '#2ba245', host: 'mp.weixin.qq.com', homeTpl: '', hint: '粘贴公众号主页或文章链接' },
    kuaishou: { name: '快手',   icon: '快', color: '#ff4906', host: 'kuaishou.com',     homeTpl: 'https://www.kuaishou.com/profile/{id}',     hint: 'https://www.kuaishou.com/profile/…' },
    zhihu:    { name: '知乎',   icon: '知', color: '#056de8', host: 'zhihu.com',        homeTpl: 'https://www.zhihu.com/people/{id}',         hint: 'https://www.zhihu.com/people/…' }
  };

  var ACCOUNTS_KEY = 'redbook_accounts_v1';
  var ACTIVE_KEY = 'redbook_active_account_v1';
  var WS_PREFIX = 'redbook_ws_';
  var LEGACY_KEY = 'redbook_local_workspace_v1';

  /* ---------- 存储适配（无 localStorage / 写满时退化为内存，FIX(P2): 显式提示不再静默） ---------- */
  var memory = {};
  var degraded = false;       // 是否已退化为内存
  var degradeReason = '';     // 退化原因
  var degradeNotified = false; // 提示只弹一次，避免刷屏
  var store = (function () {
    try {
      var t = '__t__';
      window.localStorage.setItem(t, t);
      window.localStorage.removeItem(t);
      return window.localStorage;
    } catch (e) { markDegraded('localStorage 不可用（浏览器禁用或隐私模式）'); return null; }
  })();
  function markDegraded(reason) {
    degraded = true;
    degradeReason = reason || '存储写入失败';
    if (degradeNotified) return;
    degradeNotified = true;
    try { if (window.console && console.warn) console.warn('[local-auth] ' + degradeReason + '，数据仅保留在当前页面内存中，刷新后会丢失'); } catch (e) {}
    // 注入一次性可见 banner（DOM 就绪后）
    function showBanner() {
      try {
        if (!document.body || document.getElementById('ls-degraded-banner')) return;
        var b = document.createElement('div');
        b.id = 'ls-degraded-banner';
        b.textContent = '⚠ 本地存储不可用，资料仅保存在当前页面内存中，刷新后会丢失。请及时用“导出全部备份”保存。';
        b.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#c0392b;color:#fff;padding:10px 16px;font:14px/1.5 sans-serif;text-align:center;box-shadow:0 -2px 8px rgba(0,0,0,.2)');
        document.body.appendChild(b);
      } catch (e) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBanner);
    else showBanner();
  }
  function rawGet(k) {
    if (store) { try { return store.getItem(k); } catch (e) { return null; } }
    return Object.prototype.hasOwnProperty.call(memory, k) ? memory[k] : null;
  }
  function rawSet(k, v) {
    if (!store) { markDegraded(); memory[k] = v; return; }
    try { store.setItem(k, v); }
    catch (e) { markDegraded('本地存储写入失败（可能空间已满）'); memory[k] = v; }
  }
  function rawDel(k) {
    if (!store) { delete memory[k]; return; }
    try { store.removeItem(k); } catch (e) { delete memory[k]; }
  }
  function readJSON(k, fallback) {
    try { var r = rawGet(k); return r ? JSON.parse(r) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(k, v) { rawSet(k, JSON.stringify(v)); }
  function now() { return Math.floor(Date.now() / 1000); }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- 账户清单：读取 / 初始化 / 迁移 ---------- */
  function loadAccounts() {
    var reg = readJSON(ACCOUNTS_KEY, null);
    if (reg && Array.isArray(reg.accounts) && reg.accounts.length) return reg;
    // 首次运行：创建默认账户并迁移旧数据
    var migrated = readJSON(LEGACY_KEY, null);
    var first = {
      id: 'acc_xhs_default', platform: 'xhs', name: '本地用户', handle: '',
      created: now(), migrated: !!(migrated && Array.isArray(migrated.records) && migrated.records.length)
    };
    var reg2 = { accounts: [first], activeId: first.id };
    writeJSON(ACCOUNTS_KEY, reg2);
    writeJSON(WS_PREFIX + first.id, { records: (migrated && Array.isArray(migrated.records)) ? migrated.records : [] });
    rawSet(ACTIVE_KEY, first.id);
    return reg2;
  }
  function saveAccounts(reg) { writeJSON(ACCOUNTS_KEY, reg); }

  function findAccount(id) {
    var reg = loadAccounts();
    for (var i = 0; i < reg.accounts.length; i++) {
      if (reg.accounts[i].id === id) return reg.accounts[i];
    }
    return null;
  }
  function getActiveId() {
    var reg = loadAccounts();
    var want = rawGet(ACTIVE_KEY) || reg.activeId;
    if (findAccount(want)) return want;
    return reg.accounts[0].id;
  }
  function getActive() { return findAccount(getActiveId()) || loadAccounts().accounts[0]; }
  function decorate(acc) {
    if (!acc) return acc;
    var p = PLATFORMS[acc.platform] || { name: acc.platform || '未知', icon: '号', color: '#888780' };
    return {
      id: acc.id, platform: acc.platform, name: acc.name, handle: acc.handle || '',
      link: acc.link || '', homeTpl: p.homeTpl || '', host: p.host || '', hint: p.hint || '',
      created: acc.created || 0, platformName: p.name, icon: p.icon, color: p.color
    };
  }
  function countRecords(id) {
    var d = readJSON(WS_PREFIX + id, { records: [] });
    return Array.isArray(d.records) ? d.records.length : 0;
  }

  /* ---------- 当前账户的 records 读写 ---------- */
  function loadRecords(accountId) {
    var id = accountId || getActiveId();
    var d = readJSON(WS_PREFIX + id, { records: [] });
    if (!d || !Array.isArray(d.records)) d = { records: [] };
    return d;
  }
  function saveRecords(db, accountId) { writeJSON(WS_PREFIX + (accountId || getActiveId()), db); }
  function doWrite(body, accountId) {
    body = body || {};
    var db = loadRecords(accountId);
    var kind = String(body.kind || '');
    var id = String(body.id || '');
    var action = String(body.action || 'save');
    var idx = -1;
    for (var i = 0; i < db.records.length; i++) {
      if (db.records[i].kind === kind && db.records[i].id === id) { idx = i; break; }
    }
    var rec;
    if (action === 'archive' || action === 'restore') {
      rec = idx >= 0 ? db.records[idx] : { kind: kind, id: id, data: {}, created: now(), version: 0 };
      rec.archived = action === 'archive';
      rec.version = (rec.version || 0) + 1;
      if (idx < 0) db.records.unshift(rec);
    } else {
      if (idx >= 0) {
        rec = db.records[idx];
        rec.data = body.data || {};
        rec.archived = false;
        rec.version = (rec.version || 0) + 1;
      } else {
        rec = { kind: kind, id: id, data: body.data || {}, created: now(), version: 1, archived: false };
        db.records.unshift(rec);
      }
    }
    saveRecords(db, accountId);
    return { record: rec };
  }

  /* ---------- 对外接口层：AccountStore（将来替换这里即可接后端） ---------- */
  function emitAuth() {
    try { document.dispatchEvent(new Event('redbook-auth')); } catch (e) {}
  }
  var AccountStore = {
    PLATFORMS: PLATFORMS,
    list: function () {
      var reg = loadAccounts();
      return reg.accounts.map(function (a) {
        var d = decorate(a);
        d.count = countRecords(a.id);
        d.active = a.id === getActiveId();
        return d;
      });
    },
    active: function () { return decorate(getActive()); },
    activeId: function () { return getActiveId(); },
    switchTo: function (id) {
      if (!findAccount(id)) return false;
      rawSet(ACTIVE_KEY, id);
      var reg = loadAccounts(); reg.activeId = id; saveAccounts(reg);
      emitAuth();
      return true;
    },
    add: function (opts) {
      opts = opts || {};
      var ALIAS = { shipinhao: 'sph', video: 'sph', wechat: 'gzh', weixin: 'gzh', xiaohongshu: 'xhs', bilibili_: 'bilibili' };
      var key = ALIAS[opts.platform] || opts.platform;
      var platform = PLATFORMS[key] ? key : 'xhs';
      var acc = {
        id: uid('acc'), platform: platform,
        name: String(opts.name || (PLATFORMS[platform].name + '账号')).slice(0, 40),
        handle: String(opts.handle || '').slice(0, 60),
        link: String(opts.link || '').slice(0, 500),
        created: now()
      };
      var reg = loadAccounts();
      reg.accounts.push(acc); saveAccounts(reg);
      writeJSON(WS_PREFIX + acc.id, { records: [] });
      return decorate(acc);
    },
    rename: function (id, name) {
      var reg = loadAccounts();
      for (var i = 0; i < reg.accounts.length; i++) {
        if (reg.accounts[i].id === id) {
          reg.accounts[i].name = String(name || reg.accounts[i].name).slice(0, 40);
          saveAccounts(reg);
          if (id === getActiveId()) emitAuth();
          return true;
        }
      }
      return false;
    },
    setHandle: function (id, handle) {
      var reg = loadAccounts();
      for (var i = 0; i < reg.accounts.length; i++) {
        if (reg.accounts[i].id === id) {
          reg.accounts[i].handle = String(handle || '').slice(0, 60);
          saveAccounts(reg);
          // FIX(P1): 与 rename 对齐，当前账户改标识后同步刷新视图
          if (id === getActiveId()) emitAuth();
          return true;
        }
      }
      return false;
    },
    /* v3.0.0: 保存账户主页链接（用于与平台互连/数据连通预留），留空清除 */
    setLink: function (id, link) {
      var reg = loadAccounts();
      for (var i = 0; i < reg.accounts.length; i++) {
        if (reg.accounts[i].id === id) {
          reg.accounts[i].link = String(link || '').trim().slice(0, 500);
          saveAccounts(reg);
          if (id === getActiveId()) emitAuth();
          return true;
        }
      }
      return false;
    },
    remove: function (id) {
      var reg = loadAccounts();
      if (reg.accounts.length <= 1) return false;
      var idx = -1;
      for (var i = 0; i < reg.accounts.length; i++) if (reg.accounts[i].id === id) { idx = i; break; }
      if (idx < 0) return false;
      // FIX(P0): 删除前先记录是否为当前账户——splice 后 getActiveId() 已回退，原判断恒为假
      var wasActive = (getActiveId() === id);
      reg.accounts.splice(idx, 1); saveAccounts(reg);
      rawDel(WS_PREFIX + id);
      if (wasActive) {
        var next = reg.accounts[0].id;
        rawSet(ACTIVE_KEY, next); reg.activeId = next; saveAccounts(reg);
      }
      // FIX(P0): 无条件派发，让所有模块重建视图（删除非当前账户也需刷新计数）
      emitAuth();
      return true;
    },
    records: function (id) { return loadRecords(id).records.slice(); },
    writeRecord: function (body, id) { return doWrite(body, id).record; },
    reset: function (id) {
      var target = id || getActiveId();
      writeJSON(WS_PREFIX + target, { records: [] });
      emitAuth();
      return true;
    },
    /* FIX(P1): 全账户快照导出 / 恢复——覆盖所有账户及其数据分区，而非仅当前账户 */
    exportAll: function () {
      var reg = loadAccounts();
      var data = {};
      reg.accounts.forEach(function (a) {
        var db = readJSON(WS_PREFIX + a.id, { records: [] });
        data[a.id] = { account: decorate(a), records: (db && Array.isArray(db.records)) ? db.records : [] };
      });
      return {
        format: 'redbook-multi-account-backup',
        version: 2,
        exported_at: new Date().toISOString(),
        activeId: getActiveId(),
        accounts: reg.accounts.map(decorate),
        data: data
      };
    },
    /* mode: 'replace' 清空后整体恢复 | 'merge' 追加/覆盖同名账户。返回统计，失败返回 {error} */
    importAll: function (payload, mode) {
      try {
        if (!payload || payload.format !== 'redbook-multi-account-backup' ||
            !Array.isArray(payload.accounts) || !payload.accounts.length || !payload.data) {
          return { error: '备份文件格式不正确或为空' };
        }
        mode = (mode === 'merge') ? 'merge' : 'replace';
        var incoming = [];
        payload.accounts.forEach(function (a) {
          if (!a || !a.id) return;
          var pk = PLATFORMS[a.platform] ? a.platform : 'xhs';
          incoming.push({
            id: String(a.id).slice(0, 80), platform: pk,
            name: String(a.name || '导入账户').slice(0, 40),
            handle: String(a.handle || '').slice(0, 60),
            link: String(a.link || '').slice(0, 500),
            created: a.created || now()
          });
        });
        if (!incoming.length) return { error: '备份中没有有效账户' };

        var finalAccounts, accountsAdded = 0, accountsUpdated = 0, recordsRestored = 0;
        if (mode === 'merge') {
          var reg = loadAccounts();
          finalAccounts = reg.accounts.slice();
          var byId = {};
          finalAccounts.forEach(function (a, i) { byId[a.id] = i; });
          incoming.forEach(function (a) {
            if (byId.hasOwnProperty(a.id)) {
              finalAccounts[byId[a.id]] = a; accountsUpdated++;
            } else {
              byId[a.id] = finalAccounts.length; finalAccounts.push(a); accountsAdded++;
            }
          });
        } else {
          finalAccounts = incoming; accountsAdded = incoming.length;
        }

        // 写入账户清单
        var wantActive = payload.activeId;
        var activeValid = finalAccounts.some(function (a) { return a.id === wantActive; });
        var newActive = activeValid ? wantActive : finalAccounts[0].id;
        saveAccounts({ accounts: finalAccounts, activeId: newActive });
        rawSet(ACTIVE_KEY, newActive);

        // 恢复各账户数据分区（仅覆盖备份中包含的账户，其余保留）
        incoming.forEach(function (a) {
          var entry = payload.data[a.id];
          var recs = (entry && Array.isArray(entry.records)) ? entry.records : [];
          writeJSON(WS_PREFIX + a.id, { records: recs });
          recordsRestored += recs.length;
        });

        emitAuth();
        return { ok: true, mode: mode, accounts: finalAccounts.length,
          added: accountsAdded, updated: accountsUpdated, records: recordsRestored, activeId: newActive };
      } catch (e) {
        return { error: '恢复失败：' + String(e && e.message || e) };
      }
    }
  };
  window.AccountStore = AccountStore;

  /* ---------- me：返回当前账户作为登录用户 ---------- */
  function currentUser() {
    var acc = decorate(getActive());
    return {
      name: acc.name, handle: acc.handle, platform: acc.platform,
      platformName: acc.platformName, is_admin: true,
      remaining: 999999, expired: false, expire_at: 0
    };
  }

  /* ---------- analysis 结果占位（结构完整，避免前端取值报错） ---------- */
  function analysisResult(mode) {
    var kind = (mode === 'lowfan') ? 'lowfan' : (mode === 'article' ? 'article' : (mode === 'extract' ? 'extract' : 'review'));
    return {
      kind: kind, title: '本地演示数据', source: '本地演示',
      content: '本地演示模式：未连接后端分析服务，因此没有真实分析结果。',
      summary: '本地演示模式：未连接后端分析服务。',
      reference_text: '', characters: 0, items: [], unknown: [], plans: [],
      skipped: 0, searched: 0, criteria: { max_followers: 10000, min_likes: 1000 }
    };
  }
  var jobSeq = 0, jobModes = {};

  /* ---------- 统一路由 ---------- */
  function route(path, params, method, body) {
    if (path === 'me') return currentUser();
    if (path === 'login' || path === 'register') return { ok: true };
    if (path === 'logout') {
      setTimeout(function () { document.dispatchEvent(new Event('redbook-auth')); }, 0);
      return { ok: true };
    }

    // 账户矩阵接口（前端切换器可直接走 fetch，也可直接调 AccountStore）
    if (path === 'accounts' && method === 'GET') return { accounts: AccountStore.list(), activeId: getActiveId() };
    if (path === 'accounts/switch') return { ok: AccountStore.switchTo(body && body.id), account: AccountStore.active() };
    if (path === 'accounts/add') return { ok: true, account: AccountStore.add(body) };
    if (path === 'accounts/link') return { ok: AccountStore.setLink(body && body.id, body && body.link) };
    if (path === 'accounts/export') return AccountStore.exportAll();
    if (path === 'accounts/import') return AccountStore.importAll(body && body.payload, body && body.mode);

    // 工作台数据（按当前账户分区）
    if (path === 'workspace' && method === 'GET') return { records: loadRecords().records, account: AccountStore.active() };
    if (path === 'workspace/write') return doWrite(body);

    if (path === 'search') {
      return { keyword: (body && body.keyword) || '', items: [], searched: 0,
        refresh_failed: false, notice: '本地演示模式：未连接数据接口，没有真实搜索结果。', at: now() };
    }
    if (path === 'history') return { history: [], total: 0 };
    if (path === 'discovery/weekly') return { searches: 0, notes: 0, items: [], keywords: [], at: now() };

    if (path === 'account/resolve') return { id: '000000000000000000000000' };
    if (path === 'analysis/resolve') {
      return { id: 'local', title: '本地演示笔记', url: 'https://www.xiaohongshu.com/explore/local', author: '演示', likes: 0, saves: 0, comments: 0 };
    }
    if (path === 'admin/interfaces') return { providers: [] };
    if (path === 'admin/interfaces/save') return { message: '本地演示：配置已保存' };

    var jobSubmit = ['analysis/lowfan', 'analysis/article', 'analysis/review', 'analysis/unknown',
      'analysis/compare', 'analysis/extract', 'writing/remix'];
    if (jobSubmit.indexOf(path) >= 0) {
      var jid = 'job_local_' + (++jobSeq);
      jobModes[jid] = path.split('/')[1] || 'review';
      return { id: jid };
    }
    if (path === 'analysis/job' || path === 'writing/job') {
      var qid = String((params && params.get && params.get('id')) || '');
      return { status: 'success', result: analysisResult(jobModes[qid] || 'review') };
    }
    if (path === 'analysis/article-advice') return analysisResult('article');
    if (path === 'analysis/advice') return analysisResult('advice');
    if (path === 'analysis/overview') return { entries: [] };
    if (path === 'analysis/history') return { history: [] };
    if (path === 'writing/templates') return { templates: [] };
    if (path === 'writing/history') return { history: [] };
    if (path === 'writing/generate') return { draft_title: '本地演示标题', draft_content: '本地演示模式：未接入 AI 服务，未生成正文。' };
    return { ok: true };
  }

  /* ---------- 构造 Response（FIX(P2): 支持非 200，让业务层 if(!r.ok) 能感知真实错误） ---------- */
  function makeResponse(data, status) {
    var text = JSON.stringify(data == null ? {} : data);
    var st = status || 200;
    var isOk = st >= 200 && st < 300;
    try { return new Response(text, { status: st, headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
    catch (e) { return { ok: isOk, status: st, json: function () { return Promise.resolve(data); }, text: function () { return Promise.resolve(text); } }; }
  }

  /* ---------- 覆盖 fetch（FIX(P2): 具名补丁 + 撤销/重装入口 + 异常不再吞成 200） ---------- */
  var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  var fetchPatched = false;
  function patchedFetch(input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    var match = String(url).match(/\/redbook\/api\/([^?#]*)/);
    if (!match) {
      if (nativeFetch) return nativeFetch(input, init);
      return Promise.reject(new Error('fetch unavailable'));
    }
    var rest = String(url).slice(match.index + '/redbook/api/'.length);
    var qPos = rest.indexOf('?');
    var path = (qPos >= 0 ? rest.slice(0, qPos) : rest).replace(/\/+$/, '');
    var params = new URLSearchParams(qPos >= 0 ? rest.slice(qPos + 1) : '');
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var body = null;
    if (init && init.body) { try { body = JSON.parse(init.body); } catch (e) { body = null; } }
    var data, status = 200;
    try { data = route(path, params, method, body); }
    catch (e) {
      // FIX(P2): 真实异常返回 5xx，不再伪装成 200；同时落控制台日志便于排查
      status = 500;
      data = { ok: false, error: String(e && e.message || e), path: path };
      try { if (window.console && console.error) console.error('[local-auth] 路由异常 ' + path + ':', e); } catch (_) {}
    }
    return Promise.resolve(makeResponse(data, status));
  }
  function installFetch() { window.fetch = patchedFetch; fetchPatched = true; return true; }
  // FIX(P2): 撤销补丁，把原生 fetch 还给 window，便于接真后端；无原生时降级为不再拦截的直接报错
  function restoreFetch() {
    window.fetch = nativeFetch || function () { return Promise.reject(new Error('fetch unavailable')); };
    fetchPatched = false;
    return true;
  }
  installFetch();

  /* ---------- 旧工具保留兼容 ---------- */
  window.__localWorkbench = {
    reset: function () { return AccountStore.reset(); },
    data: function () { return loadRecords(); },
    user: currentUser(),
    accountStore: AccountStore,
    exportAll: function () { return AccountStore.exportAll(); },
    importAll: function (payload, mode) { return AccountStore.importAll(payload, mode); },
    // FIX(P2): fetch 补丁可撤销/重装/查询状态——接真后端时控制台执行 restoreFetch() 即可干净还原
    restoreFetch: restoreFetch,
    reinstallFetch: installFetch,
    isFetchPatched: function () { return fetchPatched; },
    storageStatus: function () { return { available: !!store, degraded: degraded, reason: degradeReason }; }
  };

  /* ---------- DOM 文案清理 ---------- */
  var RULES = [
    [/注册即享7天试用，每日最多10次搜索与公开分析。/g, '管理员模式：搜索与公开分析不限次数。'],
    [/注册即享7天试用，每日最多10次搜索。/g, '管理员模式：搜索不限次数。'],
    [/需使用工作台试用账号，每日与搜索共享10次额度；/g, '管理员模式，不限次数；'],
    [/管理员：搜索与公开分析不限次数。第三方数据接口仍按实际使用计费。/g, '管理员模式：不限次数。'],
    [/资料按账号保存到服务器。数据看板统计工作台记录，公开分析注明样本范围。/g, '资料保存在本地浏览器对应账户分区，切换账户自动换库。'],
    [/登录后使用自己的工作台/g, '本地工作台'],
    [/登录工作台即可保存自己的选题、草稿与资料，无需绑定小红书。/g, '资料保存在本地账户分区，无需登录，无需绑定小红书。'],
    [/退出登录/g, '本地模式'],
    [/登录 \/ 注册/g, '本地模式'],
    [/登录 \/ 激活试用/g, '本地模式'],
    [/首次生成消耗1次AI写作额度，管理员不限次数；/g, '管理员模式，不限次数；'],
    [/参考选题，生成原创方案 · 消耗1次AI写作额度/g, '参考选题，生成原创方案']
  ];
  var seen = (typeof WeakSet !== 'undefined') ? new WeakSet() : null;
  function cleanText(node) {
    if (!node || node.nodeType !== 3) return;
    if (seen) { if (seen.has(node)) return; seen.add(node); }
    var s = node.nodeValue;
    if (typeof s !== 'string') return;
    var out = s;
    for (var i = 0; i < RULES.length; i++) out = out.replace(RULES[i][0], RULES[i][1]);
    if (out !== s) node.nodeValue = out;
  }
  function cleanRoot(root) {
    if (!root || !root.querySelectorAll) return;
    var nodes = [];
    try {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      var n; while ((n = walker.nextNode())) nodes.push(n);
    } catch (e) { return; }
    nodes.forEach(cleanText);
  }
  function startCleanup() {
    cleanRoot(document.body);
    try {
      var ob = new MutationObserver(function (records) {
        ob.disconnect();
        records.forEach(function (r) {
          if (r.addedNodes) r.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) cleanRoot(node);
            else if (node.nodeType === 3) cleanText(node);
          });
        });
        ob.observe(document.body, { childList: true, subtree: true });
      });
      ob.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startCleanup);
  else startCleanup();
})();
