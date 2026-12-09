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

// ---------- caneta: novo ramo + escrita
await b.key('d', { wait: 200 });
ok('D liga a caneta', await b.ev(`return document.body.classList.contains('pen') && !document.querySelector('#penHint').hidden`));
const c0 = await b.ev(H + `return count()`);
const root = await b.ev(H + `return rect(A.M.root.id)`);
await stroke(root.cx, root.cy + 40, root.x - 160, root.cy + 200, 30);
ok('traço a partir do tópico abre o bloco de escrita', await b.ev(`return !!document.querySelector('.dlg.pad')`));
await writeOnPad();
ok('traços aparecem no bloco', await b.ev(`return document.querySelectorAll('.padarea svg path').length`) === 3);
await b.key('z', { ctrl: true, wait: 100 });
ok('Ctrl+Z desfaz traço no bloco', await b.ev(`return document.querySelectorAll('.padarea svg path').length`) === 2);
await b.key('y', { ctrl: true, wait: 100 });
await b.shot('pad');
await b.key('Enter', { wait: 700 });
const nn = await b.ev(H + `const n=A.M.root.children.find(c=>c.ink && !c.text && c.ink.strokes.length===3);return n&&{id:n.id,line:!!n.line,pts:n.line&&n.line.pts.length}`);
ok('novo ramo com escrita e linha à mão', nn && nn.line && (await b.ev(H + `return count()`)) === c0 + 1, nn);
ok('sem sobreposição após novo ramo', (await b.ev(H + `return overlaps()`)).length === 0);
await b.shot('caneta-novo');
await b.key('z', { ctrl: true, wait: 500 });
ok('Ctrl+Z remove o ramo desenhado (um passo só)', await b.ev(H + `return count()`) === c0);
await b.key('y', { ctrl: true, wait: 500 });
ok('Ctrl+Y traz de volta com a escrita', await b.ev(H + `return !!A.M.root.children.find(c=>c.id===${JSON.stringify(nn.id)} && c.ink)`));

// cancelar o bloco descarta o tópico vazio
const c1 = await b.ev(H + `return count()`);
const root2 = await b.ev(H + `return rect(A.M.root.id)`);
await stroke(root2.cx, root2.cy, root2.x - 120, root2.y - 40, 20);
await b.key('Escape', { wait: 400 });
ok('cancelar descarta o ramo vazio', await b.ev(H + `return count()`) === c1);

// "digitar em vez disso"
await stroke(root2.cx, root2.cy, root2.x - 140, root2.y + root2.h + 30, 20);
await b.ev(`document.querySelector('.dlg.pad [data-p=type]').click()`); await sleep(300);
ok('opção de digitar abre a edição de texto', await b.ev(`return !!window.__ramifica.S.editing`));
await b.type('Ramo desenhado com texto'); await b.key('Enter', { wait: 400 });
ok('ramo desenhado com texto digitado', await b.ev(H + `return A.M.root.children.some(c=>c.line && c.text==='Ramo desenhado com texto')`));

// redesenhar a linha de um filho existente
const mitos = await b.ev(H + `const n=A.M.root.children[1];return {id:n.id, r:rect(n.id)}`);
const root3 = await b.ev(H + `return rect(A.M.root.id)`);
await stroke(root3.cx, root3.cy, mitos.r.x + 30, mitos.r.cy, 25);
ok('traçar até um filho redesenha a linha', await b.ev(H + `return !!A.M.root.children[1].line`));
ok('não abre bloco ao redesenhar', await b.ev(`return !document.querySelector('.dlg.pad')`));
// traço curto = clique (seleciona)
await stroke(mitos.r.cx, mitos.r.cy, mitos.r.cx + 4, mitos.r.cy + 2, 0, 2);
ok('traço curto seleciona o tópico', await b.ev(H + `return A.S.sel===${JSON.stringify(mitos.id)}`));
await b.key('Escape', { wait: 200 });
ok('Esc desliga a caneta', await b.ev(`return !document.body.classList.contains('pen')`));

// W: escrever à mão no tópico selecionado
await b.ev(H + `A.S.sel=A.M.root.children[1].id;`);
await b.key('w', { wait: 300 });
ok('W abre o bloco de escrita', await b.ev(`return !!document.querySelector('.dlg.pad')`));
await writeOnPad();
await b.ev(`document.querySelector('.dlg.pad [data-p=ok]').click()`); await sleep(600);
ok('escrita aplicada ao tópico existente', await b.ev(H + `return !!A.M.root.children[1].ink`));
await b.key('z', { ctrl: true, wait: 400 });
ok('desfazer a escrita', await b.ev(H + `return !A.M.root.children[1].ink`));
await b.key('y', { ctrl: true, wait: 400 });
await b.ev(H + `A.S.sel=A.M.root.children[1].id; document.querySelector('#bPen'); `);
await b.ev(H + `const el=A.els.get(A.M.root.children[1].id).el; el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));`); await sleep(300);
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
