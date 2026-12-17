import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
import * as M from '../dist/market.js';import * as B from '../dist/engine.js';import * as F from '../dist/money.js';
class N{
 constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.style={};this.dataset={};this.attrs={};this.className='';this.classList={add:(...v)=>{this.className=[this.className,...v].filter(Boolean).join(' ')}};}
 append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=nodes}setAttribute(k,v){this.attrs[k]=v}
 part(tag){const n=new N(tag);this.append(n);return n}createTHead(){return this.part('thead')}createTBody(){return this.part('tbody')}insertRow(){return this.part('tr')}insertCell(){return this.part('td')}
 get tHead(){return this.children.find(n=>n.tag==='thead')}get tBodies(){return this.children.filter(n=>n.tag==='tbody')}get rows(){return this.children}get cells(){return this.children}deleteCell(i){this.children.splice(i,1)}
 get lastChild(){return this.children.at(-1)}walk(){return [this,...this.children.filter(n=>n instanceof N).flatMap(n=>n.walk())]}
 querySelector(selector){return this.walk().find(n=>selector.startsWith('#')?n.id===selector.slice(1):selector.startsWith('.')?n.className.split(' ').includes(selector.slice(1)):n.tag===selector)||null}
}
const code=readFileSync(new URL('../dist/market-view.js',import.meta.url),'utf8').replace(/^import[^\n]*\n/gm,'').replace('export function bindMarket','function bindMarket');
function draw(rows,{kind='아파트',mode='sale',lease}={}){const root=new N('main'),source={metadata:{'계약일자':'2026-01-01 ~ 2026-12-31'}},context=vm.createContext({M,B,F,Node:N,document:{querySelector:()=>root,createElement:t=>new N(t),createElementNS:(_,t)=>new N(t)}});vm.runInContext(code+';globalThis.bind=bindMarket;',context);context.bind(()=>({kind,mode,lease,source,raw:rows,rows,filters:{},coverage:[{from:'2026-01-01',to:'2026-12-31'}],policy:{},settings:{unit:'eok',suffix:false}})).render();return root;}
const row=(region,price,unit,date='2026-01-10')=>({name:'A',address:region+' 신장동 1',region,dong:'신장동',area:59.5,type:59,price,unitPrice:unit,reason:'포함',date});
test('overview includes all cities in one weighted summary and distinguishes same-named dongs',()=>{
 const root=draw([row('경기 하남시',10000,1000),row('서울 강남구',90000,9000,'2026-04-10'),row('경기 하남시',20000,2000,'2026-07-10')]),nodes=root.walk();
 assert.ok(!nodes.some(n=>n.tag==='select'&&n.id==='region'));
 const matrix=nodes.find(n=>n.tag==='table'&&n.className.split(' ').includes('market-matrix')&&!n.className.includes('trend'));
 assert.deepEqual(Array.from(matrix.tHead.rows[0].cells,n=>n.textContent),['타입','구분','전체 지역','경기 하남시 · 신장동','서울 강남구 · 신장동']);
 assert.equal(matrix.tBodies[0].rows[0].cells[2].textContent,'4.0');assert.equal(matrix.tBodies[0].rows[1].cells[1].textContent,'4,000');
 const bars=nodes.filter(n=>n.tag==='rect');assert.equal(bars.length,6);assert.ok(bars.every(n=>n.attrs.width<=12&&n.attrs.height>=0));
 assert.ok(bars.some(n=>n.attrs['aria-label'].includes('전체 지역')&&n.attrs['aria-label'].includes('3건')));
 const labels=nodes.filter(n=>n.tag==='span').map(n=>n.textContent);assert.ok(labels.includes('● 경기 하남시 · 신장동'));assert.ok(labels.includes('● 서울 강남구 · 신장동'));
});
test('single-city labels remain concise and rental means include every uploaded city',()=>{
 const single=draw([row('경기 하남시',10000,1000)]),table=single.walk().find(n=>n.tag==='table');assert.ok(table.tHead.rows[0].cells.some(n=>n.textContent==='신장동'));
 const monthly=draw([row('경기 하남시',10000,1000),row('서울 강남구',10000,1000)].map((r,i)=>({...r,area:35,type:40,lease:'월세',deposit:1000+i*1000,rent:50+i*50,adjustedRent:null})),{kind:'오피스텔',mode:'rent',lease:'월세'}),tables=monthly.walk().filter(n=>n.tag==='table'),matrix=tables[0];
 const metrics=matrix.tBodies[0].rows.filter(r=>r.cells.some(n=>n.textContent==='평균 실제 월세'));assert.ok(metrics.some(r=>r.cells.some(n=>n.textContent==='75')));assert.ok(matrix.tHead.rows[0].cells.some(n=>n.textContent==='서울 강남구 · 신장동'));
});
