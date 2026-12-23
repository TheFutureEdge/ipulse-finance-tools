import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backtest,splitBasis,purchasingPower,matchedRatio,sharedWindow} from '../dist/index.js';
const days=['2020-01-31','2020-02-03','2020-03-02','2020-03-31','2021-01-04'];
const asset=(vs=[100,50,50,55,60],actions=[],id='A',weight=100)=>({id,currency:'USD',weight,actions,prices:vs.map((v,i)=>({date:days[i],v}))});
const policy={budget:1000,start:days[0],end:days[4],dividends:'exclude'};
const split={type:'Split',from:1,to:2,date:days[1]};
const div={type:'Dividend',amount:1,date:days[2],paid:'2020-03-29',currency:'USD'};
const a=asset(undefined,[split,div]);
test('split adjusted chart and raw ledger agree',()=>{
  const basis=splitBasis(a.prices,a.actions,days[4]);
  assert.deepEqual(basis.map(x=>x.v),[50,50,50,55,60]);
  const r=backtest([a],policy);
  assert.equal(r.value,1200);assert.equal(r.income,0);assert.equal(r.drawdown,0);
  assert.equal(backtest([asset([10,50,50,40,30],[{...split,from:5,to:1}])],policy).value,600);
});
test('ex-date entitlement, unpaid cash and next available reinvestment',()=>{
  const cash={...policy,dividends:'cash'};
  const hold=backtest([a],cash);
  assert.equal(hold.value,1220);assert.equal(hold.cash,20);
  assert.equal(backtest([a],{...cash,end:days[2]}).pending,20);
  const drip=backtest([a],{...cash,dividends:'reinvest'});
  assert.ok(Math.abs(drip.value-(1200+20*60/55))<1e-9);
  assert.equal(drip.flows.at(-1).date,days[3]);
  assert.equal(backtest([a],{...cash,start:days[2]}).income,0);
  assert.throws(()=>backtest([asset(undefined,[{...div,paid:null}])],cash));
});
test('monthly anniversary is anchored to original month-end, with next-session execution',()=>{
  const r=backtest([a],{...policy,end:days[3],monthly:true});
  assert.deepEqual(r.flows.filter(f=>f.kind==='Buy').map(f=>f.date),[days[0],days[2],days[3]]);
  assert.equal(r.buys,3);
  assert.ok(Math.abs(r.value-1000*(1.1+1.1+1)/3)<1e-8);
});
test('two holdings trade once a year and retain their weights net of fees',()=>{
  const pair=[asset(undefined,[],'A',50),asset([100,110,120,125,130],[],'B',50)];
  const r=backtest(pair,{...policy,rebalance:true,feePercent:1});
  assert.ok(r.fees>10);assert.equal(r.flows.length,4);
  assert.ok(Math.abs(r.holdings[0].value-r.holdings[1].value)<1e-8);
  assert.ok(Math.abs(r.value+r.fees-950.5)<1e-6);
  assert.throws(()=>backtest([{...pair[0],currency:'GBP'},pair[1]],policy));
  assert.throws(()=>backtest([pair[0]],policy));
});
test('validates common dates, CPI and date-matched ratios',()=>{
  const p=a.prices;
  assert.equal(sharedWindow([p,p.slice(1)],days[0],days[3]).first,days[1]);
  assert.equal(matchedRatio(p,p.slice(1))[0].v,1);
  assert.equal(purchasingPower(80000,100,110).equivalent,88000);
  assert.throws(()=>purchasingPower(10,0,3));
  assert.throws(()=>backtest([asset([100,0])],policy));
  assert.throws(()=>backtest([a],{...policy,start:'1990-01-01'}));
});
