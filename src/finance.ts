// SPDX-License-Identifier: MIT
// Copyright 2026 Future Edge Group FZE
// Pure calculations. Currency amounts use major units. Rates use 5 for 5%.
export type Field = {key:string; label:string; value:string; min:number; max:number; whole?:boolean; date?:boolean};
export type Result = {
  headline:string; value:string; metrics:[string,string][];
  columns:string[]; rows:(string|number)[][]; note:string;
};
// Keep decimal reporting separate from the model's intermediate values.
const plainCents = new Intl.NumberFormat('en-US', {
  useGrouping:false, minimumFractionDigits:2, maximumFractionDigits:2,
});
export function amountText(value:number) {
  if (!Number.isFinite(value)) throw RangeError('Expected a finite amount.');
  return plainCents.format(Math.abs(value)<0.005 ? 0 : value);
}

/** Allocate spendable cents by largest remainder. Ties follow input order. */
export function allocateMoney(total:number, weights:readonly number[]):number[] {
  const cents = Math.round(Number(amountText(total))*100);
  if (total<0 || !Number.isSafeInteger(cents) || weights.some(w=>!Number.isFinite(w) || w<0))
    throw RangeError('Enter a nonnegative budget and finite nonnegative weights.');
  if (!cents) return weights.map(()=>0);
  const sum = weights.reduce((a,b)=>a+b,0);
  if (!Number.isFinite(sum) || !sum) throw RangeError('Provide a positive total weight.');
  const exact = weights.map(w=>cents*(w/sum));
  const whole = exact.map(Math.floor);
  const left = cents-whole.reduce((a,b)=>a+b,0);
  const ranked = exact.map((n,i)=>({i, remainder:n-whole[i]}))
    .sort((a,b)=>b.remainder-a.remainder || a.i-b.i);
  for(let i=0;i<left;i++) whole[ranked[i].i]++;
  return whole.map(n=>n/100);
}

const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const qty = new Intl.NumberFormat('en-US',{maximumFractionDigits:6});
const money = (x:number) => usd.format(Math.abs(x)<0.005 ? 0 : x);
const pct = (x:number) => x.toFixed(2)+'%';
const f = (key:string,label:string,value:number,min=0,max=1e9,whole=false):Field =>
  ({key,label,value:String(value),min,max,whole});
const dt = (key:string,label:string):Field=>({...f(key,label,0),date:true,value:'2027-01-01'});
const rate = (key:string,label:string,value:number,max=100)=>f(key,label,value,0,max);
const length = (key:string,label:string,value:number,max=600)=>f(key,label,value,1,max,true);
const years=length('years','Years',20,80);
const growth=f('growth','Annual return (%)',6,-90,30);
const start=f('start','Starting balance ($)',10000);
const monthly=f('monthly','Monthly deposit ($)',350);
const loan=[f('principal','Remaining balance ($)',300000,1),rate('rate','Annual interest (%)',6,40),
  length('months','Months remaining',300),dt('date','Next payment date'),f('lump','Extra principal today ($)',35000)];
const shares=f('shares','Shares',100,.000001);
const price=f('price','Price per share ($)',50,.000001);
const billDays=length('days','Days to maturity',91,366);
const groups=['Stocks','Bonds','Cash','Other'];
const mix=groups.flatMap((s,i)=>[f('holding'+i,s+' ($)',[7600,2000,400,0][i]),rate('weight'+i,s+' target (%)',[60,30,10,0][i])]);

export const fields = {
  'cd':[f('deposit','Deposit ($)',10000,.01),rate('apy','Annual percentage yield (%)',4.5),dt('date','Deposit date'),length('months','Term in months',12,120)],
  'roth-ira':[start,monthly,years,growth,rate('inflation','Annual inflation (%)',2.5,25)],
  'future-value':[start,monthly,years,growth,rate('inflation','Annual inflation (%)',2.5,25)],
  '401k-match':[f('salary','Annual eligible pay ($)',80000,.01),rate('deferral','Your contribution (%)',4),rate('match','Employer match (%)',50,500),rate('cap','Match up to (% of pay)',6),years,growth],
  'mortgage-recast':[...loan,f('fee','Lender recast fee ($)',250)],
  'mortgage-payoff':[...loan,f('extra','Extra principal each month ($)',200)],
  'treasury-bill':[f('face','Face value ($)',10000,.01),rate('discount','Annual bank discount rate (%)',4.25,90),billDays],
  'stock-profit':[shares,f('buy','Purchase price ($)',40,.000001),f('sell','Sale price ($)',55),f('entry','Purchase costs ($)',2),f('exit','Sale costs ($)',2)],
  'stock-split':[shares,price,length('newUnits','New shares',4,10000),length('oldUnits','Old shares in ratio',1,10000)],
  'dividend-yield':[shares,price,f('dividend','Dividend per payment ($)',.5),length('periods','Payments per year',4,52),f('goal','Monthly income goal ($)',500)],
  'portfolio-rebalancing':[f('deposit','New cash ($)',500),...mix],
  'bond-yield':[f('face','Face value ($)',1000,.01),f('cost','Purchase price ($)',970,.01),rate('coupon','Annual coupon (%)',5),length('years','Years to maturity',10,60),length('frequency','Coupons per year',2,12)],
};
export type Model = keyof typeof fields;
export type Inputs = Record<string,string>;
export const defaults = (model:Model):Inputs=>Object.fromEntries(fields[model].map(field=>[field.key,field.value]));

