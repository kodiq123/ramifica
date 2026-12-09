// Tela inicial, caneta (ramos desenhados), escrita à mão.
import { launch, sleep, SCR, FILE } from './cdp.mjs';
import path from 'node:path';
const b = await launch({ fresh: true, profile: 'caneta' });
globalThis.FALHAS = 0;
const ok = (name, cond, extra = '') => { if (!cond) globalThis.FALHAS++; console.log((cond ? 'OK   ' : 'FALHA') + ' ' + name + (extra !== '' ? ' ' + JSON.stringify(extra) : '')); };
const H = `const A=window.__ramifica;
const rect=id=>{const r=A.els.get(id).el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2,r:r.right}};
const overlaps=()=>{const L=[...A.els.values()].filter(r=>!r.dying).map(r=>({id:r.id,x:r.tx,y:r.ty,w:r.w,h:r.h}));let o=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],c=L[j];if(a.x<c.x+c.w&&c.x<a.x+a.w&&a.y<c.y+c.h&&c.y<a.y+a.h)o.push(a.id+'/'+c.id)}return o};
const count=()=>{let c=0;(function rec(n){c++;n.children.forEach(rec)})(A.M.root);return c};`;
// traço com o mouse (vários pontos, com leve ondulação)
async function stroke(x1, y1, x2, y2, wave = 18, steps = 24) {
  await b.mouse('mousePressed', x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(t * Math.PI * 2) * wave, button: 'left', buttons: 1 });
  }
  await b.mouse('mouseReleased', x2, y2); await sleep(150);
}
async function writeOnPad() {
  const p = await b.ev(`const r=document.querySelector('.padarea svg').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}`);
  // "escreve" três traços
  await stroke(p.x + p.w * .2, p.y + p.h * .3, p.x + p.w * .3, p.y + p.h * .7, 10);
  await stroke(p.x + p.w * .35, p.y + p.h * .6, p.x + p.w * .5, p.y + p.h * .4, 25);
  await stroke(p.x + p.w * .55, p.y + p.h * .3, p.x + p.w * .7, p.y + p.h * .65, 15);
}

// ---------- tela inicial
await b.goto(FILE.replace('?semInicio', '')); await sleep(800);
ok('tela inicial aparece ao abrir', await b.ev(`return !!document.querySelector('#home')`));
await sleep(2600);
ok('cartão do mapa com capa', await b.ev(`return document.querySelectorAll('#home .card[data-id]').length===1 && !!document.querySelector('#home .card img')`));
await b.shot('home');
await b.key('Escape', { wait: 300 });
ok('Esc volta ao mapa', await b.ev(`return !document.querySelector('#home')`));
await b.ev(`document.querySelector('#bMaps').click()`); await sleep(500);
ok('botão Meus mapas abre a tela inicial', await b.ev(`return !!document.querySelector('#home')`));
await b.ev(`document.querySelector('#home .card[data-id]').click()`); await sleep(400);
ok('clicar no cartão abre o mapa', await b.ev(`return !document.querySelector('#home')`));

// ---------- exemplo com ramo escrito à mão
ok('exemplo tem ramo principal escrito à mão', await b.ev(H + `return A.M.root.children.some(c=>c.ink && c.line)`));
ok('escrita aparece como vetor', await b.ev(`return document.querySelectorAll('.node .ink path').length > 3`));
ok('linha desenhada aparece', await b.ev(H + `const n=A.M.root.children.find(c=>c.line);return A.els.get(n.id).path.getAttribute('pathLength')==='1'`));
ok('sem sobreposição (com escrita)', (await b.ev(H + `return overlaps()`)).length === 0);

