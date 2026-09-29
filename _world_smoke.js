// worlds/伊瑟利亚3.4.json 修补版冒烟测试
// 重点新增：⑤⑥ 同条目重复编译（模拟 At Depth 条目被楼层渲染+世界书批次各编译一遍）
const fs = require('fs');

function compile(content) {
  const segs = [], codes = [];
  const re = /<%([-_=#]?)([\s\S]*?)[-_]?%>/g;
  let last = 0, m;
  while ((m = re.exec(content))) {
    segs.push(content.slice(last, m.index));
    codes.push([m[1], m[2]]);
    last = re.lastIndex;
  }
  segs.push(content.slice(last));
  let js = '';
  for (let i = 0; i < segs.length; i++) {
    if (segs[i]) js += 'out.push(' + JSON.stringify(segs[i]) + ');\n';
    if (i < codes.length) {
      const [flag, c] = codes[i];
      if (flag === '#') continue;
      if (flag === '=') js += 'out.push(String(' + c.trim() + '));\n';
      else if (flag === '-') js += 'out.push(String(' + c.trim() + '));\n';
      else js += c + '\n';
    }
  }
  return js;
}

const MOCK_STAT = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\_mock_stat.json`, 'utf-8'));
function mockGetvar(path, opts) {
  const def = (opts && opts.defaults !== undefined) ? opts.defaults : undefined;
  const m = String(path).match(/^stat_data\.?(.*)$/);
  if (!m) return def;
  const parts = m[1] ? m[1].split('.') : [];
  let cur = MOCK_STAT;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return def;
    cur = cur[p];
  }
  return cur === undefined ? def : cur;
}
const _ = { get: (o, p, dflt) => String(p).split('.').reduce((a, k) => (a == null || a[k] === undefined ? dflt : a[k]), o) };

const wb = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\SillyTavern\data\default-user\worlds\伊瑟利亚3.4.json`, 'utf-8')).entries;
const all = Object.values(wb).filter(e => !e.disable && (e.content || '').includes('<%'));
const blue = all.filter(e => e.constant === true);
const green = all.filter(e => e.constant !== true);
console.log('启用含EJS条目:', all.length, '(蓝', blue.length, '/ 绿', green.length, ')');

async function runOne(tag, content) {
  const out = [];
  try {
    const js = compile(content);
    const fn = new Function('getvar', '_', 'print', 'out', 'stat_data', 'return (async () => {' + js + '\n})();');
    await fn(mockGetvar, _, (...a) => out.push(a.join(' ')), out, MOCK_STAT);
    return { ok: true, len: out.join('').length };
  } catch (err) {
    return { ok: false, err: err.message };
  }
}

(async () => {
  let hardFail = 0;

  console.log('\n═══ ① 单条编译 ═══');
  let f1 = 0;
  for (const e of all) {
    const r = await runOne(e.comment, e.content);
    if (!r.ok) { f1++; console.log('  ✗', e.comment, '→', r.err.slice(0, 120)); }
  }
  console.log('  单条: FAIL', f1, '/', all.length); hardFail += f1;

  console.log('\n═══ ② 蓝灯全量拼接 ═══');
  const merged = blue.map(e => e.content).join('\n');
  const r2 = await runOne('(蓝灯全量)', merged);
  console.log('  结果:', r2.ok ? 'PASS (输出' + r2.len + '字)' : '✗ ' + r2.err);
  if (!r2.ok) hardFail++;

  console.log('\n═══ ③ 蓝灯 + 单绿灯 ═══');
  let f3 = 0;
  for (const e of green) {
    const r = await runOne(e.comment, merged + '\n' + e.content);
    if (!r.ok) { f3++; console.log('  ✗ 蓝灯+' + e.comment, '→', r.err.slice(0, 120)); }
  }
  console.log('  绿灯数:', green.length, '| 组合失败:', f3); hardFail += f3;

  console.log('\n═══ ④ 全量拼接（蓝+绿极限）═══');
  const r4 = await runOne('(全量)', all.map(e => e.content).join('\n'));
  console.log('  结果:', r4.ok ? 'PASS' : '✗ ' + r4.err);
  if (!r4.ok) hardFail++;

  console.log('\n═══ ⑤ 真实场景：At Depth 条目 ×2（楼层渲染+世界书批次双路径）+ 其他 ×1 ═══');
  const atDepth = all.filter(e => e.position === 4);
  const others = all.filter(e => e.position !== 4);
  console.log('  AtDepth条目:', atDepth.map(e => e.comment).join(' | '));
  const merged5 = atDepth.concat(atDepth).concat(others).map(e => e.content).join('\n');
  const r5 = await runOne('(AtDepth×2+其他)', merged5);
  console.log('  结果:', r5.ok ? 'PASS (var 重复声明合法，输出' + r5.len + '字)' : '✗ ' + r5.err);
  if (!r5.ok) hardFail++;

  console.log('\n═══ ⑥ 全量 ×2 极限（超纲观察项：非AtDepth条目实际不会被双重编译）═══');
  const allC = all.map(e => e.content).join('\n');
  const r6 = await runOne('(全量×2)', allC + '\n' + allC);
  console.log('  结果:', r6.ok ? 'PASS' : '△ ' + r6.err + '（非AtDepth条目的const，实际场景不触及）');

  console.log('\n═══════ 总结: ' + (hardFail ? '✗ FAIL ×' + hardFail : '✅ 全部通过') + ' ═══════');
  process.exit(hardFail ? 1 : 0);
})();