function addMonths(date:string,n:number){
  const d=new Date(date+'T00:00:00Z'),day=d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth()+n+1,0);
  d.setUTCDate(Math.min(day,d.getUTCDate()));
  return d.toISOString().slice(0,10);
}
function balances(initial:number,monthly:number,years:number,annual:number){
  const factor=Math.pow(1+annual/100,1/12);
  let balance=initial;
  return Array.from({length:years},(_,i)=>{
    for(let m=0;m<12;m++)balance=balance*factor+monthly;
    return {year:i+1,principal:initial+monthly*12*(i+1),balance};
  });
}
function payment(principal:number,rate:number,n:number){
  return rate===0 ? principal/n : principal*rate/-Math.expm1(-n*Math.log1p(rate));
}
function amortize(p:number,r:number,due:number,n:number,date:string){
  let interest=0;
  const rows:Result['rows']=[];
  for(let i=0;i<n && p>1e-7;i++){
    const charge=p*r;
    const paid=i===n?p+charge:Math.min(due,p+charge);
    interest+=charge;
    p=Math.max(0,p+charge-paid);
    rows.push([addMonths(date,i),money(paid),money(paid-charge),money(charge),money(p)]);
  }
  return {interest,rows,months:rows.length,finish:String(rows.at(-1)?.[0]??'Paid today')};
}

