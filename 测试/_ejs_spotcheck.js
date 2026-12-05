// 地点时间线边界渲染抽查：对 15 条地点在代表年份渲染，打印【年代标签】首行，核对切换正确
const fs = require('fs');
const path = require('path');
const ejs = require(String.raw`G:\酒馆\SillyTavern\data\default-user\extensions\ST-Prompt-Template\src\3rdparty\ejs.js`);
const _ = require(String.raw`G:\酒馆\编写模板\node_modules\lodash`);
const WORLDS = String.raw`G:\酒馆\SillyTavern\data\default-user\worlds\伊瑟利亚3.7.json`;
const MOCK = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\_mock_stat.json`, 'utf-8'));
const clone = o => JSON.parse(JSON.stringify(o));

const LOCS = ['地点/奥尔德南帝国','地点/阿尔比恩王国/东境','地点/阿尔比恩王国/南境','地点/阿尔比恩王国/西境','地点/阿尔比恩王国/北境','地点/卡兰蒂亚合众城邦','地点/阿尔卡纳','地点/多尔海姆','地点/尼弗海姆','地点/希尔凡蒂尔','地点/涅瑞廷','地点/艾瑟尔邦联','地点/乌尔加特汗国','地点/乌克坎'];
// 用真实条目名（乌尔坎条目标题）
const YEARS = [1410, 1450, 1465, 1480, 1490, 1494, 1497, 1500];
const EJS_OPTS = { async: true, _with: true, outputFunctionName: 'print', localsName: 'locals', client: true };

function makeGetvar(stat) {
  return (key, opts) => {
    const def = opts && opts.defaults !== undefined ? opts.defaults : undefined;
    if (key == null) return stat;
    const k = String(key);
    if (k === 'stat_data') return stat;
    if (k.startsWith('stat_data.')) {
      let cur = stat; for (const p of k.slice(10).split('.')) { if (cur == null || typeof cur !== 'object') return def; cur = cur[p]; }
      return cur === undefined ? def : cur;
    }
    return def;
  };
}
async function render(content, year) {
  const stat = clone(MOCK); stat.世界.日期 = `圣光历${year}年6月15日`;
  const env = { _, console, toastr: {}, stat_data: stat, variables: { stat_data: stat }, getvar: makeGetvar(stat),
    setvar(){}, incvar(){}, decvar(){}, getwi: async()=>'', getWorldInfo: async()=>'', getchar: async()=>'',
    getpreset: async()=>'', define(){}, evalTemplate: async c=>c, jsonPatch(){}, parseJSON(s){try{return JSON.parse(s)}catch(e){return null}},
    getCharaData:()=>({}), getChatMessages:()=>[], SillyTavern:{getContext:()=>({})}, faker:{}, z:{}, $:()=>{}, print(){} };
  const fn = ejs.compile(content, EJS_OPTS);
  const out = await fn.call(env, env);
  const m = String(out).match(/【\d{4}[^】]*】/);
  return m ? m[0] : '(无年代标签)';
}
(async () => {
  const w = JSON.parse(fs.readFileSync(WORLDS, 'utf-8'));
  const byName = {};
  for (const e of Object.values(w.entries)) byName[e.comment] = e;
  const locs = Object.keys(byName).filter(n => n.startsWith('地点/') && (byName[n].content || '').includes('◆历史局势'));
  console.log('含◆历史局势的地点条目:', locs.length);
  console.log('条目'.padEnd(24), YEARS.map(y => String(y).padEnd(12)).join(''));
  for (const n of locs) {
    const e = byName[n];
    const row = [];
    for (const y of YEARS) {
      try { row.push(await render(e.content, y)); } catch (err) { row.push('ERR:' + String(err.message).slice(0, 20)); }
    }
    console.log(n.replace('地点/', '').padEnd(24), row.map(x => x.padEnd(12)).join(''));
  }
})();