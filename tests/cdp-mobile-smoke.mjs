#!/usr/bin/env node
/**
 * 海港灯火 · 移动端冒烟测试（零第三方依赖）
 *
 * 依赖：Node.js >= 22（内置 WebSocket / fetch）以及本机安装的 Chrome / Chromium。
 * 用法：
 *   node tests/cdp-mobile-smoke.mjs
 *   CHROME_BIN=/path/to/chrome PORT=9500 node tests/cdp-mobile-smoke.mjs
 *
 * 覆盖内容：
 *   - 竖屏触屏仿真（390×844, DPR 3, pointer: coarse）加载中文界面
 *   - 画布 DPR 上限为 2（输出 780×1688）、触屏提示文案
 *   - 触摸点击“点亮灯塔”开始游戏并解锁音频
 *   - 单指按住拖动连续引航，至少救回 1 艘船
 *   - 触摸点击暂停 / 继续
 *   - 旋转为横屏（844×390）后世界与画布重新布局、HUD 不重叠
 *   - 320×568 窄屏 HUD 不重叠、画布尺寸正确
 *   - 全程无 JS 异常或 console.error
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME_URL = pathToFileURL(resolve(HERE, '..', 'index.html')).href + '?lang=zh';
const PORT = Number(process.env.PORT || 9300 + Math.floor(Math.random() * 400));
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

async function connect(port) {
  let tabs = [];
  for (let i = 0; i < 100; i++) {
    try {
      tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      if (tabs.some((t) => t.type === 'page')) break;
    } catch (_) { /* not up yet */ }
    await sleep(100);
  }
  const tab = tabs.find((t) => t.type === 'page');
  if (!tab) throw new Error('未能连接到 Chrome 调试端口 ' + port);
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

