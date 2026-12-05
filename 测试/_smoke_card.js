// DLC修复后冒烟：直接对 bundle 产物（卡内 character_book）跑 EJS 编译
// 用法: node _smoke_card.js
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

// 读卡
const card = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆.json.png`, 'utf-8'));
const entries = card.data.character_book.entries;
console.log('卡条目总数:', entries.length, '(期望 341)');
console.log('卡名:', card.data.name, '| 版本:', card.data.character_version);

const all = entries.filter(e => e.enabled && (e.content || '').includes('<%'));
const blue = all.filter(e => e.constant === true);
const green = all.filter(e => e.constant !== true);
console.log('启用含EJS条目:', all.length, '(蓝', blue.length, '/ 绿', green.length, ')');

async function runOne(tag, content, getvarFn) {
  const out = [];
  try {
    const js = compile(content);
    const fn = new Function('getvar', '_', 'print', 'out', 'stat_data', 'return (async () => {' + js + '\n})();');
    await fn(getvarFn || mockGetvar, _, (...a) => out.push(a.join(' ')), out, MOCK_STAT);
    return { ok: true, out: out.join('') };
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
    if (!r.ok) { f1++; console.log('  ✗', e.comment, '→', r.err.slice(0, 160)); }
  }
  console.log('  单条: FAIL', f1, '/', all.length); hardFail += f1;

  console.log('\n═══ ② 蓝灯全量拼接 ═══');
  const merged = blue.map(e => e.content).join('\n');
  const r2 = await runOne('(蓝灯全量)', merged);
  console.log('  结果:', r2.ok ? 'PASS (输出' + r2.out.length + '字)' : '✗ ' + r2.err);
  if (!r2.ok) hardFail++;

  console.log('\n═══ ③ 蓝灯 + 单绿灯 ═══');
  let f3 = 0;
  for (const e of green) {
    const r = await runOne(e.comment, merged + '\n' + e.content);
    if (!r.ok) { f3++; console.log('  ✗ 蓝灯+' + e.comment, '→', r.err.slice(0, 160)); }
  }
  console.log('  绿灯数:', green.length, '| 组合失败:', f3); hardFail += f3;

  console.log('\n═══ ④ 全量拼接 ═══');
  const r4 = await runOne('(全量)', all.map(e => e.content).join('\n'));
  console.log('  结果:', r4.ok ? 'PASS' : '✗ ' + r4.err);
  if (!r4.ok) hardFail++;

  console.log('\n═══ ⑤ 纪元触发器 · IF门禁双分支 ═══');
  const era = entries.find(e => e.comment === '纪元触发器');
  if (!era) { console.log('  ✗ 找不到纪元触发器条目'); hardFail++; }
  else {
    const rOff = await runOne('(IF线=关)', era.content);
    const rOn = await runOne('(IF线=开)', era.content, (path, opts) => {
      if (String(path) === '终焉纪元IF线') return true;
      return mockGetvar(path, opts);
    });
    console.log('  IF线=关: ' + (rOff.ok ? `PASS, 输出${rOff.out.length}字, 含大时钟=${rOff.out.includes('大时钟') || rOff.out.includes('纪元轨迹')}` : '✗ ' + rOff.err));
    console.log('  IF线=开: ' + (rOn.ok ? `PASS, 输出${rOn.out.length}字, 含停用提示=${rOn.out.includes('主线世界动态条目已停用')}, 无势力动态=${!rOn.out.includes('势力动态')}` : '✗ ' + rOn.err));
    if (!rOff.ok || !rOn.ok) hardFail++;
    else {
      if (!rOff.out.includes('纪元轨迹')) { console.log('  ✗ IF线=关时应输出主线内容'); hardFail++; }
      if (!rOn.out.includes('主线世界动态条目已停用') || rOn.out.includes('势力动态')) { console.log('  ✗ IF线=开时门禁未生效'); hardFail++; }
    }
  }

  console.log('\n═══ ⑥ 咩咩DLC 新条目编译 ═══');
  for (const nm of ['[DLC]咩咩大陆', '[DLC]咩咩大陆/乌云魔王', '[DLC]咩咩大陆/主要NPC']) {
    const e = entries.find(x => x.comment === nm);
    if (!e) { console.log('  ✗ 缺条目', nm); hardFail++; continue; }
    const r = await runOne(nm, e.content);
    console.log(`  ${nm}: ${r.ok ? 'PASS (' + r.out.length + '字)' : '✗ ' + r.err}`);
    if (!r.ok) hardFail++;
  }
  const bridge = entries.find(x => x.comment === '[DLC]咩咩大陆');
  if (bridge && !bridge.content.includes('与主大陆协议桥接')) { console.log('  ✗ 桥接规则缺失'); hardFail++; }
  const baluba = entries.find(x => x.comment === '[DLC]咩咩大陆/乌云魔王');
  if (baluba && !baluba.content.includes('战斗数据（演出参考')) { console.log('  ✗ 乌云魔王结构化缺失'); hardFail++; }

  console.log('\n═══ ⑦ 死条目确认 ═══');
  for (const nm of ['DLC开启', '[DLC]咩咩大陆/职业技能树', '[DLC]大炎王朝/EJS职业控制器']) {
    const e = entries.find(x => x.comment === nm);
    console.log(`  ${nm}: ${e ? '✗ 仍存在!' : '已移除 ✓'}`);
    if (e) hardFail++;
  }

  console.log('\n═══════ 总结: ' + (hardFail ? '✗ FAIL ×' + hardFail : '✅ 全部通过') + ' ═══════');
  process.exit(hardFail ? 1 : 0);
})();