export function calculate(model:Model,raw:Inputs):Result {
  const v:Record<string,number>={};
  for(const field of fields[model]){
    const val=raw[field.key]?.trim()??'';
    if(field.date){
      if(!/^(19|20|21)\d\d-\d\d-\d\d$/.test(val) || !Number.isFinite(Date.parse(val)) || addMonths(val,0)!==val)
        throw RangeError('Enter a valid date between 1900 and 2199.');
    } else {
      const x=Number(val);
      if(!val || !Number.isFinite(x) || x<field.min || x>field.max || (field.whole&&!Number.isInteger(x)))
        throw RangeError(field.label+' requires '+(field.whole?'a whole number ':'a value ')+'between '+field.min+' and '+field.max+'.');
      v[field.key]=x;
    }
  }
  switch(model){
    case 'cd': {
      const rows=Array.from({length:v.months},(_,i)=>{
        const date=addMonths(raw.date,i+1),days=(Date.parse(date)-Date.parse(raw.date))/86400000;
        const balance=v.deposit*(1+v.apy/100)**(days/365);
        return [date,days,money(balance-v.deposit),money(balance)];
      });
      const [date,days,interest,balance]=rows.at(-1)!;
      return {headline:'Value at maturity',value:String(balance),metrics:[['Interest earned',String(interest)],['Maturity date',String(date)],['Days invested',String(days)],['Initial deposit',money(v.deposit)]],
        columns:['Date','Days','Interest to date','Value'],rows,note:'APY already includes compounding. The estimate uses actual calendar days on a 365-day basis, with interest retained until maturity. Bank rounding, leap-year terms and early withdrawals can change the payout.'};
    }
    case 'roth-ira':
    case 'future-value': {
      const schedule=balances(v.start,v.monthly,v.years,v.growth);
      const {principal,balance}=schedule.at(-1)!;
      const real=(n:number,y:number)=>n/(1+v.inflation/100)**y;
      const extra=balances(v.start,v.monthly+100,v.years,v.growth).at(-1)!.balance-balance;
      const roth=model==='roth-ira';
      return {headline:roth?'Projected Roth IRA balance':'Future value',value:money(balance),
        metrics:[['Starting balance and deposits',money(principal)],['Investment gain',money(balance-principal)],['In today’s dollars',money(real(balance,v.years))],
          roth?['Annual deposits',money(v.monthly*12)]:['Added value from $100 more a month',money(extra)]],
        columns:['Year','Total paid in','Growth','Balance','Today’s dollars'],
        rows:schedule.map(s=>[s.year,money(s.principal),money(s.balance-s.principal),money(s.balance),money(real(s.balance,s.year))]),
        note:'Deposits arrive at month end. The annual effective return stays constant. '+(roth?'This projects an account using the amount you enter. Check eligibility and annual contribution limits separately. Taxes, conversions and withdrawals are excluded.':'Inflation reduces purchasing power. Returns are before personal taxes and fees.')};
    }
    case '401k-match': {
      const own=v.salary*v.deferral/100,match=v.salary*Math.min(v.deferral,v.cap)*v.match/10000;
      const full=v.salary*v.cap*v.match/10000;
      const total=balances(0,(own+match)/12,v.years,v.growth),solo=balances(0,own/12,v.years,v.growth);
      return {headline:'Annual employer contribution',value:money(match),metrics:[['Your annual contribution',money(own)],['Unclaimed annual match',money(full-match)],['Extra per month to earn full match',money(v.match?Math.max(0,v.salary*v.cap/100-own)/12:0)],['Balance including match',money(total.at(-1)!.balance)]],
        columns:['Year','Your deposits','Employer deposits','Without match','With match'],rows:total.map((s,i)=>[s.year,money(s.year*own),money(s.year*match),money(solo[i].balance),money(s.balance)]),
        note:'Assumes one matching tier, equal monthly deposits, constant pay and immediate vesting. Verify your employer’s schedule, compensation rules and applicable contribution limits.'};
    }
    case 'mortgage-recast':
    case 'mortgage-payoff': {
      const recast=model==='mortgage-recast';
      if(v.lump>v.principal || (recast && v.lump===v.principal))throw RangeError('Check the extra principal. A recast needs a positive remaining balance.');
      const r=v.rate/1200,due=payment(v.principal,r,v.months),p=v.principal-v.lump,base=amortize(v.principal,r,due,v.months,raw.date);
      const next=recast?payment(p,r,v.months):due+v.extra;
      const schedule=amortize(p,r,next,v.months,raw.date);
      const keep=amortize(p,r,due,v.months,raw.date);
      const saved=base.interest-schedule.interest-(v.fee??0);
      const metrics:Result['metrics']=[['Original monthly payment',money(due)],['Interest on new schedule',money(schedule.interest)],[recast?'Interest saved less fee':'Interest saved',money(saved)]];
      if(recast)metrics.push(['Monthly payment reduction',money(due-next)],['Keep original payment until',keep.finish],['Interest if you keep paying',money(keep.interest)]);
      else metrics.push(['Time saved',(base.months-schedule.months)+' months'],['Monthly payment with extra',money(p?next:0)],['Original final payment',base.finish]);
      return {headline:recast?'Recast monthly payment':'Last payment',value:recast?money(next):schedule.finish,metrics,
        columns:['Payment date','Payment','Principal','Interest','Balance'],rows:schedule.rows,
        note:'Fixed rate and monthly principal and interest only. Extra principal applies before the next interest period. Excludes taxes, insurance and penalties. '+(recast?'The lender must allow a recast. Its fee is paid separately.':'Extra monthly payments stop when the balance reaches zero.')};
    }
    case 'treasury-bill': {
      const cost=v.face*(1-v.discount/100*v.days/360),interest=v.face-cost,ret=interest/cost;
      return {headline:'Estimated purchase price',value:money(cost),metrics:[['Income at maturity',money(interest)],['Face value',money(v.face)],['Holding period return',pct(ret*100)],['Simple annualized return',pct(ret*36500/v.days)]],
        columns:['Days','Price','Income','Return'],rows:[...new Set([28,91,182,364,v.days])].sort((a,b)=>a-b).map(d=>{const x=v.face*(1-v.discount/100*d/360);return [d,money(x),money(v.face-x),pct(100*(v.face-x)/x)];}),
        note:'Each term uses your discount rate on a 360-day basis. Simple annualized return uses purchase price and 365 days. Enter an auction discount rate to estimate a specific purchase.'};
    }
    case 'stock-profit': {
      const cost=v.shares*v.buy+v.entry,net=v.shares*v.sell-v.exit,profit=net-cost,even=(cost+v.exit)/v.shares;
      return {headline:'Net profit or loss',value:money(profit),metrics:[['Cost including fees',money(cost)],['Sale proceeds after fees',money(net)],['Break-even price',money(even)],['Return on cost',pct(profit/cost*100)]],
        columns:['Sale price','Net proceeds','Profit or loss','Return'],rows:[.8,.9,1,1.1,1.2].map(factor=>{
          const proceeds=v.sell*factor*v.shares-v.exit;
          return [money(v.sell*factor),money(proceeds),money(proceeds-cost),pct((proceeds-cost)/cost*100)];
        }),note:'The table tests sale prices from 20% below to 20% above your price in 10% increments. Fees are per trade. Taxes and dividends are excluded.'};
    }
    case 'stock-split': {
      const ratio=v.newUnits/v.oldUnits,units=v.shares*ratio;
      return {headline:'Shares after split',value:qty.format(units),metrics:[['Equivalent price',money(v.price/ratio)],['Position value',money(v.shares*v.price)],['Whole units',qty.format(Math.floor(units))],['Fractional value',money((units-Math.floor(units))*v.price/ratio)]],
        columns:['Stage','Shares','Price','Value'],rows:[['Before',qty.format(v.shares),money(v.price),money(v.price*v.shares)],['After',qty.format(units),money(v.price/ratio),money(v.price*v.shares)]],
        note:'Use 4 new for 1 old for a four-for-one split, or 1 for 10 for a reverse split. The theoretical position value is unchanged. Fractional share treatment depends on the broker and issuer.'};
    }
    case 'dividend-yield': {
      const annual=v.dividend*v.periods,income=annual*v.shares;
      const needed=v.goal===0?'0':annual?qty.format(Math.ceil(v.goal*12/annual)):'No payout';
      return {headline:'Annual dividend yield',value:pct(100*annual/v.price),metrics:[['Annual income',money(income)],['Average monthly income',money(income/12)],['Cash per payment',money(v.dividend*v.shares)],['Whole shares for your goal',needed]],
        columns:['Payment','Cash','Cash to date'],rows:Array.from({length:v.periods},(_,i)=>[i+1,money(v.dividend*v.shares),money((i+1)*v.dividend*v.shares)]),
        note:'Yield uses the current price and a constant payout. Actual payments may change or stop. The monthly average spreads the annual total across 12 months.'};
    }
    case 'portfolio-rebalancing': {
      const holdings=groups.map((_,i)=>Number(amountText(v['holding'+i])));
      const targets=groups.map((_,i)=>v['weight'+i]);
      const deposit=Number(amountText(v.deposit));
      const sum=(x:number[])=>x.reduce((a,b)=>a+b,0);
      if(Math.abs(sum(targets)-100)>1e-7)throw RangeError('Target weights must add up to 100%. Current total is '+pct(sum(targets))+'.');
      const total=sum(holdings)+deposit;
      if(total<=0)throw RangeError('Add a position or a deposit first.');
      const targetAmounts=allocateMoney(total,targets);
      const delta=targetAmounts.map((value,i)=>Number(amountText(value-holdings[i])));
      const buys=sum(delta.map(x=>Math.max(0,x)));
      const cash=allocateMoney(deposit,delta.map(x=>Math.max(0,x)));
      return {headline:'Sales needed to reach target',value:money(Math.max(0,buys-deposit)),metrics:[['Portfolio after deposit',money(total)],['Total purchases',money(buys)],['New cash',money(deposit)],['Largest drift with cash only',Math.max(...delta.map((x,i)=>Math.abs(x-cash[i])/total*100)).toFixed(2)+' pp']],
        columns:['Asset','Target','Buy / sell (−)','Cash only','Weight with cash only'],rows:groups.map((name,i)=>[name,money(targetAmounts[i]),money(delta[i]),money(cash[i]),pct((holdings[i]+cash[i])/total*100)]),
        note:'The trade column reaches your target weights. The cash-only column divides your deposit in proportion to shortfalls without selling. Fractional trades, before costs and taxes. Remaining cents go to the largest fractional remainders.'};
    }
    case 'bond-yield': {
      if(![1,2,4,12].includes(v.frequency))throw RangeError('Choose 1, 2, 4 or 12 payments per year.');
      const coupon=v.face*v.coupon/(100*v.frequency),n=v.years*v.frequency;
      const priceAt=(y:number)=>y===0?v.face+coupon*n:coupon*(-Math.expm1(-n*Math.log1p(y)))/y+v.face*(1+y)**(-n);
      let low=-1,high=1;
      while(priceAt(high)>v.cost)high*=2;
      for(let k=0;k<120;k++){const mid=(low+high)/2;if(priceAt(mid)>v.cost)low=mid;else high=mid;}
      const y=(low+high)/2;
      return {headline:'Annual yield to maturity',value:pct(y*100*v.frequency),metrics:[['Current yield',pct(coupon*v.frequency/v.cost*100)],['Coupon payment',money(coupon)],['Coupons to maturity',money(coupon*n)],['Redemption gain or loss',money(v.face-v.cost)]],
        columns:['Period','Coupon','Principal','Cash flow'],rows:Array.from({length:n},(_,i)=>[i+1,money(coupon),money(i+1===n?v.face:0),money(coupon+(i+1===n?v.face:0))]),
        note:'The estimate solves for the periodic discount rate and multiplies by payment frequency. Assumes settlement on a coupon date, full redemption at par, no call, default, tax or accrued interest.'};
    }
  }
}