const profile = mkdtempSync(join(tmpdir(), 'harbor-smoke-'));
const chrome = spawn(findChrome(), [
  '--headless=new', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1',
  `--remote-debugging-port=${PORT}`, '--window-size=390,844', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
let cdp = null;
let exitCode = 1;

try {
  cdp = await connect(PORT);
  const { send, evaluate } = cdp;
  const metrics = (w, h, landscape) => send('Emulation.setDeviceMetricsOverride', {
    width: w, height: h, deviceScaleFactor: 3, mobile: true, screenWidth: w, screenHeight: h, positionX: 0, positionY: 0,
    screenOrientation: { type: landscape ? 'landscapePrimary' : 'portraitPrimary', angle: landscape ? 90 : 0 },
  });
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
  });
  const tap = async (sel) => {
    const r = await evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
    await touch('touchStart', r.x, r.y); await sleep(45); await touch('touchEnd');
  };
  const state = () => evaluate('window.__harborlight.state');

  await metrics(390, 844, false);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.navigate', { url: GAME_URL });
  await sleep(900);

  // 1. 竖屏加载与画布 DPR 上限
  let s = await state();
  const env = await evaluate(`(() => { const c = document.querySelector('#game'); return { canvas: [c.width, c.height], coarse: matchMedia('(pointer: coarse)').matches, hint: document.querySelector('#hint').textContent, lang: document.documentElement.lang }; })()`);
  check('竖屏加载为中文标题界面', s.mode === 'title' && s.lang === 'zh' && env.lang === 'zh-CN', `mode=${s.mode} lang=${s.lang}`);
  check('触屏设备识别为 coarse pointer', env.coarse === true);
  check('画布按 DPR 上限 2 输出（780×1688）', env.canvas[0] === 780 && env.canvas[1] === 1688, `canvas=${env.canvas.join('×')}`);
  check('触屏提示为拖动文案', env.hint.includes('拖动'), env.hint);

  // 2. 触摸开始
  await tap('#playBtn');
  await sleep(600);
  s = await state();
  check('点按“点亮灯塔”进入对局', s.mode === 'playing');
  check('首次触摸后音频已解锁并启动', s.audio.ready === true && s.audio.started === true, JSON.stringify(s.audio));

  // 3. 单指按住拖动：连续引航救回至少 1 艘船
  const started = Date.now();
  let down = false;
  while (Date.now() - started < 24000) {
    const q = await evaluate(`(() => { const s = window.__harborlight.state; return { mode: s.mode, rescued: s.rescued, score: s.score, ships: s.ships.map(z => ({ x: z.x, y: z.y, lit: z.lit })), dock: s.dock, W: s.W, H: s.H }; })()`);
    if (q.mode !== 'playing' || q.rescued >= 1) break;
    const lit = q.ships.find((z) => z.lit);
    let target = lit;
    if (!target && q.ships.length) {
      target = q.ships.slice().sort((a, b) => Math.hypot(a.x - q.dock.x, a.y - q.dock.y) - Math.hypot(b.x - q.dock.x, b.y - q.dock.y))[0];
    }
    if (target) {
      const x = Math.max(4, Math.min(q.W - 4, target.x)), y = Math.max(4, Math.min(q.H - 4, target.y));
      if (!down) { await touch('touchStart', x, y); down = true; } else { await touch('touchMove', x, y); }
    }
    await sleep(38);
  }
  if (down) { await touch('touchEnd'); down = false; }
  await sleep(120);
  s = await state();
  check('单指拖动引航救回至少 1 艘船', s.rescued >= 1 && s.score > 0, `rescued=${s.rescued} score=${s.score} t=${((Date.now() - started) / 1000).toFixed(1)}s`);

  // 4. 暂停 / 继续
  await tap('#pauseBtn');
  await sleep(350);
  s = await state();
  check('点按暂停按钮进入暂停', s.mode === 'paused');
  await tap('#resumeBtn');
  await sleep(350);
  s = await state();
  check('点按“继续守望”恢复对局', s.mode === 'playing');

  // 5. 旋转到横屏
  const hudAudit = () => evaluate(`(() => {
    const box = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
    const left = box('.hud-left'), right = box('.hud-right');
    return { overlap: left.r > right.l, inView: right.r <= innerWidth + 0.5 && left.l >= -0.5, vw: innerWidth, vh: innerHeight, leftR: Math.round(left.r), rightL: Math.round(right.l) };
  })()`);
  await metrics(844, 390, true);
  await sleep(900);
  s = await state();
  let hud = await hudAudit();
  const landscapeCanvas = await evaluate('[document.querySelector("#game").width, document.querySelector("#game").height]');
  check('旋转横屏后世界尺寸更新为 844×390', s.W === 844 && s.H === 390, `W=${s.W} H=${s.H}`);
  check('旋转横屏后画布更新为 1688×780', landscapeCanvas[0] === 1688 && landscapeCanvas[1] === 780, landscapeCanvas.join('×'));
  check('横屏 HUD 不重叠且不出界', !hud.overlap && hud.inView, JSON.stringify(hud));

  // 6. 窄屏 320×568
  await metrics(320, 568, false);
  await sleep(800);
  s = await state();
  hud = await hudAudit();
  const narrowCanvas = await evaluate('[document.querySelector("#game").width, document.querySelector("#game").height]');
  check('切换到 320×568 后世界与画布重排', s.W === 320 && s.H === 568 && narrowCanvas[0] === 640 && narrowCanvas[1] === 1136, `canvas=${narrowCanvas.join('×')}`);
  check('320×568 下 HUD 不重叠且不出界', !hud.overlap && hud.inView, JSON.stringify(hud));

  // 7. 无错误日志
  check('全程无 JS 异常 / console.error', cdp.logs.length === 0, cdp.logs.map((l) => l.type + ': ' + l.text).join(' | '));

  exitCode = failed === 0 ? 0 : 1;
  console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'}  (${results.length} checks)`);
} catch (err) {
  console.error('FAILED TO RUN:', err.message);
  if (cdp && cdp.logs.length) console.error('page logs:', JSON.stringify(cdp.logs));
  exitCode = 1;
} finally {
  try { if (cdp) cdp.close(); } catch (_) {}
  try { chrome.kill('SIGKILL'); } catch (_) {}
  await sleep(200);
  try { rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  process.exit(exitCode);
}