// ---------- caneta: escrever direto no mapa e ligar com uma linha (sem janela)
// câmera fixa: tópico central no ponto (700,450) da tela; o lado esquerdo fica vazio
const cam = async () => { await b.ev(H + `A.S.cam={s:0.8,x:700,y:450}; A.render({animate:false});`); await sleep(100); };
const drafts = () => b.ev(`return document.querySelectorAll('#drafts path').length`);
const newest = async before => b.ev(H + `const ids=new Set(${JSON.stringify(before)}); let f=null; (function rec(n){ if(!ids.has(n.id)) f=f||n; n.children.forEach(rec)})(A.M.root); return f && {id:f.id, ink:f.ink?f.ink.strokes.length:0, line:!!f.line, parent:A.IDX().get(f.id).p.id}`);
const allIds = () => b.ev(H + `const o=[];(function rec(n){o.push(n.id);n.children.forEach(rec)})(A.M.root);return o`);
await b.key('d', { wait: 200 });
ok('D liga a caneta', await b.ev(`return document.body.classList.contains('pen') && !document.querySelector('#penHint').hidden`));
await cam();
let ids = await allIds();
const c0 = ids.length, rootId = await b.ev(H + `return A.M.root.id`);
await stroke(150, 380, 190, 450, 6);
await stroke(205, 440, 260, 395, 10);
await stroke(275, 385, 330, 450, 8);
ok('escrita fica no mapa como rascunho, sem janela', await drafts() === 3 && await b.ev(`return !document.querySelector('.dlg')`) && (await allIds()).length === c0);
await b.key('z', { ctrl: true, wait: 100 });
ok('Ctrl+Z desfaz o último traço da escrita', await drafts() === 2);
await stroke(275, 385, 330, 450, 8);
await b.shot('rascunho');
await stroke(560, 450, 250, 425, 14);         // do tópico central até a escrita
let nn = await newest(ids);
ok('ligar a escrita ao tópico cria o tópico automaticamente', nn && nn.ink === 3 && nn.line && nn.parent === rootId && await drafts() === 0, nn);
ok('nenhuma janela apareceu', await b.ev(`return !document.querySelector('.dlg')`));
ok('sem sobreposição após o novo tópico', (await b.ev(H + `return overlaps()`)).length === 0);
await sleep(500);
const st = await b.ev(H + `const el=A.els.get(${JSON.stringify(nn.id)}).el; const cs=getComputedStyle(el); return {sel:el.classList.contains('sel'), bg:cs.backgroundColor, sh:cs.boxShadow}`);
ok('escrita selecionada sem quadrado em volta', st.sel && st.bg === 'rgba(0, 0, 0, 0)' && st.sh === 'none', st);
await b.shot('caneta-novo');
await b.key('z', { ctrl: true, wait: 500 });
ok('Ctrl+Z remove o tópico escrito (um passo só)', (await allIds()).length === c0);
await b.key('y', { ctrl: true, wait: 500 });
ok('Ctrl+Y traz de volta com a escrita', await b.ev(H + `return !!A.IDX().get(${JSON.stringify(nn.id)})?.n.ink`));

// da escrita até o tópico (sentido contrário)
await cam(); ids = await allIds();
await stroke(150, 600, 200, 660, 6);
await stroke(215, 650, 290, 610, 8);
await stroke(240, 630, 640, 470, 30);         // começa na escrita e termina no tópico central
nn = await newest(ids);
ok('linha da escrita até o tópico também funciona', nn && nn.ink === 2 && nn.parent === rootId && await drafts() === 0, nn);

// linha primeiro, escrita na ponta
await cam(); ids = await allIds();
await stroke(560, 420, 200, 200, 25);
ok('linha sem escrita fica esperando', await drafts() === 1 && (await allIds()).length === ids.length);
await stroke(170, 185, 210, 240, 6);
await stroke(225, 230, 290, 190, 8);
ok('escrita na ponta ainda não virou tópico enquanto escreve', (await allIds()).length === ids.length);
await sleep(2100);
nn = await newest(ids);
ok('ao parar de escrever, vira tópico sozinho', nn && nn.ink === 2 && nn.line && nn.parent === rootId && await drafts() === 0, nn);

