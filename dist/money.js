export const isMonthly=key=>/^(rent|rentMinimum|rentMaximum|rentAverage|adjustedRent|adjustedMinimum|adjustedMaximum|adjustedAverage)$/.test(key);
export const isUnitPrice=key=>/^(unit|unitPrice|minimum|maximum|average|landUnitPrice|landMinimum|landMaximum|landAverage)$/.test(key);
export const isAmount=key=>/^(price|priceMinimum|priceMaximum|priceAverage|deposit|depositAverage|targetDeposit)$/.test(key);
export const moneyUnit=(key,settings={})=>isUnitPrice(key)?'만원/평':isMonthly(key)?'만 원/월':settings.unit==='man'?'만 원':'억 원';
export const moneyNumber=(key,value,settings={})=>!Number.isFinite(value)?null:isAmount(key)&&settings.unit!=='man'?value/10000:value;
export function moneyText(key,value,settings={}){
 if(!Number.isFinite(value))return '—';
 const amount=isAmount(key),monthly=isMonthly(key),eok=amount&&settings.unit!=='man';
 const text=new Intl.NumberFormat('ko-KR',{minimumFractionDigits:eok?1:0,maximumFractionDigits:eok?1:monthly?2:0}).format(moneyNumber(key,value,settings));
 return text+(settings.suffix?(eok?'억':'만'):'');
}
export const metricTitle=(key,title,settings={})=>title.replace(/\s*\([^()]*\)\s*$/,'')+' ('+moneyUnit(key,settings)+')';
