/* verify.js — 回归测试（P0 + P1 修复点）
 * 运行：node verify.js
 * 用最小 DOM/fetch stub 在 Node 中加载真实 local-auth.js，验证数据层行为。
 */
'use strict';
const fs = require('fs');
const vm = require('vm');

let LS = {};
const localStorage = {
  getItem: k => (k in LS ? LS[k] : null),
  setItem: (k, v) => { LS[k] = String(v); },
  removeItem: k => { delete LS[k]; }
};
let events = [];
const listeners = {};
const document = {
  readyState: 'complete',
  body: { nodeType: 1, querySelectorAll: () => [], appendChild() {} },
  head: { appendChild() {} },
  documentElement: { appendChild() {} },
  addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
  dispatchEvent: e => { events.push(e.type); (listeners[e.type] || []).forEach(f => f(e)); return true; },
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, innerHTML: '' }),
  createTreeWalker: () => ({ nextNode: () => null })
};
class Event { constructor(t) { this.type = t; } }
class Response {
  constructor(body) { this._b = body; this.ok = true; this.status = 200; }
  json() { return Promise.resolve(JSON.parse(this._b)); }
  text() { return Promise.resolve(this._b); }
}
class URLSearchParams {
  constructor(s) { this.p = {}; if (s) s.split('&').forEach(kv => { const [k, v] = kv.split('='); this.p[decodeURIComponent(k)] = decodeURIComponent(v || ''); }); }
  get(k) { return this.p[k] !== undefined ? this.p[k] : null; }
}
function MutationObserver() { return { observe() {}, disconnect() {} }; }
const sandbox = {
  console, JSON, Date, Math, String, Array, Object, WeakSet, setTimeout, URL,
  Event, Response, URLSearchParams: URLSearchParams, MutationObserver,
  NodeFilter: { SHOW_TEXT: 4 }, document
};
sandbox.window = sandbox;
sandbox.localStorage = localStorage;
sandbox.window.localStorage = localStorage;
sandbox.fetch = () => Promise.reject(new Error('native fetch disabled in test'));
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(__dirname + '/local-auth.js', 'utf8'), sandbox);

const S = sandbox.AccountStore;
let pass = 0, fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name); }
}
function api(path, method, body) {
  const init = { method: method || 'GET' };
  if (body) init.body = JSON.stringify(body);
  return sandbox.fetch('/redbook/api/' + path, init).then(r => r.json());
}

(async () => {
  console.log('\n===[A] P0：删除当前账户触发 redbook-auth 且切换正确===');
  const a1 = S.active();
  const a2 = S.add({ platform: 'douyin', name: '抖音号' });
  ok('初始默认账户存在', !!a1 && a1.name === '本地用户');
  ok('新增第二账户成功', S.list().length === 2);

  // 给默认账户写一条数据
  await api('workspace/write', 'POST', { kind: 'posts', id: 'p_old', data: { title: '账户A的资料' } });
  ok('默认账户写入1条', S.list().filter(x => x.id === a1.id)[0].count === 1);

  // 切到抖音账户并写数据
  S.switchTo(a2.id);
  await api('workspace/write', 'POST', { kind: 'posts', id: 'p_new', data: { title: '账户B的资料' } });
  ok('抖音账户写入1条', S.list().filter(x => x.id === a2.id)[0].count === 1);
  ok('切到抖音后 workspace 只含B', (await api('workspace', 'GET')).records.length === 1 &&
     (await api('workspace', 'GET')).records[0].data.title === '账户B的资料');

  // 关键：删除"当前"账户（抖音），验证事件派发 + activeId 回退
  events = [];
  const removed = S.remove(a2.id);
  ok('删除当前账户返回 true', removed === true);
  ok('删除后派发了 redbook-auth', events.indexOf('redbook-auth') >= 0);
  ok('activeId 回退到剩余账户', S.activeId() === a1.id);
  const afterWs = await api('workspace', 'GET');
  ok('删除后 workspace 切回账户A资料', afterWs.records.length === 1 && afterWs.records[0].data.title === '账户A的资料');
  ok('被删账户数据已清除', S.list().filter(x => x.id === a2.id).length === 0);

  console.log('\n===[B] P1：全账户备份 exportAll / 恢复 importAll===');
  // 重建多账户场景
  const b1 = S.active(); // 本地用户
  const b2 = S.add({ platform: 'xhs', name: '小红书副号' });
  S.switchTo(b2.id);
  await api('workspace/write', 'POST', { kind: 'tasks', id: 't1', data: { title: '副号待办' } });
  S.switchTo(b1.id);

  const snap = await api('accounts/export', 'GET');
  ok('导出含 format/version', snap.format === 'redbook-multi-account-backup' && snap.version === 2);
  ok('导出账户数=2', snap.accounts.length === 2);
  ok('导出含每账户数据分区', !!snap.data[b1.id] && !!snap.data[b2.id]);
  ok('导出数据非空', snap.accounts.reduce((n, a) => n + snap.data[a.id].records.length, 0) >= 2);

  // 破坏现状：删除副号 + 清空主号数据
  S.remove(b2.id);
  S.reset(b1.id);
  ok('破坏后账户数=1', S.list().length === 1);
  ok('破坏后主号数据=0', S.list()[0].count === 0);

  // replace 恢复
  events = [];
  const res = await api('accounts/import', 'POST', { payload: snap, mode: 'replace' });
  ok('replace 恢复返回 ok', res.ok === true);
  ok('replace 后账户数=2', S.list().length === 2);
  ok('replace 后主号数据恢复', S.list().filter(x => x.id === b1.id)[0].count >= 1);
  ok('恢复派发了 redbook-auth', events.indexOf('redbook-auth') >= 0);
  ok('恢复保留原 activeId', S.activeId() === snap.activeId);

  // merge 恢复（不重复账户）
  const before = S.list().length;
  const res2 = await api('accounts/import', 'POST', { payload: snap, mode: 'merge' });
  ok('merge 返回 ok', res2.ok === true);
  ok('merge 不重复账户', S.list().length === before);

  // 非法备份
  const bad = await api('accounts/import', 'POST', { payload: { format: 'x' }, mode: 'replace' });
  ok('非法备份被拒绝', !!bad.error);

  console.log('\n===[C] P1：setHandle / rename 派发事件===');
  events = [];
  S.rename(S.activeId(), '改名测试');
  ok('rename 当前账户派发事件', events.indexOf('redbook-auth') >= 0);
  events = [];
  S.setHandle(S.activeId(), '@testhandle');
  ok('setHandle 当前账户派发事件', events.indexOf('redbook-auth') >= 0);
  ok('setHandle 值已保存', S.active().handle === '@testhandle');

  console.log('\n===[D] 冒烟：me / workspace / 各接口结构===');
  const me = await api('me', 'GET');
  ok('me 返回已登录管理员', me.is_admin === true && me.remaining === 999999 && me.expired === false);
  const paths = ['search', 'history', 'discovery/weekly', 'analysis/overview', 'analysis/history',
    'writing/templates', 'writing/history', 'admin/interfaces', 'account/resolve'];
  let allOk = true;
  for (const p of paths) {
    try { const d = await api(p, 'GET'); if (d === undefined || d === null) allOk = false; }
    catch (e) { allOk = false; }
  }
  ok('9 个只读接口均返回结构', allOk);

  console.log('\n========================================');
  console.log('回归测试：PASS %d / FAIL %d', pass, fail);
  console.log('========================================');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('测试异常:', e); process.exit(2); });
