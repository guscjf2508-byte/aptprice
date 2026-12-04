import test from 'node:test';import assert from 'node:assert/strict';
import * as F from '../dist/money.js';import * as S from '../dist/research.js';import * as M from '../dist/market.js';
import {allResultSheets} from '../dist/results-export.js';
const source={name:'아파트(매매).xlsx',headers:['단지명'],metadata:{'계약일자':'2026-01-01 ~ 2026-03-31'}};
const row=(o={})=>({id:'1',cells:['A'],name:'A',address:'경기 하남시 망월동 1',region:'경기 하남시',dong:'망월동',type:84,area:84.95,price:126000,unitPrice:4903.1,reason:'포함',date:'2026-03-10',year:'2020',...o});
const profile=M.marketProfile('아파트','sale');
test('money uses eok with one decimal, fixed man per pyeong, and monthly rents retain precision',()=>{
 assert.equal(F.moneyText('price',126000,{unit:'eok',suffix:true}),'12.6억');
 assert.equal(F.moneyText('price',120000,{unit:'eok',suffix:false}),'12.0');
 assert.equal(F.moneyText('price',126000,{unit:'man',suffix:true}),'126,000만');
 assert.equal(F.moneyText('unit',3701.4,{unit:'eok',suffix:true}),'3,701만');
 assert.equal(F.moneyText('rent',65.25,{unit:'eok',suffix:true}),'65.25만');
 assert.equal(F.moneyNumber('price',0,{unit:'eok'}),0);assert.equal(F.moneyText('price',null), '—');
});
test('recent window is a calendar month ending at raw query end with leap and year boundaries',()=>{
 assert.equal(S.recentRange(source).from,'2026-03-01');
 assert.equal(S.recentRange({metadata:{'계약일자':'2024-01-01 ~ 2024-03-31'}}).from,'2024-03-01');
 assert.equal(S.recentRange({metadata:{'계약일자':'2025-12-01 ~ 2026-01-10'}}).from,'2025-12-11');
});
test('rankings separate dong and type, average individual trades, preserve ties and one sample, exclude stale or removed trades',()=>{
 const rows=[row(),row({price:110000,unitPrice:4000}),row({name:'B',address:'B',unitPrice:5000}),row({name:'C',address:'C',unitPrice:5000}),row({name:'D',address:'D',dong:'선동',unitPrice:1000}),row({name:'E',address:'E',type:59,unitPrice:1000}),row({name:'stale',address:'stale',date:'2026-02-28',unitPrice:99999}),row({name:'excluded',reason:'수동 제외',unitPrice:999999})];
 const ranked=S.recentRanking(rows,profile,S.recentRange(source));
 assert.equal(ranked.length,5);assert.equal(ranked.find(r=>r.name==='A').rank,3);
 assert.equal(ranked.find(r=>r.name==='B').rank,1);assert.equal(ranked.find(r=>r.name==='C').rank,1);
 assert.equal(ranked.find(r=>r.name==='A').price,118000);assert.equal(ranked.find(r=>r.name==='A').count,2);
 assert.equal(ranked.find(r=>r.name==='D').rank,1);assert.equal(ranked.find(r=>r.name==='B').singleSample,true);
});
test('comparison identifies same-name properties by address and retains monthly contracts without conversion',()=>{
 const a=row(),b=row({address:'B',price:99999}),selection=new Set([S.researchKey(a)]);
 const chosen=S.comparisonData([a,b],profile,selection,S.recentRange(source),'quarter',[]);assert.equal(chosen.length,1);assert.equal(chosen[0].price,126000);
 const rent=M.marketProfile('오피스텔','rent','월세'),r=row({lease:'월세',deposit:1000,rent:50,adjustedRent:null,area:25.01,type:40});
 const g=S.comparisonData([r],rent,new Set([S.researchKey(r)]),S.recentRange(source),'month',[])[0];
 assert.equal(g.rent,50);assert.equal(g.deposit,1000);assert.equal(g.adjustedRent,null);assert.equal(g.typeText,'26~40㎡');
});
test('whole-workbook export includes full results and selected price window without the removed comparison sheets',()=>{
 const a=row(),off=row({name:'Office',area:25.01,type:40,typeText:'26~40㎡'});
 const data=[{kind:'아파트',mode:'sale',source,raw:[a],effective:[a],manual:new Set(),comparison:new Set([S.researchKey(a)])},{kind:'오피스텔',mode:'sale',source:{...source,name:'오피스텔(매매).xlsx'},raw:[off],effective:[off],manual:new Set(),comparison:new Set()}];
 const sheets=allResultSheets(data,{unit:'eok',suffix:true});
 for(const suffix of ['원본','제외','개별거래','종합분석','월별','분기별','시세분석','분석기준'])assert.ok(sheets.some(s=>s.name.endsWith(suffix)),suffix);
 assert.equal(sheets[0].rows.length,2);
 const recent=sheets.find(s=>s.name.includes('아파트')&&s.name.endsWith('시세분석'));
 assert.equal(recent.rows[0][recent.headers.indexOf('평균 거래가격 (억 원)')],12.6);
 assert.equal(recent.rows[0][recent.headers.indexOf('평균 평당가 (만원/평)')],4903);
 assert.ok(!sheets.some(s=>s.name.includes('비교')));
 for(const removed of ['최근 계약일','표본','거래건수'])assert.ok(!recent.headers.includes(removed));
});

