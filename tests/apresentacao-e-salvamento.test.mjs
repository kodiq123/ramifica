import { launch, sleep, SCR } from './cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
fs.rmSync(path.join(SCR, 'downloads'), { recursive: true, force: true });
const b = await launch({ fresh: true });
await b.goto(); console.log('tempo de abertura (ms):', b.bootMs);
const H = `const A=window.__ramifica;
const overlaps=()=>{const L=[...A.els.values()].filter(r=>!r.dying).map(r=>({id:r.id,x:r.tx,y:r.ty,w:r.w,h:r.h}));let o=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],c=L[j];if(a.x<c.x+c.w&&c.x<a.x+a.w&&a.y<c.y+c.h&&c.y<a.y+a.h)o.push(a.id+'/'+c.id)}return o};
const find=t=>{let f=null;(function rec(n){if(n.text.replace(/<[^>]+>/g,'').includes(t))f=f||n;n.children.forEach(rec)})(A.M.root);return f};
const count=()=>{let c=0;(function rec(n){c++;n.children.forEach(rec)})(A.M.root);return c};
const onScreen=id=>{const r=A.els.get(id).el.getBoundingClientRect();return r.left>=-2&&r.top>=-2&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2};`;
globalThis.FALHAS = 0;
const ok = (name, cond, extra = '') => (cond || globalThis.FALHAS++, console.log((cond ? 'OK   ' : 'FALHA') + ' ' + name + (extra !== '' ? ' ' + JSON.stringify(extra) : '')));

// --- apresentação
await b.key('p', { wait: 700 });
ok('modo apresentação', await b.ev(`return document.body.classList.contains('present') && getComputedStyle(document.querySelector('#topbar')).display==='none'`));
ok('começa fechado', await b.ev(H + `return A.M.root.collapsed && A.els.size===1`), await b.ev(H + `return A.els.size`));
await b.shot('20-apres-inicio');
await b.key('ArrowRight', { wait: 600 });
ok('passo 1 abre ramos principais', await b.ev(H + `return !A.M.root.collapsed && A.els.size===A.M.root.children.length+1`));
await b.key(' ', { wait: 600 });
ok('passo 2 abre "Os ciclos do sono"', await b.ev(H + `return !A.M.root.children[0].collapsed`));
ok('filhos na tela', await b.ev(H + `return A.M.root.children[0].children.every(c=>onScreen(c.id))`));
await b.shot('21-apres-passo2');
for (let i = 0; i < 3; i++) await b.key('ArrowRight', { wait: 550 });
await b.shot('22-apres-passo5');
ok('sem sobreposição na apresentação', (await b.ev(H + `return overlaps()`)).length === 0);
const st = await b.ev(H + `return A.S.step`);
await b.key('ArrowLeft', { wait: 600 });
ok('seta esquerda volta', await b.ev(H + `return A.S.step`) === st - 1);
// clique no botão continua funcionando
const tg = await b.ev(H + `const n=A.M.root.children[2];const r=A.els.get(n.id).tog.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:n.id}`);
await b.click(tg.x, tg.y); await sleep(600);
ok('clique abre ramo na apresentação', await b.ev(H + `return !A.M.root.children[2].collapsed`));
// anda até o fim
for (let i = 0; i < 30; i++) await b.key('ArrowRight', { wait: 80 });
await sleep(600);
ok('fim: tudo aberto', await b.ev(H + `return count()===A.els.size`), await b.ev(H + `return [count(),A.els.size]`));
await b.shot('23-apres-fim');
await b.key('Escape', { wait: 600 });
ok('Esc sai', await b.ev(`return document.body.classList.contains('edit')`));

// --- recarregar sem perder nada
await b.ev(H + `A.M.root.children[0].text='Editado antes de recarregar'; A.render(); document.querySelector('#bUndo'); `);
await b.ev(H + `A.S.sel=A.M.root.id;`);
await b.key('Tab', { wait: 400 }); await b.type('Persistente 123'); await b.key('Enter', { wait: 300 });
await sleep(800);
await b.reload(); await sleep(500);
ok('recarregar mantém tópico novo', await b.ev(H + `return !!find('Persistente 123')`));
ok('recarregar mantém imagens', await b.ev(H + `return Object.keys(A.M.images).length>=6 && !!document.querySelector('.cover')`));

// --- salvar cópia
await b.ev(`document.querySelector('#bExport').click()`); await sleep(1500);
const dl = fs.existsSync(path.join(SCR, 'downloads')) ? fs.readdirSync(path.join(SCR, 'downloads')).filter(f => f.endsWith('.ramifica.json')) : [];
ok('arquivo baixado', dl.length === 1 && dl[0].endsWith('.ramifica.json'), dl);
const file = path.join(SCR, 'downloads', dl[0]);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
ok('cópia contém imagens', Object.keys(data.mapa.images).length >= 6, Math.round(fs.statSync(file).size / 1024) + ' KB');

