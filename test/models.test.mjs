import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {fields,calculate,defaults,amountText,allocateMoney,grams,metalValue,ratioForDay} from '../dist/index.js';

const report = (model, patch={}) => calculate(model,{...defaults(model), ...patch});
const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const catalog=JSON.parse(read('catalog.json'));
const version=JSON.parse(read('package.json')).version;
const outputs={
  cd:'$10,450.00','roth-ira':'$190,774.88','future-value':'$190,774.88','401k-match':'$1,600.00',
  'mortgage-recast':'$1,707.40','mortgage-payoff':'2043-03-01','treasury-bill':'$9,892.57',
  'stock-profit':'$1,496.00','stock-split':'400','dividend-yield':'4.00%',
  'portfolio-rebalancing':'$1,300.00','bond-yield':'5.39%',
};
for (const key of Object.keys(fields)) test(key+' validates all fields and reports money in cents',()=>{
  const r=report(key);
  assert.equal(r.value,outputs[key]);
  assert.ok(r.rows.length && r.rows.every(x=>x.length===r.columns.length));
  assert.doesNotMatch(JSON.stringify(r),/\$[\d,]+\.\d{3}|NaN|Infinity/);
  for(const field of fields[key]) assert.throws(()=>report(key,{[field.key]:''}),RangeError);
});
test('gold and silver retain precision through valuation',()=>{
  const gold=metalValue(10,'g',18/24,3606.28,1,5,95);
  assert.equal(gold.fineGrams,7.5);
  assert.equal(amountText(gold.melt),'869.58');
  assert.equal(amountText(gold.payout),'826.11');
  const silver=metalValue(1,'oz',.925,41.642,1,0,90);
  assert.equal(silver.fineGrams,grams*.925);
  assert.equal(amountText(silver.melt),'38.52');
  assert.equal(metalValue(1,'g',2,10,1,0,100),null);
  assert.equal(metalValue(1,'lb',.75,10,1,0,100),null);
  assert.equal(metalValue(1,'oz',.75,10,1,0,120),null);
  assert.equal(ratioForDay({timestamp:'2026-04-01',price:10},{timestamp:'2026-04-02',price:1}),null);
});
test('allocate leftover cents consistently with the allocation calculator',()=>{
  assert.deepEqual(allocateMoney(100.01,[25,25,25,25]),[25.01,25,25,25]);
  assert.deepEqual(allocateMoney(10,[1,2,3]),[1.67,3.33,5]);
  assert.deepEqual(allocateMoney(0,[0,0]),[0,0]);
  assert.throws(()=>allocateMoney(10,[-1,2]),RangeError);
  assert.throws(()=>allocateMoney(10,[0]),RangeError);
  assert.equal(amountText(-0.0001),'0.00');
  assert.equal(amountText(1.005),'1.01');
  const rows=report('portfolio-rebalancing',{deposit:'100.01',holding0:'0',holding1:'0',holding2:'0',holding3:'0',
    weight0:'25',weight1:'25',weight2:'25',weight3:'25'}).rows;
  assert.deepEqual(rows.map(r=>r[3]),['$25.01','$25.00','$25.00','$25.00']);
});
test('calendar dates and interest assumptions',()=>{
  assert.deepEqual(report('cd',{date:'2028-01-31',months:'2',apy:'0'}).rows.map(r=>r[0]),['2028-02-29','2028-03-31']);
  assert.throws(()=>report('cd',{date:'2027-02-29'}),RangeError);
  assert.equal(report('treasury-bill',{days:'90',discount:'4'}).value,'$9,900.00');
  assert.equal(report('bond-yield',{cost:'1000'}).value,'5.00%');
  assert.equal(report('future-value',{growth:'0',years:'1'}).value,'$14,200.00');
  assert.equal(report('roth-ira',{monthly:'0'}).value,'$32,071.35');
  assert.equal(report('401k-match',{deferral:'8'}).value,'$2,400.00');
});
test('early payoff and recast with zero interest',()=>{
  const loan={principal:'12000',months:'12',lump:'6000',rate:'0',extra:'0'};
  assert.equal(report('mortgage-recast',loan).value,'$500.00');
  assert.equal(report('mortgage-payoff',loan).rows.length,6);
  assert.equal(report('mortgage-payoff',{...loan,lump:'12000'}).value,'Paid today');
});
test('share counts preserve fractions but prices do not display sub-cent digits',()=>{
  const split=report('stock-split',{newUnits:'1',oldUnits:'3',shares:'1',price:'1.45678'});
  assert.equal(split.value,'0.333333');
  assert.equal(split.rows[0][2],'$1.46');
  assert.equal(split.rows[1][2],'$4.37');
  assert.equal(report('stock-profit',{shares:'3',buy:'10',entry:'1',exit:'0'}).metrics[2][1],'$10.33');
  assert.equal(report('dividend-yield',{dividend:'0'}).value,'0.00%');
});
test('every model has a live URL, source, current version and offline example',()=>{
  const models=catalog.filter(x=>x.repo==='ipulse-finance-tools');
  assert.deepEqual(models.map(x=>x.model).sort(),[...Object.keys(fields),'gold','silver','history','spy-return','backtest','salary'].sort());
  assert.equal(new Set(catalog.map(x=>x.path)).size,catalog.length);
  const md=read('README.md'), html=read('demo.html');
  for(const entry of catalog) {
    assert.match(entry.path,/^\/tools\/[a-z0-9-]+$/);
    assert.ok(md.includes('(https://ipulseai.com'+entry.path+')'));
    assert.ok(md.includes('/'+entry.repo+'/releases/tag/v'+entry.version+')'));
    if(entry.model){
      assert.equal(entry.version,version);
      assert.ok(html.includes(entry.path));
    }
  }
  new Script(html.match(/<script type="module">([\s\S]*)<\/script>/)[1]);
});
