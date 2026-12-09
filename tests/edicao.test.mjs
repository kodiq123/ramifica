import { launch, sleep, SCR } from './cdp.mjs';
import fs from 'node:fs';
const b = await launch({ fresh: true });
await b.goto(); console.log('tempo de abertura (ms):', b.bootMs);
const H = `const A=window.__ramifica;
const rect=id=>{const r=A.els.get(id).el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2}};
const overlaps=()=>{const L=[...A.els.values()].filter(r=>!r.dying).map(r=>({id:r.id,x:r.tx,y:r.ty,w:r.w,h:r.h}));let o=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],c=L[j];if(a.x<c.x+c.w&&c.x<a.x+a.w&&a.y<c.y+c.h&&c.y<a.y+a.h)o.push(a.id+'/'+c.id)}return o};
const find=t=>{let f=null;(function rec(n){if(n.text.replace(/<[^>]+>/g,'').includes(t))f=f||n;n.children.forEach(rec)})(A.M.root);return f};
const count=()=>{let c=0;(function rec(n){c++;n.children.forEach(rec)})(A.M.root);return c};`;
globalThis.FALHAS = 0;
const ok = (name, cond, extra = '') => (cond || globalThis.FALHAS++, console.log((cond ? 'OK   ' : 'FALHA') + ' ' + name + (extra ? ' ' + JSON.stringify(extra) : '')));
await b.ev(`document.querySelector('#bannerOk')?.click()`);

// --- edição
const root = await b.ev(H + `return rect(A.M.root.id)`);
await b.click(root.cx, root.y + root.h - 20);
ok('seleciona raiz', await b.ev(H + `return A.S.sel===A.M.root.id`));
const c0 = await b.ev(H + `return count()`);
await b.key('Tab', { wait: 500 });
ok('Tab inicia edição', await b.ev(H + `return !!A.S.editing`));
await b.type('Teste A'); await b.key('Enter', { wait: 500 });
ok('texto salvo', await b.ev(H + `return !!find('Teste A')`));
await b.key('Enter', { wait: 500 }); await b.type('Teste B'); await b.key('Tab', { wait: 500 }); await b.type('Filho de B'); await b.key('Escape', { wait: 500 });
ok('irmão + filho', await b.ev(H + `const n=find('Teste B');return n&&n.children.length===1&&count()===${c0}+3`), await b.ev(H + `return count()`));
await b.key('Tab', { wait: 400 }); await b.key('Escape', { wait: 400 });
ok('tópico novo vazio é descartado', await b.ev(H + `return count()===${c0}+3`));
await b.key('z', { ctrl: true, wait: 500 });
ok('Ctrl+Z desfaz filho', await b.ev(H + `return count()===${c0}+2`), await b.ev(H + `return count()`));
await b.key('y', { ctrl: true, wait: 500 });
ok('Ctrl+Y refaz', await b.ev(H + `return count()===${c0}+3`));
// F2 + negrito + marca
await b.ev(H + `const n=find('Teste A'); document.querySelector('[data-id="'+n.id+'"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));`);
await b.key('F2', { wait: 300 }); await b.key('a', { ctrl: true, wait: 100 });
await b.key('b', { ctrl: true, wait: 300 });
await b.key('Enter', { wait: 400 });
ok('negrito', await b.ev(H + `return find('Teste A').text`) === '<b>Teste A</b>', await b.ev(H + `return find('Teste A').text`));
await b.key('F2', { wait: 300 }); await b.key('a', { ctrl: true, wait: 100 });
await b.key('m', { ctrl: true, wait: 300 });
await b.key('Enter', { wait: 400 });
ok('marca-texto', /<mark>/.test(await b.ev(H + `return find('Teste A').text`)), await b.ev(H + `return find('Teste A').text`));
// duplo clique edita
const ta = await b.ev(H + `return rect(find('Teste A').id)`);
await b.click(ta.cx, ta.cy, 2); await sleep(300);
ok('duplo clique edita', await b.ev(H + `return A.S.editing===find('Teste A').id`));
await b.type(' editado'); await b.key('Enter', { wait: 400 });
ok('texto editado', await b.ev(H + `return find('Teste A')?.text.includes('editado')`), await b.ev(H + `return find('Teste A')?.text`));
ok('sem sobreposição', (await b.ev(H + `return overlaps()`)).length === 0);
// apagar
await b.ev(H + `const n=find('Filho de B'); document.querySelector('[data-id="'+n.id+'"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));`);
await b.key('Delete', { wait: 500 });
ok('Delete apaga', await b.ev(H + `return !find('Filho de B')`));
await b.key('z', { ctrl: true, wait: 500 });
ok('desfaz apagar', await b.ev(H + `return !!find('Filho de B')`));
// arrastar tópico "Teste A" para dentro de "Teste B"
await sleep(300);
const ra = await b.ev(H + `return rect(find('Teste A').id)`), rb = await b.ev(H + `return rect(find('Teste B').id)`);
await b.drag(ra.cx, ra.cy, rb.cx, rb.cy);
await sleep(600);
ok('arrastar muda o pai', await b.ev(H + `return find('Teste B').children.some(c=>c.text.includes('Teste A'))`));
await b.shot('10-edicao');
// --- imagem por Ctrl+V (imagem enorme)
await b.ev(H + `const n=find('Teste B'); A.S.sel=n.id;
  const c=document.createElement('canvas');c.width=4000;c.height=3000;const g=c.getContext('2d');g.fillStyle='#4a8';g.fillRect(0,0,4000,3000);g.fillStyle='#fff';g.font='400px sans-serif';g.fillText('Teste',800,1600);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'grande.png',{type:'image/png'}));
  window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}));`);
