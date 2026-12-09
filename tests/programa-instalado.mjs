// Testa o programa instalado (WebView2) via protocolo de depuração.
// Uso: node tests/programa-instalado.mjs "%LOCALAPPDATA%/Ramifica/ramifica.exe"
// Atenção: cria mapas de teste nos dados do programa (faça backup da pasta %LOCALAPPDATA%/app.ramifica.mapas antes).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const EXE = process.argv[2];
const PORT = 9444;

async function start() {
  const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` };
  const proc = spawn(EXE, [], { env, detached: true, stdio: 'ignore' });
  let page;
  for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); page = t.find(x => x.type === 'page'); if (page) break; } catch (e) { } await sleep(250); }
  if (!page) throw new Error('app não abriu');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(); const logs = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map(a => a.value ?? a.description).join(' ')); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable');
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: `(async()=>{ ${expr} })()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  for (let i = 0; i < 50; i++) { if (await ev(`return !!(window.__ramifica && window.__ramifica.M)`).catch(() => false)) break; await sleep(200); }
  await sleep(600);
  const home = await ev(`return !!document.querySelector('#home')`);
  await ev(`window.__ramifica.closeHome()`);
  const shot = async f => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); };
  return { home, proc, ev, logs, shot, close: async () => { try { await ev(`window.__TAURI__.window.getCurrentWindow().close()`); } catch (e) { } await sleep(1500); try { process.kill(proc.pid); } catch (e) { } await sleep(500); } };
}
const ok = (n, c, x = '') => console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (x !== '' ? ' ' + JSON.stringify(x) : ''));

const tmp = path.resolve('tests/.tmp/copia-app.ramifica.json').replace(/\//g, '\\');
let a = await start();
ok('tela inicial aparece ao abrir o programa', a.home);
ok('roda como programa (Tauri)', await a.ev(`return !!window.__TAURI__ && !!window.__TAURI__.core`));
ok('mapa carregado', await a.ev(`return window.__ramifica.M.name`), await a.ev(`return window.__ramifica.M.name`));
ok('APIs de diálogo, links e janela disponíveis', await a.ev(`const T=window.__TAURI__; return typeof T.dialog?.save==='function' && typeof T.dialog?.open==='function' && typeof T.opener?.openUrl==='function' && typeof T.window?.getCurrentWindow==='function'`));
ok('aviso de armazenamento é o do programa', await a.ev(`return document.querySelector('#banner').hidden && STORAGE_WARN.includes('neste computador')`).catch(() => null) ?? await a.ev(`return document.querySelector('#banner').hidden`));
await a.shot('tests/.tmp/app-1.png');
// gravar e ler arquivo pelo Rust
const wrote = await a.ev(`const A=window.__ramifica; const m=A.M; const data=JSON.stringify({formato:'ramifica-mapa',versao:2,mapa:{id:m.id,name:m.name,created:m.created,updated:m.updated,root:m.root,images:m.images}}); await window.__TAURI__.core.invoke('gravar_arquivo',{caminho:${JSON.stringify(tmp)},conteudo:data}); return data.length`);
ok('salvar cópia grava arquivo no disco', fs.existsSync(tmp) && fs.readFileSync(tmp, 'utf8').length === wrote);
const read = await a.ev(`return (await window.__TAURI__.core.invoke('ler_arquivo',{caminho:${JSON.stringify(tmp)}})).length`);
ok('abrir cópia lê o arquivo', read === wrote);
// tela cheia
await a.ev(`await toggleFullscreen()`).catch(() => a.ev(`document.querySelector('#bFull').click()`)); await sleep(800);
ok('tela cheia liga', await a.ev(`return await window.__TAURI__.window.getCurrentWindow().isFullscreen()`));
await a.ev(`document.querySelector('#bFull').click()`); await sleep(800);
ok('tela cheia desliga', !(await a.ev(`return await window.__TAURI__.window.getCurrentWindow().isFullscreen()`)));
// editar e fechar o programa; reabrir e conferir
await a.ev(`const A=window.__ramifica; A.S.sel=A.M.root.id; window.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true}));`); await sleep(400);
await a.ev(`document.execCommand('insertText',false,'Criado no programa instalado'); window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));`); await sleep(1200);
ok('tópico criado', await a.ev(`return JSON.stringify(window.__ramifica.M.root).includes('Criado no programa instalado')`));
ok('sem erros no console', a.logs.length === 0, a.logs);
await a.close();
a = await start();
ok('após fechar e reabrir, o tópico continua lá', await a.ev(`return JSON.stringify(window.__ramifica.M.root).includes('Criado no programa instalado')`));
ok('após reabrir, imagens continuam lá', await a.ev(`return Object.keys(window.__ramifica.M.images).length>=6 && !!document.querySelector('.cover')`));
// importar a cópia como novo mapa
await a.ev(`importText(await window.__TAURI__.core.invoke('ler_arquivo',{caminho:${JSON.stringify(tmp)}}))`); await sleep(800);
await a.ev(`[...document.querySelectorAll('.dlg .btn')].find(x=>x.textContent.includes('novo')).click()`); await sleep(1200);
ok('cópia restaurada no programa', await a.ev(`return window.__ramifica.M.name.includes('restaurado') && Object.keys(window.__ramifica.M.images).length>=6`));
await a.shot('tests/.tmp/app-2.png');
await a.close();
