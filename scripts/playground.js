const selector = document.querySelector('#tool');
const form = document.querySelector('#inputs');
const make = (tag,text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
for (const tool of tools) selector.add(new Option(tool.title,tool.model));
function itemFields(gold) {
  return [
    ['weight','Weight in grams',10], ['grade',gold?'Karat':'Fineness per thousand',gold?18:925],
    ['price','Price per troy ounce (USD)',gold?3606.28:30],['premium','Purchase premium (%)',5],['payout','Dealer payout (%)',95]
  ].map(([key,label,value])=>({key,label,value}));
}
function bullion(data,gold) {
  if(Object.values(data).some(x=>!x.trim())) throw RangeError('Fill in each field.');
  const value = metalValue(+data.weight,'g',+data.grade/(gold?24:1000),+data.price,1,+data.premium,+data.payout);
  if(!value) throw RangeError('Check the weight, purity, price and percentages.');
  return {headline:'Estimated melt value',value:money(value.melt),
    metrics:[['Fine grams',qty.format(value.fineGrams)],['Purchase cost',money(value.cost)],
      ['Dealer payout',money(value.payout)],['Spread',money(value.spread)]],
    note:'Enter a quote in US dollars per troy ounce. Payout is a percentage of melt value.'};
}
function update() {
  const id = selector.value;
  const data = Object.fromEntries(new FormData(form));
  const total = document.querySelector('#total'), metrics = document.querySelector('dl');
  const table = document.querySelector('table'), note = document.querySelector('#note');
  metrics.replaceChildren();
  table.replaceChildren();
  note.textContent='';
  try {
    const result = fields[id] ? calculate(id,data) : bullion(data,id==='gold');
    total.replaceChildren(make('h2',result.headline),make('strong',result.value));
    for(const [k,v] of result.metrics) metrics.append(make('dt',k),make('dd',v));
    note.textContent=result.note;
    if(result.columns) {
      const header = table.createTHead().insertRow();
      for(const name of result.columns) header.append(make('th',name));
      const body = table.createTBody();
      for(const values of result.rows) {
        const row = body.insertRow();
        for(const cell of values) row.insertCell().textContent = cell;
      }
    }
  } catch(error) { total.textContent=error.message; }
}
function selectTool() {
  const id=selector.value;
  document.querySelector('#online').href='https://ipulseai.com'+tools.find(t=>t.model===id).path;
  form.replaceChildren();
  for(const field of fields[id] ?? itemFields(id==='gold')) {
    const label=make('label',field.label);
    const input=document.createElement('input');
    input.type=field.date?'date':'number';
    input.step=field.date||field.whole?'1':'any';
    input.name=field.key;
    input.value=field.value;
    label.append(input);
    form.append(label);
  }
  update();
}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('input',update);
selector.addEventListener('change',selectTool);
selectTool();