await sleep(1500);
const imgInfo = await b.ev(H + `const n=find('Teste B');const im=A.M.images[n.images[0]];return im&&{w:im.w,h:im.h,kb:Math.round(im.data.length/1024)}`);
ok('imagem colada e reduzida', imgInfo && imgInfo.w <= 1600, imgInfo);
// segunda e terceira imagem
await b.ev(H + `const n=find('Teste B'); for(const col of ['#a48','#48a']){const c=document.createElement('canvas');c.width=800;c.height=500;const g=c.getContext('2d');g.fillStyle=col;g.fillRect(0,0,800,500);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));const dt=new DataTransfer();dt.items.add(new File([blob],'x.png',{type:'image/png'}));window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt}));await new Promise(r=>setTimeout(r,500));}`);
await sleep(800);
ok('3 imagens', await b.ev(H + `return find('Teste B').images.length`) === 3);
ok('sem sobreposição com imagens', (await b.ev(H + `return overlaps()`)).length === 0);
// lightbox
const pic = await b.ev(H + `const r=A.els.get(find('Teste B').id).el.querySelector('.pic').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}`);
await b.click(pic.x, pic.y); await sleep(300);
ok('lightbox abre', await b.ev(`return !!document.querySelector('#lb')`));
ok('contador 1/3', await b.ev(`return document.querySelector('#lb .cnt').textContent`) === '1/3');
await b.key('ArrowRight', { wait: 200 });
ok('seta avança 2/3', await b.ev(`return document.querySelector('#lb .cnt').textContent`) === '2/3');
await b.wheel(800, 450, -300);
ok('zoom na imagem', await b.ev(`return document.querySelector('#lb img').style.transform.includes('scale(1.')`), await b.ev(`return document.querySelector('#lb img').style.transform`));
await b.shot('11-lightbox');
await b.key('Escape', { wait: 200 });
ok('Esc fecha lightbox', await b.ev(`return !document.querySelector('#lb')`));
// links
await b.ev(H + `document.querySelector('#bExpand').click()`); await sleep(700);
await b.key('Escape', { wait: 200 }); await b.ev(H + `A.render({focus:{node:find('Leituras').id}})`); await sleep(1000);
const lk = await b.ev(H + `const r=A.els.get(find('Leituras').id).el.querySelector('.lnk').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,t:A.els.get(find('Leituras').id).el.querySelector('.lnk').textContent}`);
ok('contador de links', lk.t === '3 links', lk.t);
await b.click(lk.x, lk.y); await sleep(200);
ok('lista de links', await b.ev(`return document.querySelectorAll('#linkPop a[target=_blank]').length`) === 3);
await b.shot('12-links');
// zoom com roda na posição do cursor
const before = await b.ev(H + `return {...A.S.cam}`);
await b.wheel(400, 300, -200);
const after = await b.ev(H + `return {...A.S.cam}`);
const wx0 = (400 - before.x) / before.s, wx1 = (400 - after.x) / after.s;
ok('zoom no cursor', after.s > before.s && Math.abs(wx0 - wx1) < 0.5, { before, after });
// arrastar fundo
await b.drag(100, 500, 300, 600);
const pan = await b.ev(H + `return {...A.S.cam}`);
ok('arrastar fundo move', Math.abs(pan.x - after.x - 200) < 2 && Math.abs(pan.y - after.y - 100) < 2);
console.log('logs', b.logs);
await b.close();
if (globalThis.FALHAS) { console.log(globalThis.FALHAS + ' falha(s)'); process.exit(1); }
