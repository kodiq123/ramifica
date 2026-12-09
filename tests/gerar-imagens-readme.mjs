// Gera as imagens do README (docs/*.png), incluindo a animação (APNG) da apresentação.
// Uso: node tests/gerar-imagens-readme.mjs
import { launch, sleep, FILE, SCR } from './cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
fs.mkdirSync(DOCS, { recursive: true });

async function shot(b, file, scale = 1, w = 1600, h = 900) {
  const r = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale } });
  const buf = Buffer.from(r.data, 'base64');
  if (file) fs.writeFileSync(path.join(DOCS, file), buf);
  return buf;
}

/* ---------- APNG: junta PNGs do mesmo tamanho num PNG animado ---------- */
function chunks(png) {
  const out = []; let o = 8;
  while (o < png.length) { const len = png.readUInt32BE(o), type = png.toString('latin1', o + 4, o + 8); out.push({ type, data: png.subarray(o + 8, o + 8 + len) }); o += 12 + len; }
  return out;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
  return Buffer.concat([len, td, crc]);
}
function apng(frames) {   // frames: [{png, delay(ms)}]
  const first = chunks(frames[0].png), ihdr = first.find(c => c.type === 'IHDR').data;
  const w = ihdr.readUInt32BE(0), h = ihdr.readUInt32BE(4);
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)];
  const actl = Buffer.alloc(8); actl.writeUInt32BE(frames.length, 0); actl.writeUInt32BE(0, 4); parts.push(chunk('acTL', actl));
  let seq = 0;
  frames.forEach((f, i) => {
    const cs = chunks(f.png);
    if (!cs.find(c => c.type === 'IHDR').data.equals(ihdr)) throw new Error('quadros com formatos diferentes');
    const fc = Buffer.alloc(26);
    fc.writeUInt32BE(seq++, 0); fc.writeUInt32BE(w, 4); fc.writeUInt32BE(h, 8); fc.writeUInt32BE(0, 12); fc.writeUInt32BE(0, 16);
    fc.writeUInt16BE(Math.max(20, Math.round(f.delay)), 20); fc.writeUInt16BE(1000, 22); fc[24] = 0; fc[25] = 0;
    parts.push(chunk('fcTL', fc));
    for (const c of cs.filter(c => c.type === 'IDAT')) {
      if (i === 0) parts.push(chunk('IDAT', c.data));
      else { const s = Buffer.alloc(4); s.writeUInt32BE(seq++); parts.push(chunk('fdAT', Buffer.concat([s, c.data]))); }
    }
  });
  parts.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

const b = await launch({ fresh: true, profile: 'docs' });

/* tela inicial */
await b.goto(FILE.replace('?semInicio', '')); await sleep(3200);
await shot(b, 'inicio.png');

/* mapa */
await b.goto(); await b.ev(`document.querySelector('#bannerOk')?.click()`); await sleep(300);
await shot(b, 'mapa.png');

/* caneta: mostra um ramo desenhado com escrita */
await b.ev(`const A=window.__ramifica; const n=A.M.root.children.find(c=>c.ink); n.collapsed=false; A.render({animate:false, focus:'all'}); A.setPen(true);`); await sleep(2900);
await shot(b, 'caneta.png');
await b.ev(`window.__ramifica.setPen(false)`);

/* bloco de escrita à mão */
await b.ev(`const A=window.__ramifica; A.openInkPad(A.M.root.children.find(c=>c.ink).id)`); await sleep(400);
await shot(b, 'escrita.png');
await b.key('Escape', { wait: 300 });

/* edição com painel */
await b.ev(`document.querySelector('#bExpand').click()`); await sleep(700);
await b.ev(`const A=window.__ramifica; const n=A.M.root.children[1]; A.render({focus:{node:n.id}}); await new Promise(r=>setTimeout(r,500)); const el=A.els.get(n.children[2].id).el; el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));`);
await sleep(600);
await shot(b, 'edicao.png');

/* apresentação animada */
await b.ev(`document.querySelector('#bCollapse').click()`); await sleep(500);
await b.key('p', { wait: 900 });
await b.ev(`document.querySelector('#presHint').hidden=true; document.body.classList.add('idle')`);
const frames = [];
const S = 0.5;   // 800x450
const hold = async ms => { frames.push({ png: await shot(b, null, S), delay: ms }); await sleep(Math.min(ms, 300)); };
const film = async (ms) => {
  const t0 = Date.now(); let last = Date.now(), png = await shot(b, null, S);
  while (Date.now() - t0 < ms) { const nx = await shot(b, null, S); const now = Date.now(); frames.push({ png, delay: now - last }); png = nx; last = now; }
  frames.push({ png, delay: 60 });
};
await hold(1400);
for (const step of [2300, 1300, 1100, 1100]) {
  await b.ev(`window.__ramifica.presNext()`);
  await film(step);
  frames[frames.length - 1].delay = 1100;
}
await b.ev(`window.__ramifica.exitPresent()`);
const anim = apng(frames);
fs.writeFileSync(path.join(DOCS, 'demo.png'), anim);
console.log('quadros:', frames.length, 'tamanho:', Math.round(anim.length / 1024) + ' KB');

/* banner */
const banner = path.join(SCR, 'banner.html');
fs.writeFileSync(banner, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{margin:0;width:1280px;height:640px;overflow:hidden;background:#0d0d0d;font-family:Inter,"Segoe UI",sans-serif;color:#fff;position:relative}
.g{position:absolute;border-radius:50%;filter:blur(110px)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px);background-size:24px 24px}
.l{position:absolute;left:84px;top:150px;width:520px}
.brand{display:flex;align-items:center;gap:16px;font-size:46px;font-weight:850;letter-spacing:-.01em;margin-bottom:26px}
h1{font-size:44px;line-height:1.08;margin:0 0 20px;font-weight:850;letter-spacing:-.02em}
h1 span{background:linear-gradient(90deg,#ffd23f,#ff7f6e 45%,#a66bff);-webkit-background-clip:text;color:transparent}
p{font-size:20px;color:#a3a3a3;margin:0;line-height:1.5}
.shot{position:absolute;left:650px;top:92px;width:760px;border-radius:18px;border:1px solid rgba(255,255,255,.12);box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 80px rgba(166,107,255,.18);transform:perspective(1600px) rotateY(-14deg) rotateX(4deg)}
</style></head><body>
<div class="g" style="width:600px;height:600px;background:#a66bff;opacity:.22;left:-200px;top:-220px"></div>
<div class="g" style="width:520px;height:520px;background:#ff4d5e;opacity:.15;right:-120px;bottom:-260px"></div>
<div class="g" style="width:420px;height:420px;background:#22c9b7;opacity:.12;left:380px;bottom:-300px"></div>
<div class="dots"></div>
<div class="l"><div class="brand"><img src="${pathToFileURL(path.join(ROOT, 'app-icon.png')).href}" width="64" height="64">Ramifica</div>
<h1>Ideias que se abrem <span>enquanto você explica.</span></h1>
<p>Mapas mentais para apresentar e gravar vídeos.<br>Grátis, sem internet, para Windows.</p></div>
<img class="shot" src="${pathToFileURL(path.join(DOCS, 'caneta.png')).href}">
</body></html>`);
await b.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 640, deviceScaleFactor: 1, mobile: false });
await b.goto(pathToFileURL(banner).href); await sleep(600);
await shot(b, 'banner.png', 1, 1280, 640);
await b.close();
for (const f of fs.readdirSync(DOCS)) console.log(f, Math.round(fs.statSync(path.join(DOCS, f)).size / 1024) + ' KB');