test('price windows support 1, 3, 6 and 12 months including leap years and clipping',()=>{
 const s={metadata:{'계약일자':'2024-01-01 ~ 2026-11-10'}};
 assert.deepEqual([1,3,6,12].map(m=>S.recentRange(s,[],m).from),['2026-10-11','2026-08-11','2026-05-11','2025-11-11']);
 assert.equal(S.recentRange({metadata:{'계약일자':'2023-01-01 ~ 2024-05-31'}},[],3).from,'2024-03-01');
 assert.equal(S.recentRange({metadata:{'계약일자':'2023-01-01 ~ 2025-02-28'}},[],12).from,'2024-02-29');
});

test('price analysis ranks once per type and city across dongs using unrounded means',()=>{
 const rows=[row(),row({unitPrice:5000}),row({name:'B',address:'B',dong:'선동',unitPrice:4900,price:300000}),row({name:'C',address:'C',dong:'풍산동',unitPrice:4900}),row({name:'59',address:'59',type:59,unitPrice:1000}),row({name:'Old',address:'old',date:'2026-02-28',unitPrice:9999}),row({name:'Excluded',reason:'수동 제외',unitPrice:9999})];
 const groups=S.priceAnalysis(rows,profile,S.recentRange(source));
 assert.deepEqual(groups.filter(g=>g.band==='84').map(g=>[g.name,g.rank]),[['A',1],['B',2],['C',3]]);
 assert.equal(groups.find(g=>g.name==='59').rank,1);
 assert.equal(groups.find(g=>g.name==='A').count,2);
 assert.equal(groups.find(g=>g.name==='A').unit,(4903.1+5000)/2);
 assert.equal(S.priceAnalysis(rows,profile,S.recentRange(source,[],3)).length,5);
});

test('custom price periods validate real dates and include both endpoint dates',()=>{
 const settings={priceMonths:3,priceRange:{from:'2026-02-28',to:'2026-03-10'}},range=S.analysisRange(source,[],settings);
 assert.equal(range.custom,true);assert.equal(range.from,'2026-02-28');assert.equal(range.to,'2026-03-10');
 const ranked=S.priceAnalysis([row({date:'2026-02-28'}),row({date:'2026-03-10'}),row({date:'2026-03-11'}),row({date:'2026-02-27'})],profile,range);
 assert.equal(ranked[0].count,2);
 for(const custom of [{from:'',to:'2026-03-10'},{from:'2026-02-30',to:'2026-03-10'},{from:'2026-03-11',to:'2026-03-10'}])assert.throws(()=>S.analysisRange(source,[],{priceRange:custom}));
 assert.equal(S.analysisRange(source,[],{priceMonths:3}).from,'2026-01-01');
});

test('export uses custom dates and period price sheets omit change-rate columns',()=>{
 const a=row(),sheets=allResultSheets([{kind:'아파트',mode:'sale',source,raw:[a],effective:[a],manual:new Set(),priceRange:{from:'2026-03-10',to:'2026-03-10'}}],{unit:'eok',suffix:false});
 const price=sheets.find(s=>s.name.endsWith('시세분석'));assert.equal(price.rows.length,1);assert.deepEqual(price.rows[0].slice(-2),['2026-03-10','2026-03-10']);
 for(const sheet of sheets.filter(s=>/월별$|분기별$/.test(s.name)))assert.ok(sheet.headers.every(h=>!h.includes('증감률')));
 const empty=allResultSheets([{kind:'아파트',mode:'sale',source,raw:[a],effective:[a],manual:new Set(),priceRange:{from:'2026-03-11',to:'2026-03-11'}}],{unit:'eok'}).find(s=>s.name.endsWith('시세분석'));assert.equal(empty.rows.length,0);
});
