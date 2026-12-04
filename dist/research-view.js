import * as M from './market.js';
import * as S from './research.js';
import * as F from './money.js';
export function bindResearch(context,copy){
 const root=document.querySelector('#researchPanel');
 let customOpen=false,previousSource,draftFrom='',draftTo='';
 const n=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e;};
 function render(){
  const c=context(),profile=M.marketProfile(c.kind,c.mode,c.lease),months=c.priceMonths||1,range=S.analysisRange(c.source,c.raw,c),settings=c.settings;
  if(previousSource!==c.source){customOpen=!!c.priceRange;draftFrom=range.from||'';draftTo=range.to||'';previousSource=c.source;}
  root.replaceChildren();const heading=n('div');heading.className='price-analysis-heading';heading.append(n('h2','시세 분석'));
  const controls=n('div');controls.className='market-controls price-period-controls';controls.append(n('span','기준기간'));
  const toggles=n('div');toggles.className='market-segments';toggles.setAttribute('role','group');toggles.setAttribute('aria-label','시세 분석 기준기간');
  for(const [value,label]of [[1,'1개월'],[3,'3개월'],[6,'6개월'],[12,'1년']]){const b=n('button',label);b.type='button';b.setAttribute('aria-pressed',String(!customOpen&&!c.priceRange&&months===value));b.onclick=()=>{customOpen=false;c.setPriceMonths(value);const next=S.recentRange(c.source,c.raw,value);draftFrom=next.from||'';draftTo=next.to||'';render();};toggles.append(b);}
  const custom=n('button','직접 설정');custom.type='button';custom.setAttribute('aria-pressed',String(customOpen||!!c.priceRange));custom.onclick=()=>{customOpen=true;render();};toggles.append(custom);controls.append(toggles);heading.append(controls);root.append(heading);
  if(customOpen||c.priceRange){
   const form=n('div');form.className='price-custom-period';
   const fromLabel=n('label','시작일 '),toLabel=n('label','종료일 '),from=n('input'),to=n('input');from.type=to.type='date';from.id='priceCustomFrom';to.id='priceCustomTo';from.setAttribute('aria-label','시세 분석 시작일');to.setAttribute('aria-label','시세 분석 종료일');from.value=draftFrom;to.value=draftTo;from.oninput=()=>draftFrom=from.value;to.oninput=()=>draftTo=to.value;fromLabel.append(from);toLabel.append(to);
   const apply=n('button','적용');apply.type='button';apply.className='primary';const status=n('span',c.priceRange?'직접 설정 기간 적용 중':'날짜를 입력한 뒤 적용하세요.');status.className='hint';status.setAttribute('role','status');
   apply.onclick=()=>{try{const selected={from:from.value,to:to.value};S.analysisRange(c.source,c.raw,{priceRange:selected});draftFrom=selected.from;draftTo=selected.to;c.setPriceRange(selected);render();}catch(error){status.textContent=error.message;status.className='hint error';}};
   form.append(fromLabel,n('span','~'),toLabel,apply,status);root.append(form);
  }
  const monthly=c.mode==='rent'&&c.lease==='월세',metric=monthly?'실제 월세':'평균 평당가';
  const note=n('p',(range.from||'—')+' ~ '+(range.to||'—')+' · '+(range.custom?'직접 설정 기간':'원본 조회 종료일 기준')+' · 같은 시군구·타입 안에서 '+metric+' 높은 순');note.className='price-analysis-basis';root.append(note);
  root.append(n('p','금액: '+F.moneyUnit('price',settings)+' · 평당가: 만원/평'+(c.mode==='rent'?' · 월세: 만 원/월':'')));
  if(range.rawFrom&&range.rawFrom>range.from)root.append(n('p','원본 조회 시작일은 '+range.rawFrom+'입니다. 선택한 기준기간 중 업로드 자료에 포함된 거래만 집계합니다.'));
  if(range.rawTo&&range.to>range.rawTo)root.append(n('p','원본 조회 종료일은 '+range.rawTo+'입니다. 이후 날짜의 거래는 이 자료에 포함되어 있지 않습니다.'));
  const groups=S.priceAnalysis(c.recentRows,profile,range),sections=new Map();
  for(const g of groups){const key=JSON.stringify([g.band,g.region]);if(!sections.has(key))sections.set(key,[]);sections.get(key).push(g);}
  if(!sections.size){root.append(n('p','선택한 기준기간에 분석할 거래가 없습니다.'));return;}
  const metrics=[...profile.metrics].sort(([a],[b])=>(a==='unit'?-1:b==='unit'?1:0));
  const grid=n('div');grid.className='price-analysis-grid';root.append(grid);
  for(const items of sections.values()){
   const section=n('section');section.className='price-analysis-group';section.append(n('h3',items[0].typeText+' · '+items[0].region));
   const headers=['순위','단지명','행정동',...metrics.map(([k,t])=>F.metricTitle(k,t,settings)),'건축년도'];
   const values=items.map(g=>[g.rank,g.name,g.dong,...metrics.map(([k])=>F.moneyText(k,g[k],settings)),g.year]);
   const frame=n('div'),table=n('table');frame.className='report-table-frame';table.className='report-table';
   const hr=table.createTHead().insertRow();headers.forEach(text=>hr.append(n('th',text)));const body=table.createTBody();
   for(const valuesRow of values){const row=body.insertRow();valuesRow.forEach((value,i)=>{const td=row.insertCell();td.textContent=value??'—';if(i===0||i>=3)td.className='numeric';});}
   const button=n('button','표 복사');button.type='button';button.onclick=()=>copy({text:[headers,...values].map(row=>row.join('\t')).join('\n'),html:table.outerHTML});
   frame.append(table);section.append(frame,button);grid.append(section);
  }
 }
 return {render};
}
