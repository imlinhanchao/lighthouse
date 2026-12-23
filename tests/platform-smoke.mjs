#!/usr/bin/env node
/**
 * 海港灯火 · fishpi-play 平台接入冒烟测试（零第三方依赖）
 *
 * 依赖：Node.js >= 22（内置 WebSocket / fetch / http / crypto）以及本机 Chrome / Chromium。
 * 用法：
 *   node tests/platform-smoke.mjs
 *   CHROME_BIN=/path/to/chrome node tests/platform-smoke.mjs
 *
 * 本地启动一个只读静态服务器（游戏位于根路径 `/`），在页面加载前注入模拟的
 * `fetch` 与模拟的平台状态，验证：
 *   - 未登录游客：可玩、本地最佳分、排行榜登录提示、结算提示、返回焦点
 *   - 已有 token 登录：云端存档取 max 合并、不回写更低分、退出保留本地最佳
 *   - 刚登录（auth=1）：本地更高分回写云存档并补交排行榜、签名正确、URL 标记被清理
 *   - 结算提交：metadata { rescued, combo }、更新的高分上榜、低分显示云端最佳、0 分不提交
 *   - 排行榜：top20 渲染、我的名次、本人高亮、刷新、网络错误重试、401 失效退出
 *   - 登录回调：initAuth 换 token 后跳回、自动打开排行榜、签名与请求参数正确
 *   - 登录按钮：login-url 的 gameKey / redirect（标题 / 排行榜入口）
 *   - 登录失败提示
 *   - 登录后建立实时 WebSocket 连接（connectRealtime），退出登录 / 401 失效后关闭
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME_HTML = resolve(HERE, '..', 'index.html');
const SECRET = '62c834a4d4939e4e29e3edcea2eb1206ad5522740bca23ae2f5a8f08ac04949b';
const PORT = Number(process.env.PORT || 9400 + Math.floor(Math.random() * 300));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const candidates = [
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  return candidates.find((p) => existsSync(p)) || 'google-chrome';
}

const results = [];
let failed = 0;
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

function submitSignatureOk(body) {
  if (!body || typeof body !== 'object') return false;
  if (!/^[0-9a-f]{64}$/.test(String(body.signature || ''))) return false;
  const metadata = body.metadata === undefined ? null : body.metadata;
  const canonical = JSON.stringify(['lighthouse', body.board, body.score, metadata, body.timestamp, body.nonce]);
  const expected = createHmac('sha256', SECRET).update(canonical).digest('hex');
  return body.signature === expected;
}

// Mock platform injected before page scripts. It keeps a tiny server state in
// localStorage so scenarios can survive reloads / callback redirects.
const MOCK_SCRIPT = String.raw`(() => {
  const DEFAULT_USER = { id: 'u1', username: 'keeper', nickname: '守灯人阿灯', avatar: '', isAdmin: false };
  const SERVER_KEY = 'harborlight.test.server';
  const CONFIG_KEY = 'harborlight.test.config';
  const CALLS_KEY = 'harborlight.test.calls';
  window.__mockCalls = [];
  const readJson = (key, fallback) => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; }
  };
  const writeJson = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  class MockWebSocket {
    constructor(url) {
      this.url = String(url);
      this.readyState = 0;
      this.binaryType = 'blob';
      this.onopen = null; this.onclose = null; this.onmessage = null; this.onerror = null;
      this._listeners = { open: [], close: [], message: [], error: [] };
      this._record = { url: this.url, closed: false };
      window.__mockRealtime = window.__mockRealtime || [];
      window.__mockRealtime.push(this._record);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this._emit('open', { type: 'open', target: this });
      }, 0);
    }
    addEventListener(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); }
    removeEventListener(type, fn) { this._listeners[type] = (this._listeners[type] || []).filter((f) => f !== fn); }
    _emit(type, event) {
      const handler = this['on' + type];
      if (typeof handler === 'function') handler(event);
      for (const fn of this._listeners[type] || []) {
        if (typeof fn === 'function') fn(event);
        else if (fn && typeof fn.handleEvent === 'function') fn.handleEvent(event);
      }
    }
    send(data) {
      window.__mockRealtimeSent = window.__mockRealtimeSent || [];
      window.__mockRealtimeSent.push({ url: this.url, data });
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this._record.closed = true;
      this._emit('close', { type: 'close', code: 1000, reason: '', target: this, wasClean: true });
    }
  }
  Object.assign(MockWebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket = MockWebSocket;
  const readServer = () => {
    const s = readJson(SERVER_KEY, null);
    return s && typeof s === 'object' ? { archive: s.archive ?? null, entries: Array.isArray(s.entries) ? s.entries : [] } : { archive: null, entries: [] };
  };
  const json = (data, status = 200) => new Response(JSON.stringify({ code: status >= 400 ? -1 : 0, data, msg: status >= 400 ? 'error' : 'ok' }), {
    status, headers: { 'Content-Type': 'application/json' },
  });
  const fail = (msg, status = 400) => new Response(JSON.stringify({ code: -1, msg, message: msg }), {
    status, headers: { 'Content-Type': 'application/json' },
  });
  window.fetch = async (input, init = {}) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    const method = String(init.method || (input && input.method) || 'GET').toUpperCase();
    const url = new URL(urlStr, location.href);
    let body = null;
    if (typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch (_) { body = init.body; } }
    const headers = {};
    try { new Headers(init.headers || {}).forEach((v, k) => { headers[k] = v; }); } catch (_) {}
    const call = { pathname: url.pathname, search: url.search, url: url.pathname + url.search, method, body, headers };
    window.__mockCalls.push(call);
    const allCalls = readJson(CALLS_KEY, []);
    allCalls.push(call);
    writeJson(CALLS_KEY, allCalls);
    const cfg = readJson(CONFIG_KEY, {});
    const user = cfg.user || DEFAULT_USER;
    const server = readServer();

    if (url.pathname === '/api/auth/login-url') {
      if (cfg.failLoginUrl) return fail('login url failed', 500);
      return json({ url: cfg.loginUrl || (location.origin + '/fake-login') });
    }
    if (url.pathname === '/api/auth/verify') {
      if (cfg.failVerify) return fail('Invalid auth code', 400);
      const token = cfg.verifyToken || 'cb-token';
      try { localStorage.setItem('token_lighthouse', token); } catch (_) {}
      return json({ token, user });
    }
    if (url.pathname === '/api/user/profile') {
      if (cfg.profileError) return fail(cfg.profileError, cfg.profileStatus || 500);
      if (!localStorage.getItem('token_lighthouse')) return fail('Invalid Token', 401);
      return json(user);
    }
    if (url.pathname === '/api/storage/archive') {
      if (method === 'GET') {
        if (cfg.archiveError) return fail('archive error', 500);
        return json(server.archive);
      }
      if (method === 'POST') {
        server.archive = { content: body && body.content, updatedAt: new Date().toISOString() };
        writeJson(SERVER_KEY, server);
        return json('OK');
      }
    }
    if (url.pathname === '/api/leaderboard/submit') {
      if (cfg.submitError) return fail(cfg.submitError, cfg.submitStatus || 500);
      const board = body.board || 'default';
      let entry = server.entries.find((e) => String(e.userId) === String(user.id) && (e.board || 'default') === board);
      let updated = false;
      if (!entry) {
        entry = { board, userId: user.id, nickname: user.nickname, avatar: user.avatar || '', score: body.score, metadata: body.metadata ?? null, achievedAt: new Date().toISOString() };
        server.entries.push(entry);
        updated = true;
      } else if (Number(body.score) > Number(entry.score)) {
        entry.score = body.score;
        entry.metadata = body.metadata ?? null;
        entry.achievedAt = new Date().toISOString();
        updated = true;
      }
      writeJson(SERVER_KEY, server);
      return json({ score: Number(entry.score), metadata: entry.metadata ?? null, achievedAt: entry.achievedAt, updated });
    }
    if (url.pathname === '/api/leaderboard') {
      if (cfg.leaderboardError) return fail(cfg.leaderboardError, cfg.leaderboardStatus || 500);
      const board = url.searchParams.get('board') || 'default';
      const allEntries = server.entries.filter((e) => (e.board || 'default') === board).map((e) => ({ ...e }));
      allEntries.sort((a, b) => Number(b.score) - Number(a.score) || String(a.achievedAt).localeCompare(String(b.achievedAt)));
      const items = allEntries.map((e, i) => ({
        rank: i + 1, userId: e.userId, nickname: e.nickname || '', avatar: e.avatar || '',
        score: Number(e.score), metadata: e.metadata ?? null, achievedAt: e.achievedAt,
      }));
      const page = Number(url.searchParams.get('page') || 1);
      const pageSize = Number(url.searchParams.get('pageSize') || 20);
      const myIndex = items.findIndex((it) => String(it.userId) === String(user.id));
      return json({
        board,
        total: items.length, page, pageSize,
        items: items.slice((page - 1) * pageSize, page * pageSize),
        myRank: myIndex >= 0 ? myIndex + 1 : null,
      });
    }
    throw new Error('Unexpected fetch in test: ' + method + ' ' + urlStr);
  };
})();`;

async function connect(debugPort) {
  let tabs = [];
  for (let i = 0; i < 100; i++) {
    try {
      tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      if (tabs.some((t) => t.type === 'page')) break;
    } catch (_) { /* not up yet */ }
    await sleep(100);
  }
  const tab = tabs.find((t) => t.type === 'page');
  if (!tab) throw new Error('未能连接到 Chrome 调试端口 ' + debugPort);
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  const logs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id); pending.delete(m.id);
      m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
      return;
    }
    if (m.method && listeners.has(m.method)) { const fns = listeners.get(m.method); (Array.isArray(fns) ? fns : [fns]).forEach((fn) => fn(m.params)); }
  });
  listeners.set('Runtime.exceptionThrown', (p) => logs.push({ type: 'EXCEPTION', text: p.exceptionDetails.exception?.description || p.exceptionDetails.text }));
  listeners.set('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') logs.push({ type: 'console.error', text: p.args.map((a) => a.value ?? a.description ?? '').join(' ') }); });
  listeners.set('Log.entryAdded', (p) => { if (p.entry.level === 'error') logs.push({ type: 'log.error', text: p.entry.text }); });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, evaluate, logs, close: () => { try { ws.close(); } catch (_) {} } };
}

