import * as B from './engine.js';
import * as M from './market.js';
export function recentRange(source,rows=[],months=1){
 const {from:rawFrom,to}=B.sourceDateRange(source,rows);if(!to)return {from:null,to:null,rawFrom};
 const end=new Date(to+'T00:00:00Z'),y=end.getUTCFullYear(),m=end.getUTCMonth();
 const count=[1,3,6,12].includes(Number(months))?Number(months):1;
 const last=new Date(Date.UTC(y,m-count+1,0)).getUTCDate(),anchor=new Date(Date.UTC(y,m-count,Math.min(end.getUTCDate(),last)));
 anchor.setUTCDate(anchor.getUTCDate()+1);
 return {from:anchor.toISOString().slice(0,10),to,rawFrom};
}
export function analysisRange(source,rows=[],settings={}){
 const range=recentRange(source,rows,settings.priceMonths||1),custom=settings.priceRange;
 if(!custom)return range;
 const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
 if(!valid(custom.from)||!valid(custom.to))throw Error('시작일과 종료일을 올바르게 입력하세요.');
 if(custom.from>custom.to)throw Error('종료일은 시작일 이후로 설정하세요.');
 return {...range,rawTo:range.to,from:custom.from,to:custom.to,custom:true};
}
export const researchKey=r=>JSON.stringify([r.name,r.address]);
export function researchGroups(rows,profile){
 const groups=new Map(),keys=profile.metrics.map(([key])=>key);
 for(const row of profile.rows(rows)){
  const band=profile.bands.find(k=>profile.matches(row,k));if(band==null)continue;
  const id=JSON.stringify([row.region,row.dong,row.name,row.address,band]);
  if(!groups.has(id))groups.set(id,{id,propertyKey:researchKey(row),region:row.region,dong:row.dong,name:row.name,address:row.address,band,typeText:profile.label(band),rows:[]});
  groups.get(id).rows.push(row);
 }
 return [...groups.values()].map(g=>({...g,...M.marketStats(g.rows,keys),latest:g.rows.map(r=>r.date).filter(Boolean).sort().at(-1)||'',year:[...new Set(g.rows.map(r=>r.year).filter(Boolean))].sort().join(', '),areaMin:Math.min(...g.rows.map(r=>r.area)),areaMax:Math.max(...g.rows.map(r=>r.area)),households:g.rows.find(r=>r.households)?.households??null}));
}
export function recentRanking(rows,profile,range,metric='unit'){
 if(!range.from||!range.to)return [];
 const rankKeys=new Set(profile.metrics.map(([k])=>k));if(!rankKeys.has(metric))metric=profile.cardMetrics[0];
 const groups=researchGroups(rows.filter(r=>r.date&&r.date>=range.from&&r.date<=range.to),profile);
 groups.sort((a,b)=>a.region.localeCompare(b.region,'ko')||a.dong.localeCompare(b.dong,'ko')||profile.bands.indexOf(a.band)-profile.bands.indexOf(b.band)||(b[metric]??-Infinity)-(a[metric]??-Infinity)||a.name.localeCompare(b.name,'ko')||a.address.localeCompare(b.address,'ko'));
 let group='',n=0,rank=0,previous;
 return groups.map(g=>{const k=JSON.stringify([g.region,g.dong,g.band]);if(k!==group){group=k;n=0;rank=0;previous=undefined;}n++;if(g[metric]!==previous){rank=n;previous=g[metric];}return {...g,rank:Number.isFinite(g[metric])?rank:null,singleSample:g.count===1};});
}
export function comparisonData(rows,profile,selection,range,frequency,coverage){
 const chosen=profile.rows(rows).filter(r=>selection.has(researchKey(r))),groups=researchGroups(chosen,profile),keys=profile.metrics.map(([key])=>key);
 const recent=recentRanking(chosen,profile,range);
 return groups.map(g=>({...g,recent:recent.find(r=>r.id===g.id)||null,periods:M.marketPeriods(g.rows,frequency,range.rawFrom||range.from,range.to,coverage,keys)}));
}
export function priceAnalysis(rows,profile,range){
 if(!range.from||!range.to)return [];
 const metric=profile.metrics.some(([k])=>k==='unit')?'unit':'rent';
 const groups=researchGroups(rows.filter(r=>r.date&&r.date>=range.from&&r.date<=range.to),profile);
 groups.sort((a,b)=>profile.bands.indexOf(a.band)-profile.bands.indexOf(b.band)||a.region.localeCompare(b.region,'ko')||(b[metric]??-Infinity)-(a[metric]??-Infinity)||a.name.localeCompare(b.name,'ko')||a.address.localeCompare(b.address,'ko'));
 let scope='',rank=0;
 return groups.map(g=>{const key=JSON.stringify([g.band,g.region]);if(key!==scope){scope=key;rank=0;}return {...g,rank:++rank};});
}
