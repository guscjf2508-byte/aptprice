import * as B from './engine.js';
import * as P from './properties.js';
import * as R from './rental.js';
import * as M from './market.js';
import * as S from './research.js';
import * as F from './money.js';
import {rentalColumns} from './columns.js';
export function allResultSheets(datasets,settings,{index}={}){
 const sheets=[],add=(name,headers,rows)=>sheets.push({name:String(sheets.length+1)+'_'+name,headers,rows});
 const number=(key,n)=>{const v=F.moneyNumber(key,n,settings);return v==null?null:Number(v.toFixed(F.isAmount(key)&&settings.unit!=='man'?1:F.isMonthly(key)?2:0));};
 const coverage=source=>String(source.metadata?.['계약일자']||'').split(' / ').map(part=>B.sourceDateRange({metadata:{'계약일자':part}})).filter(r=>r.from&&r.to);
 add('파일목록',['구분','파일명','원본 건수','수동 제외건수','조회기간','금액단위'],datasets.map(d=>[d.kind+' '+(d.mode==='rent'?'전월세':'매매'),d.source.files?.join(' / ')||d.source.name,d.raw.length,d.manual?.size||0,d.source.metadata?.['계약일자']||'',F.moneyUnit('price',settings)]));
 for(const d of datasets){
  const label=d.kind+(d.mode==='rent'?'임대':'매매'),raw=d.effective;
  add(label+'_원본',[...d.source.headers,'분석 판정'],raw.map(r=>[...r.cells,r.reason]));
  add(label+'_제외',['단지명','주소','계약일','전용면적(㎡)','제외 사유'],raw.filter(r=>r.reason!=='포함').map(r=>[r.name,r.address,r.date,r.area,r.reason]));
  const unitCol=c=>F.isAmount(c.key)||F.isMonthly(c.key)||F.isUnitPrice(c.key);
  const tableCols=(name,rows,cols)=>add(name,cols.map(c=>unitCol(c)?F.metricTitle(c.key,c.label,settings):c.exportLabel||c.label),rows.map(r=>cols.map(c=>unitCol(c)?number(c.key,c.value(r)):c.value(r))));
  const leases=d.mode==='rent'?['전세','월세']:[null];
  for(const lease of leases){
   const rows=lease?raw.filter(r=>r.lease===lease):raw,profile=M.marketProfile(d.kind,d.mode,lease),result=d.mode==='rent'?R.aggregateRental(rows):P.aggregate(rows),cols=d.mode==='rent'?rentalColumns(lease):P.columns(d.kind),prefix=label+(lease||'');
   const reorder=columns=>columns.filter(c=>!['year','count'].includes(c.key)).concat(columns.filter(c=>c.key==='year'),columns.filter(c=>c.key==='count'));
   for(const [key,name]of [['apartments','단지별'],['districts','지역별']])tableCols(prefix+'_'+name,result[key],reorder(cols[key]));
   const caseCols=cols.cases.filter(c=>!['date','floor'].includes(c.key)).concat(cols.cases.filter(c=>c.key==='floor'),cols.cases.filter(c=>c.key==='date'));
   tableCols(prefix+'_개별거래',result.included,caseCols);
   if(!['아파트','오피스텔'].includes(d.kind))continue;
   const actual=profile.rows(rows),metrics=profile.metrics,keys=metrics.map(([k])=>k),headers=metrics.map(([k,t])=>F.metricTitle(k,t,settings));
   const targets=[...M.marketGroups(actual,'city').map(g=>({...g,scope:'시군구'})),...M.marketGroups(actual,'dong').map(g=>({...g,scope:'법정동'}))];
   const summary=[];for(const g of targets)for(const band of profile.bands){const group=g.rows.filter(r=>profile.matches(r,band));if(!group.length)continue;const stats=M.marketStats(group,keys);summary.push([g.scope,g.sample.region,g.scope==='법정동'?g.sample.dong:'전체',profile.label(band),...keys.map(k=>number(k,stats[k])),stats.count]);}
   add(prefix+'_종합분석',['집계단위','시군구','법정동','타입',...headers,'거래건수'],summary);
   const range=S.recentRange(d.source,d.raw);
   for(const frequency of ['month','quarter']){
    const periods=[];for(const g of targets)for(const band of profile.bands){const group=g.rows.filter(r=>profile.matches(r,band));if(!group.length)continue;const points=M.marketPeriods(group,frequency,range.rawFrom,range.to,coverage(d.source),keys);points.forEach(p=>periods.push([g.scope,g.sample.region,g.scope==='법정동'?g.sample.dong:'전체',profile.label(band),p.period,...keys.map(k=>number(k,p[k])),p.status,p.count]));}
    add(prefix+'_'+(frequency==='month'?'월별':'분기별'),['집계단위','시군구','법정동','타입','기간',...headers,'조회기준','거래건수'],periods);
   }
   const priceRange=S.analysisRange(d.source,d.raw,d),rankings=S.priceAnalysis(rows,profile,priceRange);
   add(prefix+'_시세분석',['타입','시군구','순위','단지명','행정동',...headers,'건축년도','집계 시작일','집계 종료일'],rankings.map(g=>[g.typeText,g.region,g.rank,g.name,g.dong,...keys.map(k=>number(k,g[k])),g.year,priceRange.from,priceRange.to]));
  }
  add(label+'_분석기준',['항목','내용'],[['출처','국토교통부 실거래가 공개시스템'],['범위','불러온 전체 자료. 화면 필터와 관계없이 전체 유형·타입 집계. 제외·수동 제외는 반영.'],['금액',F.moneyUnit('price',settings)+'; 실제·환산 월세 만 원/월; 평당가 만원/평; 원본 시트는 원본 단위 유지'],['시세분석',(d.priceRange?'직접 설정 '+d.priceRange.from+' ~ '+d.priceRange.to:'조회 종료일 기준 '+(d.priceMonths||1)+'개월')+'. 같은 시군구·타입 안에서 평균 평당가 높은 순(월세는 실제 월세). 미거래 단지는 표시하지 않음.'],['세대수','확인된 단지 전체 값. 타입별 세대수 아님.'],['환산 기준보증금(만 원)',d.targetDeposit??'미입력'],['수동 전환율',JSON.stringify(d.manualRates||{})],['직거래 포함',d.salePolicy?.direct?'포함':'제외'],['타지역 중개사 포함',d.salePolicy?.outside?'포함':'제외']]);
 }
 if(index)add('가격지수',['지역','월','원자료 지수'],index.series.flatMap(s=>index.months.map(month=>[s.region,month,s.values[month]??null])));
 return sheets;
}