// --- lista de mapas: novo, renomear, duplicar, apagar
await b.ev(`document.querySelector('#bMaps').click()`); await sleep(400);
await b.ev(`document.querySelector('#home [data-a=new]').click()`); await sleep(300);
await b.ev(`document.querySelector('#dlgInp').value='Mapa Teste'; document.querySelector('.dlg .btn.primary').click()`); await sleep(800);
ok('novo mapa criado e aberto', await b.ev(H + `return A.M.name==='Mapa Teste' && count()===1`));
await b.ev(`document.querySelector('#bMaps').click()`); await sleep(500);
ok('lista com 2 mapas', await b.ev(`return document.querySelectorAll('.card[data-id]').length`) === 2);
await b.ev(`[...document.querySelectorAll('.card[data-id]')].find(x=>x.textContent.includes('Mapa Teste')).querySelector('[data-a=dup]').click()`); await sleep(600);
ok('duplicar', await b.ev(`return document.querySelectorAll('.card[data-id]').length`) === 3);
await b.ev(`[...document.querySelectorAll('.card[data-id]')].find(x=>x.textContent.includes('(cópia)')).querySelector('[data-a=rename]').click()`); await sleep(300);
await b.ev(`document.querySelector('#dlgInp').value='Renomeado'; document.querySelector('.dlg .btn.primary').click()`); await sleep(600);
ok('renomear', await b.ev(`return [...document.querySelectorAll('.card[data-id] .n')].some(x=>x.textContent==='Renomeado')`));
await b.ev(`[...document.querySelectorAll('.card[data-id]')].find(x=>x.textContent.includes('Renomeado')).querySelector('[data-a=del]').click()`); await sleep(300);
ok('pede confirmação', await b.ev(`return !!document.querySelector('.dlg .btn.danger')`));
await b.shot('30-confirmar');
await b.ev(`document.querySelector('.dlg .btn.danger').click()`); await sleep(600);
ok('apagado', await b.ev(`return document.querySelectorAll('.card[data-id]').length`) === 2);
await b.ev(`document.querySelector('#home [data-a=close]').click()`); await sleep(200);

// --- abrir cópia (no mapa vazio atual)
const doc = await b.send('DOM.getDocument');
const q = await b.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#fileMap' });
await b.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [file.replace(/\//g, '\\')] });
await sleep(800);
ok('pergunta o que fazer com cópia existente', await b.ev(`return !!document.querySelector('.dlg')`));
await b.ev(`[...document.querySelectorAll('.dlg .btn')].find(x=>x.textContent.includes('novo')).click()`); await sleep(1200);
ok('cópia restaurada com tudo', await b.ev(H + `return A.M.name.includes('restaurado') && !!find('Persistente 123') && Object.keys(A.M.images).length>=6`), await b.ev(H + `return A.M.name`));

// --- 100 tópicos via colar roteiro
let txt = 'Mapa com muitos tópicos\n';
let n = 1;
for (let i = 1; i <= 6; i++) { txt += `\tRamo principal número ${i} com um título razoavelmente longo\n`; n++;
  for (let j = 1; j <= 4; j++) { txt += `\t\tSubtópico ${i}.${j} ${j % 2 ? 'com texto um pouco maior para testar a quebra automática de linha no mapa' : '**curto**'}\n`; n++;
    for (let k = 1; k <= 3; k++) { txt += `\t\t\t${k === 1 ? '[FALSO] ' : ''}Item ${i}.${j}.${k}\n`; n++; } } }
console.log('tópicos no roteiro:', n);
await b.ev(`document.querySelector('#bScript').click()`); await sleep(300);
await b.ev(`document.querySelector('#scr').value=${JSON.stringify(txt)}; document.querySelector('input[value=replace]').checked=true; document.querySelector('.dlg .btn.primary').click()`);
await sleep(900);
const t0 = await b.ev(H + `const t=performance.now(); document.querySelector('#bExpand').click(); return performance.now()-t`);
await sleep(700);
ok(`${n} tópicos visíveis`, await b.ev(H + `return A.els.size`) === n, await b.ev(H + `return A.els.size`));
ok('100+ sem sobreposição', (await b.ev(H + `return overlaps()`)).length === 0);
console.log('tempo do expandir tudo (ms):', Math.round(t0));
await b.shot('40-cem-topicos');
// tempo médio de quadro durante animação
const fps = await b.ev(H + `document.querySelector('#bCollapse').click(); await new Promise(r=>setTimeout(r,600)); let f=0;const t=performance.now(); document.querySelector('#bExpand').click(); await new Promise(r=>{(function loop(){f++; if(performance.now()-t<420) requestAnimationFrame(loop); else r()})()}); return Math.round(f/((performance.now()-t)/1000))`);
console.log('quadros por segundo na animação (headless):', fps);
await b.key('p', { wait: 600 });
for (let i = 0; i < 4; i++) await b.key('ArrowRight', { wait: 550 });
ok('apresentação com 100 tópicos sem sobreposição', (await b.ev(H + `return overlaps()`)).length === 0);
await b.shot('41-cem-apres');
await b.key('Escape', { wait: 300 });
await sleep(800);
await b.reload(); await sleep(500);
ok('100 tópicos persistem', await b.ev(H + `return count()`) === n);
console.log('logs', b.logs);
await b.close();
if (globalThis.FALHAS) { console.log(globalThis.FALHAS + ' falha(s)'); process.exit(1); }