// redesenhar a linha de um filho existente
await cam();
const mitos = await b.ev(H + `const n=A.M.root.children.find(c=>c.text.includes('Mitos'));return {id:n.id, r:rect(n.id)}`);
await stroke(600, 450, mitos.r.x + 30, mitos.r.cy, 25);
ok('traçar até um filho redesenha a linha', await b.ev(H + `return !!A.IDX().get(${JSON.stringify(mitos.id)}).n.line`));
// traço curto = clique (seleciona)
await stroke(mitos.r.cx, mitos.r.cy, mitos.r.cx + 4, mitos.r.cy + 2, 0, 2);
ok('traço curto seleciona o tópico', await b.ev(H + `return A.S.sel===${JSON.stringify(mitos.id)}`));

// ao sair da caneta: linha sem escrita e escrita solta são descartadas
await cam(); ids = await allIds();
await stroke(560, 480, 150, 760, 20);
await stroke(420, 120, 470, 160, 5);
ok('dois rascunhos pendentes', await drafts() === 2);
await b.key('Escape', { wait: 300 });
ok('Esc desliga a caneta', await b.ev(`return !document.body.classList.contains('pen')`));
ok('rascunhos sem ligação são descartados', await drafts() === 0 && (await allIds()).length === ids.length);


// W: escrever à mão no tópico selecionado
await b.ev(H + `A.S.sel=${JSON.stringify(mitos.id)};`);
await b.key('w', { wait: 300 });
ok('W abre o bloco de escrita', await b.ev(`return !!document.querySelector('.dlg.pad')`));
await writeOnPad();
await b.ev(`document.querySelector('.dlg.pad [data-p=ok]').click()`); await sleep(600);
ok('escrita aplicada ao tópico existente', await b.ev(H + `return !!A.IDX().get(${JSON.stringify(mitos.id)}).n.ink`));
await b.key('z', { ctrl: true, wait: 400 });
ok('desfazer a escrita', await b.ev(H + `return !A.IDX().get(${JSON.stringify(mitos.id)}).n.ink`));
await b.key('y', { ctrl: true, wait: 400 });
await b.ev(H + `A.S.sel=${JSON.stringify(mitos.id)}; document.querySelector('#bPen'); `);
await b.ev(H + `const el=A.els.get(${JSON.stringify(mitos.id)}).el; el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));`); await sleep(300);
ok('painel mostra a escrita e a linha', await b.ev(`return !!document.querySelector('#panel .p-ink svg') && !!document.querySelector('#panel [data-act=linedel]')`));
await b.shot('painel-escrita');

// ---------- apresentação: escrita se desenha
await b.key('Escape', { wait: 200 });
await b.key('p', { wait: 600 });
await b.key('ArrowRight', { wait: 80 });
await sleep(350);
await b.shot('apres-desenhando');
ok('na apresentação a escrita se desenha', await b.ev(`return document.querySelectorAll('.node.draw .ink').length > 0`));
await sleep(2600);
ok('animação termina', await b.ev(`return document.querySelectorAll('.node.draw').length===0 || [...document.querySelectorAll('.node.draw .ink path')].every(p=>getComputedStyle(p).strokeDashoffset==='0px' || getComputedStyle(p).strokeDashoffset==='0')`));
await b.shot('apres-escrita');
await b.key('Escape', { wait: 400 });

// ---------- persistência e cópia
await sleep(800);
await b.reload();
ok('escrita e linhas persistem após recarregar', await b.ev(H + `return A.M.root.children.filter(c=>c.ink).length>=3 && A.M.root.children.filter(c=>c.line).length>=4`), await b.ev(H + `return [A.M.root.children.filter(c=>c.ink).length, A.M.root.children.filter(c=>c.line).length]`));
console.log('logs', b.logs);
ok('sem erros no console', b.logs.length === 0);
await b.close();
if (globalThis.FALHAS) { console.log(globalThis.FALHAS + ' falha(s)'); process.exit(1); }
