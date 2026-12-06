const md = require('./_mdt.cjs');
const render = md.__replaceMathForTest || md.replaceMath || null;
console.log('导出:', Object.keys(md));
