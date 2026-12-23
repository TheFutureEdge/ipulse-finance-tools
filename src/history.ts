/** Pure historical models. Prices are raw closes in a common currency. */
export type Day = {date:string; v:number};
export type Action = {date:string; type:'Split'; from:number; to:number}
  | {date:string; type:'Dividend'; amount:number; paid?:string; currency?:string};
export type History = {id:string; currency:string; prices:Day[]; actions:Action[]; weight:number};
export type Policy = {
  start:string; end:string; budget:number; monthly?:boolean; rebalance?:boolean;
  dividends:'cash'|'reinvest'|'exclude'; feePercent?:number;
};
const utc = (s:string) => Date.parse(s+'T00:00:00Z');
const isDay = (s:string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(utc(s))
  && new Date(utc(s)).toISOString().slice(0,10)===s;
const positive = (v:number) => v>0 && Number.isFinite(v);
function ensure(ok:unknown, message:string):asserts ok {
  if (!ok) throw new RangeError(message);
}
export function purchasingPower(amount:number, before:number, after:number) {
  ensure([amount,before,after].every(positive),'Enter a positive amount and valid index levels.');
  return {equivalent:amount*after/before, inflation:(after/before-1)*100, remaining:amount*before/after};
}
export function matchedRatio(left:Day[],right:Day[]) {
  const prices = new Map(right.map(p=>[p.date,p.v]));
  return left.filter(p=>positive(p.v)&&positive(prices.get(p.date)??0))
    .map(p=>({date:p.date,v:p.v/prices.get(p.date)!}));
}
export function splitBasis(prices:Day[],actions:Action[],asOf:string) {
  const splits=actions.filter((a):a is Extract<Action,{type:'Split'}>=>a.type==='Split'&&a.date<=asOf);
  ensure(splits.every(s=>positive(s.from)&&positive(s.to)&&isDay(s.date)),'Check the split ratios.');
  return prices.map(p=>({date:p.date,v:splits.reduce((v,s)=>s.date>p.date?v*s.from/s.to:v,p.v)}));
}
function priceMap(prices:Day[]) {
  ensure(prices.length>1 && prices.every((p,i)=>isDay(p.date)&&positive(p.v)&&(!i||prices[i-1].date<p.date)),
    'Daily closes must be positive, unique and in trading order.');
  return new Map(prices.map(p=>[p.date,p.v]));
}
export function sharedWindow(series:Day[][],start:string,end:string) {
  ensure(isDay(start)&&isDay(end)&&start<end&&series.length,'Choose a valid date range.');
  const sets=series.map(priceMap);
  const common=series[0].filter(p=>p.date>=start&&p.date<=end&&sets.every(map=>map.has(p.date)));
  ensure(common.length>1,'Choose a period with at least two shared observations.');
  return {first:common[0].date,last:common[common.length-1].date,dates:common.map(p=>p.date)};
}
function contributionDates(days:string[],start:string,end:string,monthly:boolean) {
  if(!monthly)return [days[0]];
  const d=new Date(utc(start)), session:string[]=[];
  let j=0;
  for(let i=0;i<2400;i++){
    const month=d.getUTCMonth()+i;
    const chosen=Math.min(d.getUTCDate(),new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate());
    const due=new Date(Date.UTC(d.getUTCFullYear(),month,chosen)).toISOString().slice(0,10);
    if(due>end)break;
    while(j<days.length&&days[j]<due)j++;
    if(j>=days.length)break;
    ensure(utc(days[j])-utc(due)<=14*86400000,'The purchase calendar has a gap longer than two weeks.');
    ensure(days[j]!==session[session.length-1],'Two purchases map to the same day.');
    session.push(days[j]);
  }
  return session;
}
/** A fixed budget is available at inception. Idle cash earns zero. */
export function backtest(assets:History[],policy:Policy) {
  const fee=(policy.feePercent??0)/100;
  ensure(assets.length>0&&new Set(assets.map(a=>a.id)).size===assets.length,'Select distinct holdings.');
  ensure(assets.every(a=>a.currency&&a.currency===assets[0].currency),'Use one trading currency.');
  ensure(assets.every(a=>positive(a.weight))&&Math.abs(assets.reduce((s,a)=>s+a.weight,0)-100)<1e-7,'Positive weights must total 100%.');
  ensure(positive(policy.budget)&&fee>=0&&fee<1,'Check the budget and fees.');
  const {dates,first,last}=sharedWindow(assets.map(a=>a.prices),policy.start,policy.end);
  ensure(assets.every(a=>policy.start>=a.prices[0].date&&policy.end<=a.prices[a.prices.length-1].date),
    'Choose dates inside the available history for all holdings.');
  const buys=contributionDates(dates,policy.start,last,!!policy.monthly);
  const scheduled=new Set(buys);
  const flows:{date:string;kind:string;id:string;amount:number;units:number}[]=[];
  const holdings=assets.map(a=>{
    const marks=priceMap(a.prices);
    const events=a.actions.filter(e=>e.date>first&&e.date<=last).sort((x,y)=>x.date.localeCompare(y.date));
    const seen=new Set<string>();
    for(const e of events){
      if(e.type==='Dividend'&&policy.dividends==='exclude')continue;
      ensure(isDay(e.date)&&marks.has(e.date),'An action has no corresponding trading day.');
      ensure(!seen.has(e.date+e.type),'Ambiguous corporate actions. Choose another period.');
      seen.add(e.date+e.type);
      if(e.type==='Dividend'){
        ensure(positive(e.amount)&&(!e.currency||e.currency===a.currency),'Check the dividend currency or use price return.');
        ensure(e.paid&&isDay(e.paid)&&e.paid>=e.date,'A payment date is missing or invalid. Choose price return.');
      } else ensure(positive(e.from)&&positive(e.to),'Invalid split ratio.');
    }
    return {a,marks,units:0,events,index:0,due:[] as {paid:string;amount:number}[]};
  });
  const timeline=Array.from(new Set(assets.flatMap(a=>a.prices.filter(p=>p.date>=first&&p.date<=last).map(p=>p.date)))).sort();
  const common=new Set(dates);
  let reserve=policy.budget, cash=0, income=0, peak=policy.budget, drawdown=0, fees=0;
  let previousYear=first.slice(0,4);
  const curve:Day[]=[];
  for(const date of timeline){
    for(const h of holdings){
      const price=h.marks.get(date);
      if(!price)continue;
      const today:Action[]=[];
      while(h.events[h.index]?.date===date)today.push(h.events[h.index++]);
      for(const e of today)if(e.type==='Split'){
        h.units*=e.to/e.from;
        flows.push({date,id:h.a.id,kind:'Split',amount:0,units:h.units});
      }
      for(const e of today)if(e.type==='Dividend'&&policy.dividends!=='exclude'){
        h.due.push({paid:e.paid!,amount:e.amount*h.units});
      }
      h.due=h.due.filter(event=>{
        if(event.paid>date)return true;
        income+=event.amount;
        if(policy.dividends==='cash')cash+=event.amount;
        else {
          h.units+=event.amount*(1-fee)/price;
          fees+=event.amount*fee;
        }
        flows.push({date,id:h.a.id,kind:policy.dividends==='cash'?'Dividend':'Reinvest',amount:event.amount,units:h.units});
        return false;
      });
    }
    if(!common.has(date))continue;
    if(scheduled.has(date)){
      const size=policy.budget/buys.length;
      reserve-=size;
      fees+=size*fee;
      for(const h of holdings){
        const amount=size*h.a.weight/100;
        h.units+=amount*(1-fee)/h.marks.get(date)!;
        flows.push({date,id:h.a.id,kind:'Buy',amount,units:h.units});
      }
    }
    const invested=holdings.reduce((v,h)=>v+h.units*h.marks.get(date)!,0);
    if(policy.rebalance&&date.slice(0,4)!==previousYear){
      // Solve the target portfolio after proportional fees on both sides.
      let net=invested;
      for(let i=0;i<80;i++){
        const cost=holdings.reduce((s,h)=>s+Math.abs(net*h.a.weight/100-h.units*h.marks.get(date)!)*fee,0);
        const next=invested-cost;
        if(Math.abs(net-next)<1e-8){net=next;break;}
        net=next;
      }
      ensure(net>=0&&Math.abs(net+holdings.reduce((s,h)=>s+Math.abs(net*h.a.weight/100-h.units*h.marks.get(date)!)*fee,0)-invested)<1e-6,'Check the rebalance fee.');
      fees+=invested-net;
      for(const h of holdings){
        const target=net*h.a.weight/100;
        const amount=target-h.units*h.marks.get(date)!;
        h.units=target/h.marks.get(date)!;
        if(Math.abs(amount)>1e-8)flows.push({date,id:h.a.id,kind:'Rebalance',amount,units:h.units});
      }
      previousYear=date.slice(0,4);
    }
    const pending=holdings.reduce((v,h)=>v+h.due.reduce((s,e)=>s+e.amount,0),0);
    const value=holdings.reduce((v,h)=>v+h.units*h.marks.get(date)!,cash+reserve+pending);
    ensure(positive(value),'The portfolio valuation is outside the supported range.');
    peak=Math.max(peak,value);
    drawdown=Math.min(drawdown,(value/peak-1)*100);
    curve.push({date,v:value});
  }
  const value=curve[curve.length-1].v;
  const years=(utc(last)-utc(first))/31556952000;
  return {first,last,buys:buys.length,value,gain:value-policy.budget,change:100*(value/policy.budget-1),
    cagr:years>=1?(Math.pow(value/policy.budget,1/years)-1)*100:null,drawdown,fees,curve,flows,income,cash,
    pending:holdings.reduce((s,h)=>s+h.due.reduce((v,e)=>v+e.amount,0),0),
    holdings:holdings.map(h=>({id:h.a.id,units:h.units,value:h.units*h.marks.get(last)!}))};
}
