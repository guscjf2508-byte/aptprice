import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import * as M from '../dist/market.js';
const source=readFileSync(new URL('../dist/market-view.js',import.meta.url),'utf8');
class Node{constructor(tag,text){this.tag=tag;this.textContent=text??'';this.children=[];this.attrs={};this.style={};this.classes=[];this.classList={add:(...v)=>this.classes.push(...v)};}append(...nodes){this.children.push(...nodes)}setAttribute(k,v){this.attrs[k]=v}walk(){return [this,...this.children.flatMap(n=>n.walk())]}}
const series=[{label:'망월동',rows:[{period:'2026 Q1',unit:4000},{period:'2026 Q2',unit:null},{period:'2026 Q3',unit:4500},{period:'2026 Q4',unit:4700}]}];
test('trend line bridges a missing quarter while keeping actual marker count',()=>{
 const code=source.slice(source.indexOf(' function chart(root'),source.indexOf(' const barColors'));
 const root=new Node('main'),tips=[];const context=vm.createContext({M,node:(tag,text)=>new Node(tag,text),document:{createElementNS:(_,tag)=>new Node(tag)},formatMetric:(_,n)=>String(n),colors:['blue'],chartTooltip:(mark,heading,row)=>tips.push(row)});
 vm.runInContext(code+';globalThis.draw=chart;',context);context.draw(root,'평균 평당가',series,'unit',[['unit','평균 평당가']]);
 const nodes=root.walk(),lines=nodes.filter(n=>n.tag==='line'&&n.attrs['stroke-width']===2),points=nodes.filter(n=>n.tag==='circle');
 assert.equal(points.length,3);assert.equal(lines.length,2);assert.equal(tips.length,3);assert.ok(lines[0].attrs.x2-lines[0].attrs.x1>lines[1].attrs.x2-lines[1].attrs.x1);assert.deepEqual(tips.map(p=>p.unit),[4000,4500,4700]);
});
test('trend table renders one price row per region and retains missing period values',()=>{
 const code=source.slice(source.indexOf(' function trendMatrix('),source.indexOf(' const groupStats'));
 let capture;const context=vm.createContext({node:(tag,text)=>new Node(tag,text),formatMetric:(_,n)=>n==null?'—':String(n)});
 vm.runInContext(code+';globalThis.draw=trendMatrix;',context);context.draw(new Node('main'),series,'unit','평균 평당가',(_root,headers,rows)=>{capture={headers,rows};return new Node('table')});
 assert.equal(capture.rows.length,1);assert.deepEqual(Array.from(capture.rows[0]),['망월동','4000','—','4500','4700']);assert.equal(capture.headers.length,5);
});

