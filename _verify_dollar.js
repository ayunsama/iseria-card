// 模拟 ST 1.19 正则引擎 $n 替换 → 提取 <script> 语法检查（修前 vs 修后对照）
const fs = require('fs');
const { execSync } = require('child_process');

function loadCardRegex(path) {
  const data = fs.readFileSync(path);
  let pos = 8;
  while (pos < data.length) {
    const ln = data.readUInt32BE(pos);
    const ctype = data.slice(pos + 4, pos + 8).toString('ascii');
    const cdata = data.slice(pos + 8, pos + 8 + ln);
    if (ctype === 'tEXt' && cdata.slice(0, 6).toString('binary') === 'chara\0') {
      const card = JSON.parse(Buffer.from(cdata.slice(6).toString('ascii'), 'base64').toString('utf-8'));
      return (card.data || card).extensions.regex_scripts;
    }
    pos += 12 + ln;
  }
  return null;
}

// ST engine.js 的替换逻辑（精简版，与反馈 §4.1 一致）
function stReplace(replaceString, args) {
  return replaceString.replaceAll(/\$(\d+)|\$<([^>]+)>/g, (_, num) => {
    const v = args[Number(num)];
    return (v === undefined || v === null) ? '' : String(v);
  });
}

function parseRegex(src, stripG) {
  const m = src.match(/^\/(.*)\/([a-z]*)$/s);
  return new RegExp(m[1], stripG ? m[2].replace('g', '') : m[2]);
}

function extractScripts(html) {
  const out = [];
  const re = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

function syntaxOk(code) {
  try { new Function(code); return { ok: true }; }
  catch (e) { return { ok: false, err: e.message }; }
}

const rs = loadCardRegex(String.raw`G:\酒馆\SillyTavern\data\default-user\characters\伊瑟利亚大陆3.7.png`);
const byName = Object.fromEntries(rs.map(r => [r.scriptName, r]));

// 9 条英灵对话框：两行台词 + 带引号的极端内容
const TWO_LINE = "第一行台词'带单引号'\n第二行台词\"带双引号\"";
const CASES = [
  ['英灵对话框-小圣女', `<小圣女索菲亚|温柔>${TWO_LINE}</小圣女索菲亚>`],
  ['英灵对话框-雷恩', `<初代勇者雷恩>${TWO_LINE}</初代勇者雷恩>`],
  ['英灵对话框-魔女莎提拉', `<第四代魔女莎提拉|戏谑\n挑眉>${TWO_LINE}</第四代魔女莎提拉>`],
  ['英灵对话框-小魔王', `<小魔王伊莉丝|傲娇>${TWO_LINE}</小魔王伊莉丝>`],
  ['英灵对话框-指引妖精莉耶芙', `<指引妖精莉耶芙|欢快>${TWO_LINE}</指引妖精莉耶芙>`],
  ['英灵对话框-第五代英灵', `<英灵/艾莉卡|冷酷>${TWO_LINE}</英灵/艾莉卡>`],
  ['英灵对话框·盲目的莉莉娅', `<盲目的莉莉娅|平静>${TWO_LINE}</盲目的莉莉娅>`],
  ['英灵对话框-圣光神索利昂', `<索利昂|吐槽>${TWO_LINE}</索利昂>`],
  ['英灵对话框-深渊魅魔阿丝茉德', `<深渊魅魔阿丝茉德|妩媚>${TWO_LINE}</深渊魅魔阿丝茉德>`],
];

let fail = 0;
console.log('═══ 英灵对话框 ×9：两行极端台词，ST 替换后 <script> 语法检查 ═══');
for (const [name, input] of CASES) {
  const r = byName[name];
  const re = parseRegex(r.findRegex);
  const m = input.match(parseRegex(r.findRegex, true));
  if (!m) { console.log(`  ✗ ${name}: findRegex 不匹配测试输入!`); fail++; continue; }
  const out = stReplace(r.replaceString, m);
  const scripts = extractScripts(out);
  if (!scripts.length) { console.log(`  ✗ ${name}: 无 script 提取`); fail++; continue; }
  const bad = scripts.map(syntaxOk).find(x => !x.ok);
  if (bad) { console.log(`  ✗ ${name}: SyntaxError → ${bad.err.slice(0, 80)}`); fail++; }
  else console.log(`  ✅ ${name}: ${scripts.length} 段 script 全部语法通过`);
}

// 对照组：git HEAD 的修复前版本，验证修前确实炸
console.log('\n═══ 对照：修复前版本（git HEAD）应报 SyntaxError ═══');
for (const [name] of CASES.slice(0, 3)) {
  const mdPath = `界面/${name}.md`;
  let old = '';
  try { old = execSync(`git show HEAD:"src/伊瑟利亚大陆/${mdPath}"`, { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 }); }
  catch { console.log(`  - ${name}: git 无记录，跳过`); continue; }
  const input = CASES.find(c => c[0] === name)[1];
  const m = input.match(parseRegex(byName[name].findRegex, true));
  const out = stReplace(old, m);
  const bad = extractScripts(out).map(syntaxOk).find(x => !x.ok);
  console.log(`  ${bad ? '✓ 符合预期: 修前 ' + bad.err.slice(0, 60) : '⚠ 修前也通过(该条无哨兵或模板串内无换行)'}` + ` ← ${name}`);
}

// 状态栏专项：尾逗号修补语义 + 替换后无坏 $1
console.log('\n═══ 状态栏专项 ═══');
const stat = byName['状态栏'];
const statOut = stReplace(stat.replaceString, ['<StatusPlaceHolderImpl/>', 12]); // args[1]=偏移量12, 模拟ST真实行为
const hasFn = statOut.includes('function (m, p1) { return p1; }');
const noBad = ![1,2,3].some(n => statOut.includes(String.fromCharCode(39,36) + n + String.fromCharCode(39)));
const semOk = JSON.parse('{"hp":100,}'.replace(/,\s*([\]}])/g, function (m, p1) { return p1; })).hp === 100;
console.log(`  ${hasFn ? '✅' : '✗'} 函数式替换就位 | ${noBad ? '✅' : '✗'} 无裸 '$1' 替换串 | ${semOk ? '✅' : '✗'} 尾逗号修补语义正确 ({"hp":100,}→hp=100)`);

// 国战渲染专项
console.log('\n═══ 国战渲染专项 ═══');
const war = byName['国战渲染'];
const warOut = stReplace(war.replaceString, ['<战争结算>xx</战争结算>']);
const sentryOk = warOut.includes("indexOf('$' + '1')");
console.log(`  ${sentryOk ? '✅' : '✗'} 哨兵拆串就位（替换后仍为字面 '$1' 检查）`);

console.log(`\n═══════ 总结: ${fail === 0 && hasFn && noBad && semOk && sentryOk ? '✅ 全部通过' : '✗ 存在失败'} ═══════`);
process.exit(fail === 0 ? 0 : 1);
