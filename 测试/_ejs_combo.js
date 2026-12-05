// 增强版编译器 + 组合批次冲突实测
const fs = require('fs');

function loadCard(path) {
  const data = fs.readFileSync(path);
  let pos = 8;
  while (pos < data.length) {
    const ln = data.readUInt32BE(pos);
    const ctype = data.slice(pos + 4, pos + 8).toString('ascii');
    const cdata = data.slice(pos + 8, pos + 8 + ln);
    if (ctype === 'tEXt' && cdata.slice(0, 6).toString('binary') === 'chara\0') {
      return JSON.parse(Buffer.from(cdata.slice(6).toString('ascii'), 'base64').toString('utf-8'));
    }
    if (ctype === 'IEND') break;
    pos += 12 + ln;
  }
  return null;
}

// 支持 <% %> <%= %> <%- %> <%_ _%> <%# 注释 %>；await 用 async 包裹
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
      if (flag === '#') continue; // 注释
      if (flag === '=') js += 'out.push(String(' + c.trim() + '));\n';
      else if (flag === '-') js += 'out.push(String(' + c.trim() + '));\n';
      else js += c + '\n';
    }
  }
  return js;
}

const MOCK_STAT = JSON.parse(require('fs').readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\_mock_stat.json`, 'utf-8'));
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

const card = loadCard(process.argv[2] || String.raw`G:\酒馆\SillyTavern\data\default-user\characters\伊瑟利亚大陆3.7.png`);
const d = card.data || card;
const entries = (d.character_book && d.character_book.entries) || [];
const enabled = entries.filter(e => e.enabled !== false && (e.content || '').includes('<%'));
const byName = {};
for (const e of enabled) byName[e.comment || e.name] = e;

async function runOne(name, content) {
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
  // ① 增强编译器重测单条
  console.log('═══ ① 单条（增强编译器）═══');
  let fail = 0;
  for (const e of enabled) {
    const nm = e.comment || e.name;
    const r = await runOne(nm, e.content);
    if (!r.ok) { fail++; console.log('  ✗', nm, '→', r.err.slice(0, 100)); }
  }
  console.log('  单条: FAIL', fail, '/', enabled.length);

  // ② 组合批次：蓝灯全量拼接（每轮必然同作用域）
  console.log('\n═══ ② 蓝灯全量拼接 ═══');
  const blue = enabled.filter(e => e.constant === true);
  console.log('  蓝灯含EJS:', blue.length, '→', blue.map(e => e.comment || e.name).join(' | '));
  const merged = blue.map(e => e.content).join('\n');
  const r2 = await runOne('(蓝灯全量)', merged);
  console.log('  结果:', r2.ok ? 'PASS (输出' + r2.len + '字)' : '✗ ' + r2.err);

  // ③ 蓝灯 + 每条绿灯单独（任意单绿灯与常驻组合）
  console.log('\n═══ ③ 蓝灯 + 单绿灯组合 ═══');
  const green = enabled.filter(e => e.constant !== true);
  let gfail = 0;
  const gerrs = [];
  for (const e of green) {
    const nm = e.comment || e.name;
    const merged3 = blue.map(b => b.content).join('\n') + '\n' + e.content;
    const r = await runOne(nm, merged3);
    if (!r.ok) { gfail++; gerrs.push([nm, r.err]); }
  }
  console.log('  绿灯数:', green.length, '| 组合失败:', gfail);
  for (const [nm, msg] of gerrs) console.log('  ✗ 蓝灯+' + nm, '→', msg.slice(0, 100));

  // ④ 蓝灯 + 绿灯全量拼接（极限压力：所有绿灯同时触发）
  console.log('\n═══ ④ 全量拼接（蓝+绿极限）═══');
  const all = enabled.map(e => e.content).join('\n');
  const r4 = await runOne('(全量)', all);
  console.log('  结果:', r4.ok ? 'PASS' : '✗ ' + r4.err);
})();
