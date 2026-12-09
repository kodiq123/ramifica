import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SCR = path.join(HERE, '.tmp');
fs.mkdirSync(SCR, { recursive: true });
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
export const FILE = pathToFileURL(path.join(HERE, '..', 'src', 'index.html')).href + '?semInicio';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export { sleep };

export async function launch({ profile = 'profile', port = 9333, fresh = false } = {}) {
  const prof = path.join(SCR, profile);
  if (fresh) fs.rmSync(prof, { recursive: true, force: true });
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--window-size=1600,900', '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 150; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break; } catch (e) { } await sleep(200); }
  if (!targets) throw new Error('o navegador não abriu a tempo');
  const t = targets.find(t => t.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(); const logs = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
    else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: path.join(SCR, 'downloads').replace(/\//g, '\\') }).catch(e => console.log('dl', e.message));
  const api = {
    send, logs, proc,
    async goto(url = FILE) { await send('Page.navigate', { url }); await api.ready(url); },
    async ready(url = FILE) { if (url !== FILE) return sleep(1200); const t = Date.now(); for (let i = 0; i < 100; i++) { await sleep(100); try { const r = await send('Runtime.evaluate', { expression: '!!(window.__ramifica && window.__ramifica.M && document.querySelector(".node"))', returnByValue: true }); if (r.result.value) { api.bootMs = Date.now() - t; await sleep(300); return; } } catch (e) { } } throw new Error('o app não carregou'); },
    async reload() { await send('Page.reload'); await sleep(200); await api.ready(); },
    async ev(expr) {
      const r = await send('Runtime.evaluate', { expression: `(async()=>{ ${expr} })()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SCR, name + '.png'), Buffer.from(r.data, 'base64')); },
    async key(key, opts = {}) {
      const map = { Tab: 9, Enter: 13, Escape: 27, Delete: 46, Backspace: 8, ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40, F2: 113, ' ': 32 };
      const code = map[key] || key.toUpperCase().charCodeAt(0);
      const mods = (opts.ctrl ? 2 : 0) | (opts.shift ? 8 : 0);
      const text = key.length === 1 && !opts.ctrl ? key : (key === 'Enter' ? '\r' : undefined);
      await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, windowsVirtualKeyCode: code, modifiers: mods, text, code: key.length === 1 ? 'Key' + key.toUpperCase() : key });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code, modifiers: mods });
      await sleep(opts.wait ?? 80);
    },
    async type(text) { await send('Input.insertText', { text }); await sleep(60); },
    async mouse(type, x, y, opts = {}) { await send('Input.dispatchMouseEvent', { type, x, y, button: opts.button || 'left', clickCount: opts.clickCount || 1, buttons: type === 'mouseReleased' ? 0 : 1, deltaX: opts.dx || 0, deltaY: opts.dy || 0 }); },
    async click(x, y, n = 1) { for (let i = 1; i <= n; i++) { await api.mouse('mousePressed', x, y, { clickCount: i }); await api.mouse('mouseReleased', x, y, { clickCount: i }); } await sleep(80); },
    async drag(x1, y1, x2, y2, steps = 12) {
      await api.mouse('mousePressed', x1, y1);
      for (let i = 1; i <= steps; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps, button: 'left', buttons: 1 }); await sleep(16); }
      await api.mouse('mouseReleased', x2, y2); await sleep(80);
    },
    async wheel(x, y, dy) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }); await sleep(50); },
    async close() { try { await send('Browser.close'); } catch (e) { } proc.kill(); await sleep(500); },
  };
  return api;
}
