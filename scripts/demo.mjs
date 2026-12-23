import {readFileSync, writeFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
const bundled = ['finance','metals','history'].map(id => id==='history' ? 'const {backtest,purchasingPower}=(()=>{'+read('dist/history.js').replace(/^export /gm,'')+';return {backtest,purchasingPower}})();' : read('dist/'+id+'.js').replace(/^export /gm, '')).join('\n');
const tools = JSON.parse(read('catalog.json')).filter(row=>row.model);
const source = 'const tools = '+JSON.stringify(tools)+';\n'+bundled+'\n'+read('scripts/playground.js');
writeFileSync(new URL('../demo.html',import.meta.url), read('scripts/demo.html').replace('/* bundle */',()=>source));