const gameHtml = readFileSync(GAME_HTML);
const server = createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (pathname === '/fake-login') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>fake fishpi login</title><body>fake-login</body>');
    return;
  }
  if (pathname === '/' || pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(gameHtml);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${PORT}`;

const profile = mkdtempSync(join(tmpdir(), 'harbor-platform-'));
const chrome = spawn(findChrome(), [
  '--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1',
  `--remote-debugging-port=${PORT + 400}`, '--window-size=1280,800', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
let cdp = null;
let exitCode = 1;

try {
  cdp = await connect(PORT + 400);
  const { send, evaluate } = cdp;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: MOCK_SCRIPT });

  const waitFor = async (expr, timeout = 6000, label = expr) => {
    const started = Date.now();
    let lastErr = null;
    while (Date.now() - started < timeout) {
      try { const v = await evaluate(expr); if (v) return v; } catch (err) { lastErr = err; }
      await sleep(50);
    }
    throw new Error('waitFor timeout: ' + label + (lastErr ? ' (' + lastErr.message + ')' : ''));
  };
  const goto = async (path, waitExpr = `document.readyState === 'complete' && !!window.__harborlight`) => {
    await send('Page.navigate', { url: BASE + path });
    await waitFor(`location.pathname !== 'about:blank' && ${waitExpr}`, 6000, 'navigate ' + path);
  };
  const reset = async (seed = {}) => {
    const normalized = JSON.parse(JSON.stringify(seed));
    if (normalized.server && Array.isArray(normalized.server.entries)) {
      normalized.server.entries = normalized.server.entries.map((e) => ({ board: 'pc', ...e }));
    }
    await evaluate(`(() => {
      localStorage.clear(); sessionStorage.clear();
      const seed = ${JSON.stringify(normalized)};
      if (seed.server) localStorage.setItem('harborlight.test.server', JSON.stringify(seed.server));
      if (seed.config) localStorage.setItem('harborlight.test.config', JSON.stringify(seed.config));
      if (seed.token) localStorage.setItem('token_lighthouse', seed.token);
      if (seed.best != null) localStorage.setItem('harborlight.best.v1', String(seed.best));
      localStorage.setItem('harborlight.lang.v1', 'zh');
    })()`);
  };
  const calls = () => evaluate(`JSON.parse(localStorage.getItem('harborlight.test.calls') || '[]')`);
  const platformState = () => evaluate('window.__harborlight.platform');
  const gameState = () => evaluate('window.__harborlight.state');
  const DOM = (expr) => evaluate(`(() => { ${expr} })()`);

  // Open the game origin once so localStorage is available to the test harness.
  await goto('/?lang=zh');

  // ------------------------------------------------------------------
  // Scenario 1: guest can play, sees login prompts, no platform requests
  // ------------------------------------------------------------------
  await reset({});
  await goto('/?lang=zh');
  await waitFor('window.__harborlight.platform && window.__harborlight.platform.busy === false && !window.__harborlight.platform.authChecking', 3000, 'guest platform idle');
  let p = await platformState();
  let g = await gameState();
  let ui = await DOM(`
    return {
      loginHidden: document.querySelector('#loginBtn').hidden,
      chipHidden: document.querySelector('#accountChip').hidden,
      loginText: document.querySelector('#loginBtnText').textContent,
      boardBtnText: document.querySelector('#boardBtnTitle').textContent,
      titleBest: document.querySelector('#titleBest').textContent,
    };`);
  check('游客进入标题界面且无网络请求', g.mode === 'title' && !p.loggedIn && (await calls()).length === 0, `mode=${g.mode} calls=${(await calls()).length}`);
  check('标题显示登录按钮与排行榜入口', !ui.loginHidden && ui.chipHidden && ui.loginText === '登录' && ui.boardBtnText === '排行榜', JSON.stringify(ui));

  await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
  await sleep(120);
  p = await platformState();
  ui = await DOM(`
    return {
      boardOpenPanel: !document.querySelector('#panelBoard').hidden,
      titleHidden: document.querySelector('#panelTitle').hidden,
      guestVisible: !document.querySelector('#boardGuest').hidden,
      mainHidden: document.querySelector('#boardMain').hidden,
      guestText: document.querySelector('#boardGuest p').textContent,
      stateHidden: document.querySelector('#boardState').hidden,
      refreshHidden: document.querySelector('#boardRefreshBtn').hidden,
      active: document.activeElement && document.activeElement.id,
    };`);
  check('未登录打开排行榜显示登录提示', p.boardOpen && ui.boardOpenPanel && ui.titleHidden && ui.guestVisible && ui.mainHidden && ui.guestText === '登录后查看排行榜。' && ui.stateHidden && ui.refreshHidden, JSON.stringify(ui));
  check('未登录打开排行榜不发起请求且聚焦登录按钮', (await calls()).length === 0 && ui.active === 'boardLoginBtn', `active=${ui.active}`);

  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(120);
  p = await platformState();
  ui = await DOM(`return { titleHidden: document.querySelector('#panelTitle').hidden, boardHidden: document.querySelector('#panelBoard').hidden, active: document.activeElement && document.activeElement.id };`);
  check('Esc 关闭排行榜并返回标题焦点', !p.boardOpen && !ui.titleHidden && ui.boardHidden && ui.active === 'boardBtnTitle', JSON.stringify(ui));

  await evaluate(`window.__harborlight.debugGameOver(123, 2, 2)`);
  await sleep(100);
  g = await gameState();
  p = await platformState();
  ui = await DOM(`
    return {
      cloudHidden: document.querySelector('#cloudStatus').hidden,
      cloudText: document.querySelector('#cloudStatus').textContent,
      badgeHidden: document.querySelector('#newBestBadge').hidden,
      storedBest: localStorage.getItem('harborlight.best.v1'),
      boardBtnOver: document.querySelector('#boardBtnOver').textContent,
    };`);
  check('游客结算本地保存最佳分并提示登录', g.mode === 'gameover' && g.best === 123 && ui.storedBest === '123' && !ui.badgeHidden && p.cloudStatus === 'guestCloudHint' && !ui.cloudHidden && ui.cloudText.includes('登录'), JSON.stringify({ best: g.best, status: p.cloudStatus, cloud: ui.cloudText }));
  check('结算面板有排行榜入口', ui.boardBtnOver === '排行榜');
  await DOM(`document.querySelector('#boardBtnOver').click(); return true;`);
  await sleep(100);
  p = await platformState();
  check('结算面板可为游客打开排行榜', p.boardOpen && (await DOM(`return !document.querySelector('#boardGuest').hidden;`)));
  await DOM(`document.querySelector('#boardBackBtn').click(); return true;`);
  await sleep(120);
  p = await platformState();
  ui = await DOM(`return { active: document.activeElement && document.activeElement.id, overHidden: document.querySelector('#panelOver').hidden };`);
  check('返回结算面板并恢复焦点', !p.boardOpen && ui.overHidden === false && ui.active === 'boardBtnOver', JSON.stringify(ui));

  // ------------------------------------------------------------------
  // Scenario 2: token restore, cloud archive higher, leaderboard, logout
  // ------------------------------------------------------------------
  await reset({
    token: 'token-u1',
    best: 300,
    server: {
      archive: { content: '{"v":1,"best":500}', updatedAt: '2026-12-21T10:00:00.000Z' },
      entries: [
        { userId: 'u2', nickname: '船长乙', avatar: '', score: 900, metadata: { rescued: 9, combo: 5 }, achievedAt: '2026-12-20T10:00:00.000Z' },
        { userId: 'u1', nickname: '守灯人阿灯', avatar: '', score: 500, metadata: { rescued: 12, combo: 4 }, achievedAt: '2026-12-21T10:00:00.000Z' },
        { userId: 'u3', nickname: '灯塔守望者', avatar: '', score: 200, metadata: null, achievedAt: '2026-12-22T10:00:00.000Z' },
        { board: 'mobile', userId: 'u4', nickname: '手机船长', avatar: '', score: 1500, metadata: { rescued: 20, combo: 8 }, achievedAt: '2026-12-20T11:00:00.000Z' },
        { board: 'mobile', userId: 'u5', nickname: '拇指领航员', avatar: '', score: 800, metadata: null, achievedAt: '2026-12-21T11:00:00.000Z' },
      ],
    },
  });
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.loggedIn === true && window.__harborlight.state.best === 500`, 5000, 'restore session + merge cloud best');
  await sleep(120);
  p = await platformState();
  g = await gameState();
  let c = await calls();
  ui = await DOM(`
    return {
      loginHidden: document.querySelector('#loginBtn').hidden,
      chipHidden: document.querySelector('#accountChip').hidden,
      accountName: document.querySelector('#accountName').textContent,
      titleBest: document.querySelector('#titleBest').textContent,
      storedBest: localStorage.getItem('harborlight.best.v1'),
    };`);
  check('已有 token 自动登录并合并更高云端最佳分', p.loggedIn && p.user.nickname === '守灯人阿灯' && g.best === 500 && ui.storedBest === '500' && ui.titleBest === '500', JSON.stringify({ best: g.best, user: p.user && p.user.nickname }));
  check('已登录标题显示头像昵称与退出', ui.loginHidden && !ui.chipHidden && ui.accountName === '守灯人阿灯', JSON.stringify(ui));
  check('云端更高时只读存档不回写、不补交分数', c.some((x) => x.pathname === '/api/storage/archive' && x.method === 'GET') && !c.some((x) => x.pathname === '/api/storage/archive' && x.method === 'POST') && !c.some((x) => x.pathname === '/api/leaderboard/submit'), c.map((x) => x.method + ' ' + x.pathname).join(', '));
  const profileCall = c.find((x) => x.pathname === '/api/user/profile');
  check('请求携带 Bearer token', profileCall && profileCall.headers.authorization === 'Bearer token-u1', profileCall && profileCall.headers.authorization);
  const rt = await evaluate('window.__mockRealtime || []');
  check('已登录时建立实时连接以同步在线状态', rt.length === 1 && rt[0].url === 'wss://play.adventext.fun?token=token-u1' && rt[0].closed === false, JSON.stringify(rt));

  await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
  await waitFor(`window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 3`, 5000, 'leaderboard loaded');
  p = await platformState();
  c = await calls();
  ui = await DOM(`
    const rows = Array.from(document.querySelectorAll('#boardList .board-row'));
    return {
      rows: rows.length,
      first: rows[0] ? rows[0].querySelector('.board-name').textContent : '',
      firstScore: rows[0] ? rows[0].querySelector('.board-score').textContent : '',
      meRows: rows.filter((r) => r.classList.contains('is-me')).length,
      meMeta: rows[1] ? (rows[1].querySelector('.board-meta') || {}).textContent : '',
      meName: rows[1] ? rows[1].querySelector('.board-name').textContent : '',
      myRankText: document.querySelector('#boardMyRank').textContent,
      myRankHidden: document.querySelector('#boardMyRank').hidden,
      stateHidden: document.querySelector('#boardState').hidden,
      refreshHidden: document.querySelector('#boardRefreshBtn').hidden,
      tabsHidden: document.querySelector('#boardTabs').hidden,
      pcActive: document.querySelector('#boardTabPc').classList.contains('is-active'),
      mobileActive: document.querySelector('#boardTabMobile').classList.contains('is-active'),
      pcText: document.querySelector('#boardTabPc').textContent,
      mobileText: document.querySelector('#boardTabMobile').textContent,
      active: document.activeElement && document.activeElement.id,
      heading: document.querySelector('.board-heading').textContent,
    };`);
  const lbCall = c.find((x) => x.pathname === '/api/leaderboard');
  check('排行榜按分数降序渲染 3 条并高亮本人', ui.rows === 3 && ui.first === '船长乙' && ui.firstScore === '900' && ui.meRows === 1 && ui.meName === '守灯人阿灯', JSON.stringify(ui));
  check('PC 榜默认激活且只显示 PC 条目', !ui.tabsHidden && ui.pcActive && !ui.mobileActive && ui.pcText === 'PC 榜' && ui.mobileText === '手机榜' && p.deviceBoard === 'pc' && p.activeBoard === 'pc', JSON.stringify({ pcActive: ui.pcActive, tabsHidden: ui.tabsHidden, deviceBoard: p.deviceBoard }));
  check('排行榜展示救回/连击副行与我的名次', ui.meMeta === '救回 12 艘 · 最高连击 ×4' && !ui.myRankHidden && ui.myRankText === '我的名次：第 2 名（共 3 人）' && ui.stateHidden, JSON.stringify({ meta: ui.meMeta, rank: ui.myRankText }));
  check('排行榜请求参数与加载后焦点正确', lbCall && lbCall.search === '?board=pc&page=1&pageSize=20' && lbCall.headers.authorization === 'Bearer token-u1' && ui.refreshHidden === false && ui.active === 'boardBackBtn', JSON.stringify({ search: lbCall && lbCall.search, active: ui.active }));

  await DOM(`document.querySelector('#boardTabMobile').click(); return true;`);
  await waitFor(`window.__harborlight.platform.activeBoard === 'mobile' && window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.board === 'mobile' && window.__harborlight.platform.board.items.length === 2`, 4000, 'mobile leaderboard loaded');
  p = await platformState();
  c = await calls();
  const mobileLbCall = c.filter((x) => x.pathname === '/api/leaderboard').pop();
  ui = await DOM(`
    const rows = Array.from(document.querySelectorAll('#boardList .board-row'));
    return {
      rows: rows.length,
      first: rows[0] ? rows[0].querySelector('.board-name').textContent : '',
      firstScore: rows[0] ? rows[0].querySelector('.board-score').textContent : '',
      meRows: rows.filter((r) => r.classList.contains('is-me')).length,
      pcActive: document.querySelector('#boardTabPc').classList.contains('is-active'),
      mobileActive: document.querySelector('#boardTabMobile').classList.contains('is-active'),
      myRankText: document.querySelector('#boardMyRank').textContent,
      stateHidden: document.querySelector('#boardState').hidden,
    };`);
  check('切换到手机榜加载独立榜单数据', p.activeBoard === 'mobile' && mobileLbCall && mobileLbCall.search === '?board=mobile&page=1&pageSize=20' && ui.rows === 2 && ui.first === '手机船长' && ui.firstScore === '1,500', JSON.stringify({ active: p.activeBoard, search: mobileLbCall && mobileLbCall.search, rows: ui.rows }));
  check('手机榜切换后标签高亮与未上榜提示正确', !ui.pcActive && ui.mobileActive && ui.meRows === 0 && ui.stateHidden && ui.myRankText === '未在该榜单上榜', JSON.stringify({ pc: ui.pcActive, mobile: ui.mobileActive, rank: ui.myRankText }));

  await DOM(`document.querySelector('#boardTabPc').click(); return true;`);
  await waitFor(`window.__harborlight.platform.activeBoard === 'pc' && window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 3`, 4000, 'back to pc board');
  ui = await DOM(`return { myRankText: document.querySelector('#boardMyRank').textContent, pcActive: document.querySelector('#boardTabPc').classList.contains('is-active'), rows: document.querySelectorAll('#boardList .board-row').length };`);
  check('切回 PC 榜恢复数据与我的名次', ui.pcActive && ui.rows === 3 && ui.myRankText === '我的名次：第 2 名（共 3 人）', JSON.stringify(ui));

  const beforeRefresh = (await calls()).filter((x) => x.pathname === '/api/leaderboard').length;
  await DOM(`document.querySelector('#boardRefreshBtn').click(); return true;`);
  await waitFor(`window.__harborlight.platform.board.loading === false`, 3000, 'refresh leaderboard');
  await sleep(80);
  const afterRefresh = (await calls()).filter((x) => x.pathname === '/api/leaderboard').length;
  check('排行榜刷新按钮重新拉取当前榜单数据', afterRefresh === beforeRefresh + 1, `${beforeRefresh} -> ${afterRefresh}`);

  await DOM(`document.querySelector('#boardBackBtn').click(); return true;`);
  await sleep(100);
  await DOM(`document.querySelector('#logoutBtn').click(); return true;`);
  await waitFor(`window.__harborlight.platform.loggedIn === false && window.__harborlight.platform.busy === false`, 3000, 'logout');
  ui = await DOM(`
    return {
      token: localStorage.getItem('token_lighthouse'),
      best: localStorage.getItem('harborlight.best.v1'),
      loginHidden: document.querySelector('#loginBtn').hidden,
      chipHidden: document.querySelector('#accountChip').hidden,
    };`);
  check('退出登录清除 token 并保留本地最佳分', ui.token === null && ui.best === '500' && !ui.loginHidden && ui.chipHidden, JSON.stringify(ui));
  const rtAfterLogout = await evaluate('window.__mockRealtime || []');
  check('退出登录后关闭实时连接', rtAfterLogout.length === 1 && rtAfterLogout[0].closed === true, JSON.stringify(rtAfterLogout));
  const callsBeforeGuestBoard = (await calls()).length;
  await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
  await sleep(120);
  p = await platformState();
  check('退出后打开排行榜回到登录提示且不再请求', p.boardOpen && (await DOM(`return !document.querySelector('#boardGuest').hidden;`)) && (await calls()).length === callsBeforeGuestBoard);

  // ------------------------------------------------------------------
  // Scenario 3: local best higher, auth=1 return catch-up, gameover submit
  // ------------------------------------------------------------------
  await reset({
    token: 'token-u1',
    best: 800,
    server: {
      archive: { content: '{"v":1,"best":200}', updatedAt: '2026-12-20T10:00:00.000Z' },
      entries: [
        { userId: 'u2', nickname: '船长乙', avatar: '', score: 600, metadata: null, achievedAt: '2026-12-20T10:00:00.000Z' },
      ],
    },
  });
  await goto('/?lang=zh&auth=1');
  await waitFor(`(() => {
    const calls = JSON.parse(localStorage.getItem('harborlight.test.calls') || '[]');
    return window.__harborlight.platform && window.__harborlight.platform.loggedIn
      && calls.filter((c) => c.pathname === '/api/leaderboard/submit').length >= 1
      && calls.filter((c) => c.pathname === '/api/storage/archive' && c.method === 'POST').length >= 2;
  })()`, 6000, 'auth=1 catch-up submit + archive sync');
  await sleep(120);
  c = await calls();
  p = await platformState();
  g = await gameState();
  const submitCalls = c.filter((x) => x.pathname === '/api/leaderboard/submit');
  const archivePosts = c.filter((x) => x.pathname === '/api/storage/archive' && x.method === 'POST');
  const catchUp = submitCalls[0];
  ui = await DOM(`return { search: location.search, titleBest: document.querySelector('#titleBest').textContent };`);
  check('auth=1 登录返回后清理 URL 标记并保留语言参数', ui.search === '?lang=zh', ui.search);
  check('本地更高分回写云存档', archivePosts.length >= 1 && archivePosts[0].body.content === '{"v":1,"best":800}', JSON.stringify(archivePosts.map((x) => x.body)));
  check('刚登录补交历史最佳（无 metadata）且签名正确', submitCalls.length === 1 && catchUp.body.score === 800 && catchUp.body.board === 'pc' && catchUp.body.metadata === undefined && submitSignatureOk(catchUp.body), JSON.stringify({ n: submitCalls.length, body: catchUp && catchUp.body }));
  check('补交后最佳分同步并写入本地存储', g.best === 800 && ui.titleBest === '800' && (await DOM(`return localStorage.getItem('harborlight.best.v1');`)) === '800', `best=${g.best}`);

  await evaluate(`window.__harborlight.debugGameOver(1000, 12, 4)`);
  await waitFor(`window.__harborlight.platform.cloudStatus === 'submitUpdated'`, 4000, 'gameover submit updated');
  await sleep(120);
  c = await calls();
  p = await platformState();
  g = await gameState();
  const runSubmit = c.filter((x) => x.pathname === '/api/leaderboard/submit').pop();
  const lastArchive = c.filter((x) => x.pathname === '/api/storage/archive' && x.method === 'POST').pop();
  ui = await DOM(`
    return {
      cloudText: document.querySelector('#cloudStatus').textContent,
      cloudHidden: document.querySelector('#cloudStatus').hidden,
      badgeHidden: document.querySelector('#newBestBadge').hidden,
      overBest: document.querySelector('#overBest').textContent,
      storedBest: localStorage.getItem('harborlight.best.v1'),
      server: JSON.parse(localStorage.getItem('harborlight.test.server')),
    };`);
  check('结算提交带 rescued/combo 元数据且签名正确', runSubmit && runSubmit.body.score === 1000 && runSubmit.body.board === 'pc' && runSubmit.body.metadata && runSubmit.body.metadata.rescued === 12 && runSubmit.body.metadata.combo === 4 && submitSignatureOk(runSubmit.body), JSON.stringify(runSubmit && runSubmit.body));
  check('刷新高分上榜并显示新纪录状态', p.cloudStatus === 'submitUpdated' && ui.cloudText === '已刷新排行榜纪录！' && !ui.cloudHidden && !ui.badgeHidden && g.best === 1000 && ui.overBest === '1,000' && ui.storedBest === '1000', JSON.stringify({ status: p.cloudStatus, best: g.best, ui }));
  check('上榜后云存档更新为合并最佳分', lastArchive && lastArchive.body.content === '{"v":1,"best":1000}' && ui.server.archive.content === '{"v":1,"best":1000}' && ui.server.entries.find((e) => e.userId === 'u1' && (e.board || 'pc') === 'pc').score === 1000, JSON.stringify({ archive: lastArchive && lastArchive.body, serverArchive: ui.server.archive }));

  await DOM(`document.querySelector('#boardBtnOver').click(); return true;`);
  await waitFor(`window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 2`, 4000, 'leaderboard from gameover');
  g = await gameState();
  ui = await DOM(`
    const rows = Array.from(document.querySelectorAll('#boardList .board-row'));
    return {
      first: rows[0] ? rows[0].querySelector('.board-name').textContent : '',
      firstScore: rows[0] ? rows[0].querySelector('.board-score').textContent : '',
      firstMeta: rows[0] ? (rows[0].querySelector('.board-meta') || {}).textContent : '',
      me: rows[0] ? rows[0].classList.contains('is-me') : false,
      myRankText: document.querySelector('#boardMyRank').textContent,
    };`);
  check('结算面板可打开排行榜并反映刚提交的分数', g.mode === 'gameover' && ui.first === '守灯人阿灯' && ui.firstScore === '1,000' && ui.firstMeta === '救回 12 艘 · 最高连击 ×4' && ui.me && ui.myRankText === '我的名次：第 1 名（共 2 人）', JSON.stringify(ui));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(120);
  p = await platformState();
  check('Esc 关闭结算上的排行榜且不返回标题', !p.boardOpen && (await gameState()).mode === 'gameover' && (await DOM(`return !document.querySelector('#panelOver').hidden;`)));

  await evaluate(`window.__harborlight.debugGameOver(400, 5, 2)`);
  await waitFor(`window.__harborlight.platform.cloudStatus === 'submitBest'`, 4000, 'lower score cloud best');
  await sleep(120);
  p = await platformState();
  g = await gameState();
  c = await calls();
  ui = await DOM(`return { cloudText: document.querySelector('#cloudStatus').textContent, badgeHidden: document.querySelector('#newBestBadge').hidden, server: JSON.parse(localStorage.getItem('harborlight.test.server')) };`);
  const lowerEntry = ui.server.entries.find((e) => e.userId === 'u1' && (e.board || 'pc') === 'pc');
  check('低分不刷新纪录并显示云端最佳', p.cloudStatus === 'submitBest' && ui.cloudText === '云端最佳：1,000' && g.best === 1000 && ui.badgeHidden && lowerEntry.score === 1000 && lowerEntry.metadata.rescued === 12, JSON.stringify({ status: p.cloudStatus, text: ui.cloudText, entry: lowerEntry }));
  const submitsBeforeZero = c.filter((x) => x.pathname === '/api/leaderboard/submit').length;
  await evaluate(`window.__harborlight.debugGameOver(0, 0, 1)`);
  await sleep(120);
  p = await platformState();
  c = await calls();
  check('0 分结算不上传排行榜', c.filter((x) => x.pathname === '/api/leaderboard/submit').length === submitsBeforeZero && p.cloudStatus === '' && (await DOM(`return document.querySelector('#cloudStatus').hidden;`)), `status=${p.cloudStatus || '(empty)'}`);

  // ------------------------------------------------------------------
  // Scenario 4: leaderboard network error -> retry; 401 expires session
  // ------------------------------------------------------------------
  await reset({
    token: 'token-u1',
    best: 500,
    server: {
      archive: { content: '{"v":1,"best":500}', updatedAt: '2026-12-21T10:00:00.000Z' },
      entries: [
        { userId: 'u2', nickname: '船长乙', avatar: '', score: 900, metadata: null, achievedAt: '2026-12-20T10:00:00.000Z' },
        { userId: 'u1', nickname: '守灯人阿灯', avatar: '', score: 500, metadata: null, achievedAt: '2026-12-21T10:00:00.000Z' },
      ],
    },
    config: { leaderboardError: 'temporary outage', leaderboardStatus: 500 },
  });
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.loggedIn === true`, 4000, 'scenario4 login');
  await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
  await waitFor(`window.__harborlight.platform.boardOpen && window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.error === 'network'`, 4000, 'leaderboard error');
  p = await platformState();
  ui = await DOM(`
    return {
      stateHidden: document.querySelector('#boardState').hidden,
      stateText: document.querySelector('#boardState').textContent,
      rows: document.querySelectorAll('#boardList .board-row').length,
      myRankHidden: document.querySelector('#boardMyRank').hidden,
      mainHidden: document.querySelector('#boardMain').hidden,
      guestHidden: document.querySelector('#boardGuest').hidden,
    };`);
  check('排行榜加载失败显示错误状态', p.board.error === 'network' && !ui.stateHidden && ui.stateText === '排行榜加载失败，请检查网络后重试。' && ui.rows === 0 && ui.myRankHidden && !ui.mainHidden && ui.guestHidden, JSON.stringify(ui));

  await evaluate(`(() => { const cfg = JSON.parse(localStorage.getItem('harborlight.test.config') || '{}'); delete cfg.leaderboardError; delete cfg.leaderboardStatus; localStorage.setItem('harborlight.test.config', JSON.stringify(cfg)); })()`);
  await DOM(`document.querySelector('#boardRefreshBtn').click(); return true;`);
  await waitFor(`window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.error === null && window.__harborlight.platform.board.items.length === 2`, 4000, 'leaderboard retry success');
  ui = await DOM(`return { stateHidden: document.querySelector('#boardState').hidden, rows: document.querySelectorAll('#boardList .board-row').length, myRankText: document.querySelector('#boardMyRank').textContent };`);
  check('重试后排行榜恢复正常', ui.stateHidden && ui.rows === 2 && ui.myRankText.includes('我的名次：第 2 名'), JSON.stringify(ui));

  await evaluate(`localStorage.setItem('harborlight.test.config', JSON.stringify({ leaderboardError: 'Invalid Token', leaderboardStatus: 401 }))`);
  await DOM(`document.querySelector('#boardRefreshBtn').click(); return true;`);
  await waitFor(`window.__harborlight.platform.loggedIn === false && window.__harborlight.platform.board.loading === false`, 4000, '401 session expired');
  p = await platformState();
  ui = await DOM(`
    return {
      guestHidden: document.querySelector('#boardGuest').hidden,
      stateHidden: document.querySelector('#boardState').hidden,
      stateText: document.querySelector('#boardState').textContent,
      token: localStorage.getItem('token_lighthouse'),
      loginBtnHidden: document.querySelector('#loginBtn').hidden,
      boardOpenPanel: !document.querySelector('#panelBoard').hidden,
    };`);
  check('排行榜 401 失效后退出并提示重新登录', p.boardOpen && !ui.guestHidden && !ui.stateHidden && ui.stateText === '登录已失效，请重新登录。' && ui.token === null && !ui.loginBtnHidden && ui.boardOpenPanel, JSON.stringify(ui));
  const rtExpired = await evaluate('window.__mockRealtime || []');
  check('登录失效后关闭实时连接', rtExpired.length === 1 && rtExpired[0].closed === true, JSON.stringify(rtExpired));

  // ------------------------------------------------------------------
  // Scenario 5: OAuth callback -> initAuth -> redirect -> auto leaderboard
  // ------------------------------------------------------------------
  await reset({
    best: 450,
    server: {
      archive: null,
      entries: [
        { userId: 'u2', nickname: '船长乙', avatar: '', score: 1000, metadata: null, achievedAt: '2026-12-20T10:00:00.000Z' },
      ],
    },
    config: { verifyToken: 'cb-token' },
  });
  const returnTo = BASE + '/?lang=zh&auth=1&board=1';
  const callbackUrl = BASE + '/?openid.ns=' + encodeURIComponent('http://specs.openid.net/auth/2.0')
    + '&openid.mode=id_res&openid.claimed_id=' + encodeURIComponent('https://fishpi.cn/')
    + '&redirect=' + encodeURIComponent(returnTo);
  await send('Page.navigate', { url: callbackUrl });
  await waitFor(`location.pathname === '/' && location.search === '?lang=zh' && !!window.__harborlight && window.__harborlight.platform && window.__harborlight.platform.loggedIn === true && window.__harborlight.platform.boardOpen === true && window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 2`, 8000, 'callback login + auto board');
  await sleep(150);
  c = await calls();
  p = await platformState();
  g = await gameState();
  ui = await DOM(`
    const rows = Array.from(document.querySelectorAll('#boardList .board-row'));
    return {
      token: localStorage.getItem('token_lighthouse'),
      chipHidden: document.querySelector('#accountChip').hidden,
      accountName: document.querySelector('#accountName').textContent,
      panelBoardHidden: document.querySelector('#panelBoard').hidden,
      rows: rows.length,
      meIndex: rows.findIndex((r) => r.classList.contains('is-me')),
      myRankText: document.querySelector('#boardMyRank').textContent,
      titleBest: document.querySelector('#titleBest').textContent,
    };`);
  const verifyCall = c.find((x) => x.pathname === '/api/auth/verify');
  const cbSubmit = c.find((x) => x.pathname === '/api/leaderboard/submit');
  check('回调页调用 verify 并换取 token', verifyCall && verifyCall.method === 'POST' && verifyCall.body.gameKey === 'lighthouse' && verifyCall.body['openid.ns'] === 'http://specs.openid.net/auth/2.0' && ui.token === 'cb-token', JSON.stringify(verifyCall && verifyCall.body));
  check('回调后自动登录、清理 URL 并打开排行榜', locationHrefOk(await evaluate('location.href'), BASE) && p.loggedIn && p.boardOpen && !ui.chipHidden && ui.accountName === '守灯人阿灯' && !ui.panelBoardHidden && g.mode === 'title', JSON.stringify({ url: await evaluate('location.href'), boardOpen: p.boardOpen }));
  check('新用户本地最佳回写存档并补交上榜', g.best === 450 && ui.titleBest === '450' && cbSubmit && cbSubmit.body.score === 450 && cbSubmit.body.board === 'pc' && cbSubmit.body.metadata === undefined && submitSignatureOk(cbSubmit.body) && p.board.items.length === 2 && ui.rows === 2 && ui.meIndex === 1 && ui.myRankText === '我的名次：第 2 名（共 2 人）', JSON.stringify({ best: g.best, submit: cbSubmit && cbSubmit.body, rank: ui.myRankText }));
  check('回调后存档与排行榜顺序正确', c.map((x) => x.method + ' ' + x.pathname).join(' | ').includes('POST /api/auth/verify') && c.some((x) => x.pathname === '/api/storage/archive' && x.method === 'POST') && c.some((x) => x.pathname === '/api/leaderboard'), c.map((x) => x.method + ' ' + x.pathname).join(' | '));
  const rtCallback = await evaluate('window.__mockRealtime || []');
  check('回调登录后建立实时连接', rtCallback.length === 1 && rtCallback[0].url === 'wss://play.adventext.fun?token=cb-token' && rtCallback[0].closed === false, JSON.stringify(rtCallback));

  // ------------------------------------------------------------------
  // Scenario 6: login button requests + failures
  // ------------------------------------------------------------------
  await reset({});
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.busy === false && !window.__harborlight.platform.authChecking`, 3000, 'guest idle');
  await evaluate(`localStorage.setItem('harborlight.test.config', JSON.stringify({ failLoginUrl: true }))`);
  await DOM(`document.querySelector('#loginBtn').click(); return true;`);
  await waitFor(`window.__harborlight.platform.busy === false && document.querySelector('#toast').classList.contains('is-on')`, 3000, 'login failure toast');
  ui = await DOM(`return { toast: document.querySelector('#toast').textContent, loginText: document.querySelector('#loginBtnText').textContent, disabled: document.querySelector('#loginBtn').disabled };`);
  check('登录地址请求失败时提示且可重试', ui.toast === '登录失败，请重试。' && ui.loginText === '登录' && !ui.disabled, JSON.stringify(ui));

  await reset({});
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.busy === false && !window.__harborlight.platform.authChecking`, 3000, 'guest idle 2');
  await evaluate(`localStorage.setItem('harborlight.test.config', JSON.stringify({ loginUrl: ${JSON.stringify(BASE + '/fake-login')} }))`);
  await DOM(`document.querySelector('#loginBtn').click(); return true;`);
  await waitFor(`location.pathname === '/fake-login'`, 4000, 'navigate to login url');
  c = await calls();
  let loginCall = c.find((x) => x.pathname === '/api/auth/login-url');
  let loginParams = new URLSearchParams(loginCall ? loginCall.search : '');
  check('标题登录请求 gameKey 与干净的回跳地址', loginParams.get('gameKey') === 'lighthouse' && loginParams.get('redirect') === BASE + '/?lang=zh&auth=1', JSON.stringify({ redirect: loginParams.get('redirect') }));

  await reset({});
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.busy === false && !window.__harborlight.platform.authChecking`, 3000, 'guest idle 3');
  await evaluate(`localStorage.setItem('harborlight.test.config', JSON.stringify({ loginUrl: ${JSON.stringify(BASE + '/fake-login')} }))`);
  await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
  await sleep(120);
  await DOM(`document.querySelector('#boardLoginBtn').click(); return true;`);
  await waitFor(`location.pathname === '/fake-login'`, 4000, 'navigate to login url from board');
  c = await calls();
  loginCall = c.find((x) => x.pathname === '/api/auth/login-url');
  loginParams = new URLSearchParams(loginCall ? loginCall.search : '');
  const redirectParams = new URLSearchParams(new URL(loginParams.get('redirect') || 'http://x').search);
  check('排行榜内登录的回跳地址带 board=1', loginParams.get('gameKey') === 'lighthouse' && loginParams.get('redirect') === BASE + '/?lang=zh&auth=1&board=1' && redirectParams.get('board') === '1', JSON.stringify({ redirect: loginParams.get('redirect') }));

  // ------------------------------------------------------------------
  // Scenario 7: responsive fit of title / board / gameover panels
  // ------------------------------------------------------------------
  const boardEntries = Array.from({ length: 20 }, (_, i) => ({
    userId: i === 7 ? 'u1' : 'x' + i,
    nickname: i === 7 ? '守灯人阿灯' : '远航的守夜船长' + (i + 1),
    avatar: '',
    score: 5000 - i * 100,
    metadata: { rescued: 20 - i, combo: 8 },
    achievedAt: new Date(Date.UTC(2026, 11, 20, 10, i)).toISOString(),
  }));
  const boardEntriesMobile = boardEntries.map((e) => ({ ...e, board: 'mobile', userId: 'm_' + e.userId }));
  await reset({
    token: 'token-u1',
    best: 4300,
    server: { archive: { content: '{"v":1,"best":4300}', updatedAt: '2026-12-21T10:00:00.000Z' }, entries: [...boardEntries, ...boardEntriesMobile] },
    config: {},
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.loggedIn === true`, 4000, 'layout login');
  const metrics = (w, h) => send('Emulation.setDeviceMetricsOverride', {
    width: w, height: h, deviceScaleFactor: 3, mobile: true, screenWidth: w, screenHeight: h, positionX: 0, positionY: 0,
    screenOrientation: { type: w > h ? 'landscapePrimary' : 'portraitPrimary', angle: w > h ? 90 : 0 },
  });
  const fits = (sel) => DOM(`
    const el = document.querySelector(${JSON.stringify(sel)});
    const b = el.getBoundingClientRect();
    const ov = document.querySelector('#overlay');
    return {
      fit: b.top >= -0.5 && b.bottom <= innerHeight + 0.5 && b.left >= -0.5 && b.right <= innerWidth + 0.5,
      t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), vh: innerHeight, vw: innerWidth,
      scrollH: el.scrollHeight, clientH: el.clientHeight, scrollW: el.scrollWidth, clientW: el.clientWidth,
      overlayScrollable: ov.scrollHeight >= ov.clientHeight,
    };`);
  for (const [idx, [w, h]] of [[390, 844], [320, 568], [844, 390]].entries()) {
    await metrics(w, h);
    await sleep(220);
    const title = await fits('#panelTitle');
    check(`标题面板 ${w}×${h} 不溢出视口`, title.fit, JSON.stringify(title));
    await DOM(`document.querySelector('#boardBtnTitle').click(); return true;`);
    await waitFor(`window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 20`, 4000, `layout board ${w}x${h}`);
    const board = await fits('#panelBoard');
    const listInfo = await DOM(`
      const l = document.querySelector('#boardList'); const r = l.getBoundingClientRect();
      return { rows: l.querySelectorAll('.board-row').length, scrollable: l.scrollHeight > l.clientHeight, h: Math.round(r.height), bottom: Math.round(r.bottom), vh: innerHeight };
    `);
    check(`排行榜面板 ${w}×${h} 不溢出且 20 行可滚动`, board.fit && listInfo.rows === 20 && listInfo.scrollable && listInfo.bottom <= h, JSON.stringify({ board, listInfo }));
    await DOM(`document.querySelector('#boardBackBtn').click(); return true;`);
    await sleep(120);
    await evaluate(`window.__harborlight.debugGameOver(${4500 + idx * 100}, 18, 8)`);
    await waitFor(`window.__harborlight.platform.cloudStatus === 'submitUpdated'`, 4000, `layout gameover ${w}x${h}`);
    const over = await fits('#panelOver');
    check(`结算面板 ${w}×${h} 不溢出视口`, over.fit, JSON.stringify(over));
    await evaluate(`window.__harborlight.toTitle()`);
    await sleep(120);
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  // ------------------------------------------------------------------
  // Scenario 8: mobile device is classified into the mobile board
  // ------------------------------------------------------------------
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 3, mobile: true, screenWidth: 390, screenHeight: 844,
    positionX: 0, positionY: 0, screenOrientation: { type: 'portraitPrimary', angle: 0 },
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await reset({
    token: 'token-u1',
    best: 600,
    server: {
      archive: { content: '{"v":1,"best":600}', updatedAt: '2026-12-21T10:00:00.000Z' },
      entries: [
        { board: 'pc', userId: 'u2', nickname: '船长乙', avatar: '', score: 900, metadata: null, achievedAt: '2026-12-20T10:00:00.000Z' },
        { board: 'mobile', userId: 'u4', nickname: '手机船长', avatar: '', score: 1500, metadata: { rescued: 20, combo: 8 }, achievedAt: '2026-12-20T11:00:00.000Z' },
        { board: 'mobile', userId: 'u2', nickname: '船长乙', avatar: '', score: 650, metadata: null, achievedAt: '2026-12-20T12:00:00.000Z' },
      ],
    },
    config: {},
  });
  await goto('/?lang=zh');
  await waitFor(`window.__harborlight.platform && window.__harborlight.platform.loggedIn === true`, 4000, 'mobile scenario login');
  p = await platformState();
  const coarseCheck = await evaluate(`(() => ({ coarse: matchMedia('(pointer: coarse)').matches, ua: navigator.userAgent }))()`);
  check('触屏移动设备自动归类到手机榜', p.deviceBoard === 'mobile' && p.activeBoard === 'mobile' && coarseCheck.coarse === true, JSON.stringify({ deviceBoard: p.deviceBoard, coarse: coarseCheck.coarse }));

  await evaluate(`window.__harborlight.debugGameOver(700, 9, 3)`);
  await waitFor(`window.__harborlight.platform.cloudStatus === 'submitUpdated'`, 4000, 'mobile gameover submit');
  await sleep(120);
  c = await calls();
  const mobileSubmit = c.filter((x) => x.pathname === '/api/leaderboard/submit').pop();
  g = await gameState();
  check('手机设备结算提交到 mobile 榜并签名正确', mobileSubmit && mobileSubmit.body.score === 700 && mobileSubmit.body.board === 'mobile' && mobileSubmit.body.metadata && mobileSubmit.body.metadata.rescued === 9 && mobileSubmit.body.metadata.combo === 3 && submitSignatureOk(mobileSubmit.body) && g.best === 700, JSON.stringify(mobileSubmit && mobileSubmit.body));

  await DOM(`document.querySelector('#boardBtnOver').click(); return true;`);
  await waitFor(`window.__harborlight.platform.board.loading === false && window.__harborlight.platform.activeBoard === 'mobile' && window.__harborlight.platform.board.items.length === 3`, 4000, 'mobile board loaded');
  p = await platformState();
  c = await calls();
  const mobileLb = c.filter((x) => x.pathname === '/api/leaderboard').pop();
  ui = await DOM(`
    const rows = Array.from(document.querySelectorAll('#boardList .board-row'));
    return {
      mobileActive: document.querySelector('#boardTabMobile').classList.contains('is-active'),
      pcActive: document.querySelector('#boardTabPc').classList.contains('is-active'),
      first: rows[0] ? rows[0].querySelector('.board-name').textContent : '',
      firstScore: rows[0] ? rows[0].querySelector('.board-score').textContent : '',
      meRows: rows.filter((r) => r.classList.contains('is-me')).length,
      myRankText: document.querySelector('#boardMyRank').textContent,
    };`);
  check('手机榜默认展示手机端数据与本人名次', p.activeBoard === 'mobile' && mobileLb && mobileLb.search === '?board=mobile&page=1&pageSize=20' && ui.mobileActive && !ui.pcActive && ui.first === '手机船长' && ui.firstScore === '1,500' && ui.meRows === 1 && ui.myRankText === '我的名次：第 2 名（共 3 人）', JSON.stringify({ search: mobileLb && mobileLb.search, ui }));

  await DOM(`document.querySelector('#boardTabPc').click(); return true;`);
  await waitFor(`window.__harborlight.platform.activeBoard === 'pc' && window.__harborlight.platform.board.loading === false && window.__harborlight.platform.board.items.length === 1`, 4000, 'mobile user views pc board');
  ui = await DOM(`return { myRankText: document.querySelector('#boardMyRank').textContent, pcActive: document.querySelector('#boardTabPc').classList.contains('is-active') };`);
  check('其他榜单查看正常且显示未上榜', ui.pcActive && ui.myRankText === '未在该榜单上榜', JSON.stringify(ui));
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  // ------------------------------------------------------------------
  check('全程无 JS 异常 / console.error / 未预期请求', cdp.logs.length === 0, cdp.logs.map((l) => l.type + ': ' + l.text).join(' | '));

  exitCode = failed === 0 ? 0 : 1;
  console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'}  (${results.length} checks)`);
} catch (err) {
  console.error('FAILED TO RUN:', err.message);
  if (cdp && cdp.logs.length) console.error('page logs:', JSON.stringify(cdp.logs));
  exitCode = 1;
} finally {
  try { if (cdp) cdp.close(); } catch (_) {}
  try { chrome.kill('SIGKILL'); } catch (_) {}
  try { server.close(); } catch (_) {}
  await sleep(200);
  try { rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  process.exit(exitCode);
}

function locationHrefOk(href, base) {
  try {
    const u = new URL(href);
    const b = new URL(base);
    return u.origin === b.origin && u.pathname === '/' && u.search === '?lang=zh';
  } catch (_) { return false; }
}
