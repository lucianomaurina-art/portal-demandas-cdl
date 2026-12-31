// Static regression checks: never execute portal scripts, call integrations, or access Supabase.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../compras/index.html',import.meta.url),'utf8');
const css=html.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1];
assert.ok(css,'stylesheet not found');
function block(text,marker){
 const start=text.indexOf(marker);
 assert.notEqual(start,-1,'missing '+marker);
 const open=text.indexOf('{',start+marker.length);
 assert.ok(open>=0);
 let depth=1,end=open+1;
 for(;end<text.length&&depth>0;end++){if(text[end]==='{')depth++;else if(text[end]==='}')depth--;}
 assert.equal(depth,0);
 return text.slice(open+1,end-1);
}
function rule(text,selector){
 const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const m=text.match(new RegExp('(?:^|[}\\n])\\s*'+escaped+'\\s*\\{([^{}]+)\\}'));
 assert.ok(m,'missing '+selector);
 return Object.fromEntries(m[1].split(';').filter(Boolean).map(d=>{const i=d.indexOf(':');return [d.slice(0,i).trim(),d.slice(i+1).trim()];}));
}
const mobile=block(css,'@media(max-width:600px)');
const tablet=block(css,'@media(max-width:900px)');
test('Kanban desktop mantém colunas e rolagem horizontal',()=>{
 const b=rule(css,'.board');
 assert.equal(b['grid-auto-flow'],'column');
 assert.equal(b['grid-auto-columns'],'minmax(240px,1fr)');
 assert.equal(b.overflow,'auto');
});
test('tablet mantém configuração anterior',()=>{
 const b=rule(tablet,'.board');
 assert.equal(b['grid-auto-columns'],'minmax(218px,46%)');
 assert.equal(b['scroll-snap-type'],'x proximity');
});
test('celular apresenta etapas numa coluna vertical',()=>{
 const b=rule(mobile,'.board');
 assert.equal(b['grid-auto-flow'],'row');
 assert.equal(b['grid-template-columns'],'minmax(0,1fr)');
 assert.equal(b['grid-auto-columns'],'auto');
 assert.equal(b.overflow,'visible');
 assert.equal(b['scroll-snap-type'],'none');
 assert.equal(b['overscroll-behavior-x'],'auto');
});
test('etapas vazias compactas, cards e ações sem largura mínima forçada',()=>{
 const lane=rule(mobile,'.board .lane'), card=rule(mobile,'.board .card'), btn=rule(mobile,'.board .card button');
 assert.equal(lane['min-height'],'0');
 assert.equal(lane['min-width'],'0');
 assert.equal(lane['scroll-snap-align'],'none');
 assert.equal(card['min-width'],'0');
 assert.equal(card['overflow-wrap'],'anywhere');
 assert.equal(btn['max-width'],'100%');
 assert.equal(btn['white-space'],'normal');
 assert.notEqual(lane.display,'none');
 assert.notEqual(card.display,'none');
});
test('filtro legível e ações com área de toque existente',()=>{
 const select=rule(mobile,'.board-toolbar select');
 assert.equal(select.width,'100%');
 assert.match(mobile,/button,select,input,textarea\{min-height:44px;font-size:16px\}/);
 assert.match(html,/<select id="filter"><option value="">Todas<\/option>/);
 assert.match(html,/lanes\.filter\(\(\[stage\]\)=>!filter\|\|filter===stage\)/);
 assert.match(html,/\$\('filter'\)\.onchange=e=>\{filter=e\.target\.value;render\(\)\}/);
});
test('instrução mobile é vertical e instrução desktop é preservada',()=>{
 assert.match(html,/board-mobile-hint">Role para baixo ou escolha uma etapa acima\./);
 assert.match(html,/board-desktop-hint">Arraste o fundo do quadro para navegar\. Arraste um cartão para abrir a ação da etapa\./);
 assert.equal(rule(mobile,'.board-desktop-hint').display,'none');
 assert.equal(rule(mobile,'.board-mobile-hint').display,'block');
});
test('cursor mobile não herda gesto horizontal depois das regras desktop',()=>{
 const i=css.lastIndexOf('@media screen and (max-width:600px)');
 assert.ok(i>css.lastIndexOf('.board,.board .lane{cursor:grab}'));
 assert.match(css.slice(i),/\.board,\.board \.lane\{cursor:auto\}/);
});
test('pontos de entrada de ações e drag desktop continuam no código',()=>{
 assert.match(html,/data-batch="[^\n]+Abrir solicitação/);
 assert.match(html,/data-approve-batch=/);
 assert.match(html,/data-quote-report=/);
 assert.match(html,/data-purchase-progress/);
 assert.match(html,/function wireBoardDrag\(\)/);
 assert.match(html,/wireBoardDrag\(\);/);
 assert.match(html,/moveBoardCard\(items,lane\.dataset\.lane\)/);
});
