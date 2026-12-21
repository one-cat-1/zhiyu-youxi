// 极简 CDP 测试工具：不依赖第三方包，用 Node 24 内置 WebSocket 驱动无头 Edge
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export async function startServer() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    if (p === '/') p = '/index.html';
    const fp = path.join(ROOT, p);
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/index.html` };
}

export async function launchPage(debugPort = 9333) {
  const profile = path.join(fs.realpathSync(process.env.TEMP || '/tmp'), `wmrs-edge-${debugPort}`);
  fs.rmSync(profile, { recursive: true, force: true });
  const proc = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*', `--user-data-dir=${profile}`,
    '--window-size=1440,900', '--force-device-scale-factor=1', '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--disable-sync', '--disable-component-update', '--disable-crash-reporter', '--disable-breakpad', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', 'about:blank'
  ], { stdio: 'ignore' });
  let info = null;
  for (let i = 0; i < 80; i++) {
    await sleep(150);
    try {
      const r = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const list = await r.json();
      info = list.find(x => x.type === 'page');
      if (info) break;
    } catch (e) { /* waiting */ }
  }
  if (!info) throw new Error('Edge DevTools endpoint did not start');
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const logs = [];
  const errors = [];
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id) {
      const p = pending.get(msg.id); if (!p) return; pending.delete(msg.id);
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error))); else p.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(d.exception ? `${d.exception.description || d.exception.value} @${d.url || ''}:${d.lineNumber}` : d.text);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' ');
      logs.push(`${msg.params.type}: ${text}`);
      if (msg.params.type === 'error') errors.push(text);
    } else if (msg.method === 'Log.entryAdded') {
      if (msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const page = {
    proc, send, logs, errors,
    async goto(url) {
      const loaded = new Promise(resolve => { const h = ev => { const m = JSON.parse(ev.data); if (m.method === 'Page.loadEventFired') { ws.removeEventListener('message', h); resolve(); } }; ws.addEventListener('message', h); });
      await send('Page.navigate', { url }); await loaded; await sleep(400);
    },
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
      return r.result ? r.result.value : undefined;
    },
    async clickAction(action) {
      return page.eval(`(()=>{const el=document.querySelector('[data-action="${action}"]'); if(!el) return false; el.click(); return true;})()`);
    },
    async click(selector) {
      return page.eval(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.click(); return true;})()`);
    },
    async realClick(selector) {
      const r = await page.eval(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return null; const b=el.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2};})()`);
      if (!r) throw new Error('realClick selector not found: ' + selector);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
    },
    async key(code, key, opts = {}) {
      const vk = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyE: 69, KeyF: 70, KeyC: 67, KeyM: 77, KeyQ: 81, KeyR: 82, KeyB: 66, KeyI: 73, KeyT: 84, KeyK: 75, Tab: 9, Escape: 27, Enter: 13, Space: 32, ShiftLeft: 16, Backspace: 8, Digit1: 49, Digit2: 50, Digit3: 51, Digit4: 52, Digit5: 53, Digit7: 55, Digit8: 56, Digit9: 57, Numpad1: 97, Numpad2: 98, Numpad3: 99 }[code] || 0;
      const modifiers = (opts.modifiers || 0);
      await send('Input.dispatchKeyEvent', { type: opts.up ? 'keyUp' : 'rawKeyDown', windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, code, key: key || code, modifiers });
      if (!opts.up && !opts.noChar) await send('Input.dispatchKeyEvent', { type: 'char', text: opts.text || '', unmodifiedText: opts.text || '', windowsVirtualKeyCode: vk, code, key: key || code });
    },
    async press(code, key, opts = {}) { await page.key(code, key, opts); await sleep(40); await page.key(code, key, { ...opts, up: true }); },
    async screenshot(name) {
      const dir = path.join(ROOT, 'tests', 'shots'); fs.mkdirSync(dir, { recursive: true });
      const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      const fp = path.join(dir, name.endsWith('.png') ? name : name + '.png');
      fs.writeFileSync(fp, Buffer.from(r.data, 'base64'));
      return fp;
    },
    async close() { try { ws.close(); } catch (e) { /* ignore */ } try { proc.kill(); } catch (e) { /* ignore */ } }
  };
  return page;
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
