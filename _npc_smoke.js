// NPC速览 EJS 渲染冒烟测试：三时间点验证阶段/未来身份/青年过滤
const fs = require('fs');
const src = fs.readFileSync('世界书/角色/NPC速览.yaml', 'utf-8');
const m = src.match(/<% \(([\s\S]*?)\)\s*;\s*%>/);
if (!m) { console.error('EJS 块未匹配到'); process.exit(1); }
function render(y, mo) {
  let out = [];
  const getvar = (p) => String(p).includes('世界.日期') ? ('圣光历' + y + '年' + mo + '月1日') : undefined;
  new Function('getvar', 'print', '(' + m[1] + ')')(getvar, s => out.push(s));
  return out.join('\n');
}
for (const [y, mo] of [[1497, 9], [1505, 6], [1520, 1]]) {
  console.log('════════ 圣光历' + y + '年' + mo + '月 ════════');
  const lines = render(y, mo).split('\n');
  let inFree = false, fut = 0, free = 0;
  lines.forEach(l => {
    if (/^  \S/.test(l)) inFree = l.startsWith('  游离势力');
    if (inFree && l.trim()) { console.log(l); free++; }
    if (l.includes('将成为')) { fut++; if (!inFree) console.log('  [未来] ' + l.trim()); }
  });
  console.log('  ↳ 游离势力在列: ' + free + ' 行 | 含"将成为": ' + fut + ' 行');
}
