// DLC 地下国度 6 条目定向冒烟：单条×2（双重编译）+ 全部同批拼接 + 拼接×2
const fs = require('fs');
const cardPath = process.argv[2] || String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆3.7.png`;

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

const card = loadCard(cardPath);
const d = card.data || card;
const entries = (d.character_book && d.character_book.entries) || [];
const dlc = entries.filter(e => (e.comment || e.name || '').includes('[DLC]'));
console.log('DLC 条目数(全部三 DLC):', dlc.length);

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
  let fail = 0;
  console.log('\n═══ ① 单条 ×2（双重编译，模拟 At-Depth 双路径）═══');
  for (const e of dlc) {
    const nm = e.comment || e.name;
    const r1 = await runOne(nm, e.content);
    const r2 = await runOne(nm, e.content);
    const ok = r1.ok && r2.ok;
    if (!ok) fail++;
    console.log(ok ? '  ✓' : '  ✗', nm, '→', ok ? `输出 ${r1.len}/${r2.len} 字` : (r1.err || r2.err).slice(0, 100));
  }
  console.log('\n═══ ② 6 条同批拼接 ×2 ═══');
  const merged = dlc.map(e => e.content).join('\n');
  const r1 = await runOne('(DLC全量)', merged);
  const r2 = await runOne('(DLC全量×2)', merged);
  const ok2 = r1.ok && r2.ok;
  if (!ok2) fail++;
  console.log(ok2 ? '  ✓' : '  ✗', '拼接渲染', ok2 ? `输出 ${r1.len}/${r2.len} 字` : (r1.err || r2.err).slice(0, 100));
  console.log('\n结果:', fail === 0 ? 'PASS 全绿' : `FAIL ${fail} 项`);
})();
