// 地下国度状态机冒烟（并入纪元触发器版）：门标开关 × 5 档紧张度 × 起义/魔潮旗标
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
const MOCK_BASE = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\_mock_stat.json`, 'utf-8'));

function makeMock(tier, gate, up, mo) {
  const s = JSON.parse(JSON.stringify(MOCK_BASE));
  s.$flags = s.$flags || {};
  s.$flags.紧张度 = { 当前值: 0, 等级: tier };
  s.世界 = s.世界 || {};
  s.世界.地下国度 = gate ? { 开启: true, 起义: up, 魔潮: mo } : {};
  return s;
}
function mockGetvarOf(stat) {
  return function (path, opts) {
    const def = (opts && opts.defaults !== undefined) ? opts.defaults : undefined;
    const m = String(path).match(/^stat_data\.?(.*)$/);
    if (!m) return def;
    const parts = m[1] ? m[1].split('.') : [];
    let cur = stat;
    for (const p of parts) {
      if (cur == null || typeof cur !== 'object') return def;
      cur = cur[p];
    }
    return cur === undefined ? def : cur;
  };
}
const _ = { get: (o, p, dflt) => String(p).split('.').reduce((a, k) => (a == null || a[k] === undefined ? dflt : a[k]), o) };

const card = loadCard(cardPath);
const d = card.data || card;
const entries = (d.character_book && d.character_book.entries) || [];
const trig = entries.find(e => (e.comment || e.name || '').includes('纪元触发器'));
if (!trig) { console.log('✗ 纪元触发器不在卡内'); process.exit(1); }

async function render(stat) {
  const out = [];
  const js = compile(trig.content);
  const fn = new Function('getvar', '_', 'print', 'out', 'stat_data', 'return (async () => {' + js + '\n})();');
  await fn(mockGetvarOf(stat), _, (...a) => out.push(a.join(' ')), out, stat);
  return out.join('');
}

(async () => {
  const cases = [
    // [紧张度, 门标, 起义, 魔潮, 期望状态名或 null=应零输出]
    ['动荡期', false, 0, 0, null],       // 门标关：不渲染
    ['平静期', true, 0, 0, '安稳期'],
    ['暗流期', true, 0, 0, '隐忧期'],
    ['动荡期', true, 0, 0, '奴隶鼠大起义'],
    ['动荡期', true, 1, 0, '奴隶鼠大起义'],  // 旗标锁存
    ['暗流期', true, 1, 0, '奴隶鼠大起义'],  // 旗标越级锁存
    ['危机期', true, 1, 0, '魔潮渗透'],
    ['危机期', true, 0, 1, '魔潮渗透'],      // 魔潮越级锁存
    ['危机期', true, 0, 0, '魔潮渗透'],
    ['决战期', true, 0, 0, '存亡期'],
    ['决战期', true, 1, 1, '存亡期'],
    ['未知档', true, 0, 0, '隐忧期'],        // 异常等级回退默认
  ];
  let fail = 0;
  for (const [tier, gate, up, mo, expect] of cases) {
    const out = await render(makeMock(tier, gate, up, mo));
    const smMark = out.includes('地下国度·局势状态机（DLC）');
    if (expect === null) {
      const ok = !smMark;
      if (!ok) fail++;
      console.log(ok ? '  ✓' : '  ✗', `门标=关 紧张度=${tier} → 应零输出`, ok ? '' : '→ 实际渲染了状态机');
    } else {
      const has = smMark && out.includes('当前局势: 【' + expect + '】');
      if (!has) fail++;
      const actual = (out.match(/当前局势: 【[^】]*】/) || ['(未渲染)'])[0];
      console.log(has ? '  ✓' : '  ✗', `门标=开 紧张度=${tier} 起义=${up} 魔潮=${mo} → 期望【${expect}】`, has ? '' : '→ 实际: ' + actual);
    }
  }
  console.log('\n结果:', fail === 0 ? 'PASS 全绿' : `FAIL ${fail} 项`);
  process.exit(fail === 0 ? 0 : 1);
})();
