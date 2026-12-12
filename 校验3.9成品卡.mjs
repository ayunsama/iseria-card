#!/usr/bin/env node
/**
 * 《伊瑟利亚大陆 3.9》打包与推送前强制校验门禁（7 大断言 + 前后 Diff）
 *
 * 用法：
 *   node 校验3.9成品卡.mjs [待校验PNG或JSON路径] [--compare 参考旧PNG路径]
 *
 * 任意一项硬性断言不通过将立即以非零退出码终止，拦截打包覆盖或仓库推送。
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseCardFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const isPng = buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (!isPng) {
    return { isPng: false, size: buf.length, card: JSON.parse(buf.toString('utf8')) };
  }
  let pos = 8;
  let charaRaw = null;
  let ccv3Raw = null;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.slice(pos + 4, pos + 8).toString('ascii');
    if (type === 'tEXt') {
      const data = buf.slice(pos + 8, pos + 8 + len);
      const nul = data.indexOf(0);
      const key = data.slice(0, nul).toString('ascii');
      const val = data.slice(nul + 1).toString('ascii');
      if (key === 'chara') charaRaw = val;
      if (key === 'ccv3') ccv3Raw = val;
    }
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  assert(charaRaw && ccv3Raw, 'PNG 缺少 chara 或 ccv3 双元数据块');
  assert.equal(charaRaw, ccv3Raw, 'PNG 内 chara 与 ccv3 块不一致，禁止发布');
  const card = JSON.parse(Buffer.from(ccv3Raw, 'base64').toString('utf8'));
  return { isPng: true, size: buf.length, card };
}

function parseRegexStr(s) {
  const m = String(s).match(/^\/([\s\S]+)\/([gimsuy]*)$/);
  if (m) return new RegExp(m[1], m[2]);
  return new RegExp(String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
}

function loadShowdown() {
  const candidates = [
    'G:/酒馆/SillyTavern/node_modules/showdown',
    path.resolve(__dirname, '../../node_modules/showdown'),
  ];
  for (const p of candidates) {
    try {
      return require(p);
    } catch {}
  }
  return null;
}

const args = process.argv.slice(2);
let targetPath = path.join(__dirname, '伊瑟利亚大陆3.9.png');
let comparePath = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--compare' && args[i + 1]) {
    comparePath = args[++i];
  } else if (!args[i].startsWith('--')) {
    targetPath = path.resolve(args[i]);
  }
}

console.log(`\n🔍 [3.9 强制打包校验门禁] 目标: ${targetPath}`);
const { isPng, size, card } = parseCardFile(targetPath);
const d = card.data || card;
const scripts = d.extensions?.tavern_helper?.scripts || [];
const regexes = d.extensions?.regex_scripts || [];
const wb = d.character_book?.entries || [];

// ── 门禁 1：脚本清单硬断言 ──
const scriptNames = scripts.map(s => s.name);
const forbiddenScripts = ['桥接脚本', '意图预判注入器', 'PVE竞技场'].filter(n => scriptNames.includes(n));
assert.equal(forbiddenScripts.length, 0, `禁止包含已废弃脚本: ${forbiddenScripts.join(', ')}`);
assert.equal(scripts.length, 16, `脚本数量应为 16，实际为 ${scripts.length}: ${scriptNames.join(', ')}`);
const updater = scripts.find(s => s.name === '伊瑟利亚脚本更新器');
assert(updater?.enabled && updater.button?.enabled && updater.button.buttons.some(b => b.visible && b.name === '🔄 清缓存并同步更新'), '缺少脚本更新入口');
const autoSc = scripts.find(s => s.name === '叙事减负自动化脚本');
assert(autoSc && autoSc.enabled === true, '叙事减负自动化脚本必须存在且启用');
assert.equal(autoSc.content.trim().replaceAll('\r\n', '\n'), fs.readFileSync(path.join(__dirname, '脚本/叙事减负自动化脚本/叙事减负自动化脚本.js'), 'utf8').trim().replaceAll('\r\n', '\n'), '成品卡必须内置当前叙事脚本，避免旧缓存重新掷骰');
assert(scriptNames.includes('职业特性注入器'), '必须包含职业特性注入器');
assert(scriptNames.includes('工具调用增强'), '必须包含工具调用增强脚本');
console.log('  ✅ [1/6] 脚本门禁通过 (16个干净脚本，无桥接/意图预判/PVE，叙事减负自动化与ToolCalling增强已启用)');

// ── 门禁 2：正则清单硬断言 ──
const rxNames = regexes.map(r => r.scriptName);
const disabledRx = regexes.filter(r => r.disabled).map(r => r.scriptName);
assert.equal(disabledRx.length, 0, `存在未清理的禁用僵尸正则: ${disabledRx.join(', ')}`);
assert(!rxNames.includes('首页'), '严禁残留已废弃的 首页 正则');
assert(!rxNames.includes('类数据库面板'), '严禁残留旧版 类数据库面板 正则');
assert(!rxNames.some(n => /^英灵对话框-/.test(n)), '严禁回流散装旧英灵对话框正则');
assert.equal(regexes.length, 32, `正则数量应为 32，实际为 ${regexes.length}`);
const requiredRx = [
  '思维链内标签防误触',
  '状态栏占位去重', '正文与面板共用卷轴', '正文内嵌角色与战斗', '正文内独立面板分段', '清理空正文续段',
  '清理AI误输出HTML注释',
  '对话气泡渲染（统一格式）',
  '英灵与魔王对话框·统一',
  '觉醒卡渲染（奥义/权能）',
  '正文元素渲染（章节头+场景卡）',
  '正文美化·统一（含页签导航）',
  '对AI隐藏UI占位（状态栏/首页）',
  '变量折叠·流式更新中',
  '开局',
  '大招演出',
  '法则制定',
];
for (const reqName of requiredRx) {
  assert(rxNames.includes(reqName), `缺少核心正则: ${reqName}`);
}
for (const mergedOld of ['场景卡渲染·简版兜底', '场景卡渲染', '章节头渲染', '正文美化（暗色）', '正文页签导航']) {
  assert(!rxNames.includes(mergedOld), `${mergedOld} 应已合并移除，禁止重复回流`);
}
console.log(`  ✅ [2/6] 正则门禁通过 (${regexes.length}条全部启用，零僵尸/零散装回流，核心合并正则齐全)`);

// ── 门禁 3：非围栏 HTML 防爆源码静态扫描 ──
for (const r of regexes) {
  const s = r.replaceString || '';
  if (!s.includes('<')) continue;
  const isFenced = /^```html/.test(s.trim());
  if (!isFenced) {
    assert(!/<!--/.test(s), `非围栏正则 [${r.scriptName}] 含 HTML 注释，禁止放行`);
    assert(!/\n {4,}/.test(s), `非围栏正则 [${r.scriptName}] 含 4 空格缩进，会导致 Showdown 爆 HTML 源码`);
  }
}
console.log('  ✅ [3/6] 非围栏 HTML 防爆源码静态扫描通过（零注释 / 零4空格缩进）');

// ── 门禁 4：全管线仿真 + Showdown 防爆 HTML 压测 ──
const sampleMsg = `<思维链>
【时空】圣光历880年 ｜ 准备输出 <content>、<scene location="测试"> 与 <战斗结算>
</思维链>
<!-- AI误输出注释 -->
<content>
<章节>第一章 · 西征烽火</章节>
<scene location="金穗城外营地" time="黄昏" mood="肃杀">晚风卷起麦穗与焦烟。</scene>

{埃德蒙·瓦尔顿}<埃德蒙|冷峻>盾墙不可松动。</埃德蒙>
{克拉拉·索菲亚}<克拉拉|坚定>圣光护佑众人。</克拉拉>
{路边铁匠}<工匠|憨厚>客官看看这把剑！</工匠>
{神秘黑袍人}<黑袍人|低沉>你们踏进了西境泥潭。</黑袍人>
{无神态测试}<路人>无神态标签兼容。</路人>
<location>金穗城</location>
</content>
<小圣女索菲亚|温柔>愿晨曦照亮你的前路。</小圣女索菲亚>
<魔王奥姆尼斯|一阶段·冷漠>蝼蚁也在仰望星辰么？</魔王奥姆尼斯>`;

let rendered = sampleMsg;
for (const r of regexes) {
  if (r.disabled || r.promptOnly) continue;
  if (!Array.isArray(r.placement) || !r.placement.includes(2)) continue;
  rendered = rendered.replace(parseRegexStr(r.findRegex), r.replaceString);
}

assert.equal((rendered.match(/class="isa-dlg"/g) || []).length, 5, '5 类全角色气泡未全部渲染，疑似白板回归');
assert(rendered.includes('&lt;content&gt;'), '思维链内 <content> 未被防误触转义');
assert(!rendered.includes('AI误输出注释'), 'AI 误输出 HTML 注释未被清理');
assert(rendered.includes('class="pt-chapter"') && rendered.includes('class="pt-scene"'), '章节头或场景卡渲染失败');
assert.equal((rendered.match(/英灵对话框 · 统一版/g) || []).length, 2, '英灵与魔王统一对话框未同时命中');

const showdown = loadShowdown();
if (showdown) {
  const conv = new showdown.Converter({ tables: true, strikethrough: true, literalMidWordUnderscores: true, simpleLineBreaks: false });
  const mdInput = rendered.replace(/```html[\s\S]*?```/g, '<div class="th-iframe-placeholder"></div>');
  const htmlOut = conv.makeHtml(mdInput);
  assert(!htmlOut.includes('&lt;div class="isa-dlg"'), 'Showdown 压测发现气泡 HTML 被转义爆源码');
  assert(!htmlOut.includes('&lt;div data-parchment'), 'Showdown 压测发现正文外框被转义爆源码');
  assert(!htmlOut.includes('&lt;style&gt;'), 'Showdown 压测发现 <style> 被转义爆源码');
  assert(!/<pre><code[^>]*>[\s\S]*?(?:data-parchment|isa-dlg|pt-scene|pt-chapter)/.test(htmlOut), 'Showdown 压测发现 HTML 被误判为代码块');
  // 不预先删除代码块，验证真实嵌套场景能被酒馆助手逐个识别。
  let mixed = '<content>前文<检定结算>测试</检定结算>中段<StatusPlaceHolderImpl/>后文</content><UpdateVariable>[]</UpdateVariable><StatusPlaceHolderImpl/>';
  for (const r of regexes) {
    if (r.markdownOnly && r.placement.includes(2)) mixed = mixed.replace(parseRegexStr(r.findRegex), r.replaceString);
  }
  const frames = [...conv.makeHtml(mixed).matchAll(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g)].map(m => m[1]);
  assert.equal(frames.filter(s => s.includes('jrpg-status-wrapper')).length, 1, '状态栏缺失或重复');
  assert(frames.some(s => s.includes('前文') && s.includes('pt-footer')), '结算面板截断正文');
  assert(frames.some(s => s.includes('后文') && s.includes('pt-footer')), '状态栏截断正文');
  assert(frames.every(s => /&lt;body/i.test(s) && /&lt;\/(?:html|body)&gt;\s*$/i.test(s)), '存在酒馆助手不能识别或未闭合的面板');
  console.log('  ✅ [4/6] Showdown 真实管线压测通过（5/5 通用角色气泡命中，零源码转义/零代码块泄漏）');
} else {
  console.log('  ✅ [4/6] 正则管线压测通过（5/5 通用角色气泡命中，本地未检出 showdown 跳过 MD 步骤）');
}

// ── 门禁 5：世界书零重复与协议一致性 ──
const seenWb = new Map();
for (const e of wb) {
  const k = e.comment || e.name || '';
  seenWb.set(k, (seenWb.get(k) || 0) + 1);
}
const dupWb = [...seenWb.entries()].filter(([, cnt]) => cnt > 1).map(([k, cnt]) => `${k}(×${cnt})`);
assert.equal(dupWb.length, 0, `世界书存在重复条目: ${dupWb.join(', ')}`);
assert(!seenWb.has('图腾诸神'), '世界书不应存在重复旧条目 图腾诸神');
assert(!seenWb.has('纪元触发器'), '世界书不应存在重复旧条目 纪元触发器');
const era = wb.find(e => (e.comment || e.name) === '[纪元触发器] 三轨：主线1497/终焉IF/前传880');
assert(era && (era.content.includes('七市议会') || era.content.includes('关隘')), '三轨纪元触发器缺少细化西境战役内容');
const judge = wb.find(e => (e.comment || e.name) === '[判定规则]');
assert(judge && judge.content.includes('@dmg') && judge.content.includes('@roll'), '[判定规则] 缺少新版 @dmg/@roll 减负协议');
const combat = wb.find(e => (e.comment || e.name) === '[战斗回合协议]');
assert(combat && !combat.content.includes('骰子池'), '[战斗回合协议] 严禁残留旧版 骰子池 描述');
assert(combat && combat.content.includes('@dmg(') && combat.content.includes('@cost(') && combat.content.includes('@roll('), '[战斗回合协议] 必须包含 @roll/@cost/@dmg 脚本简短结算块');
const war = wb.find(e => (e.comment || e.name) === '[国战回合协议]');
assert(war && !war.content.includes('骰子池') && !war.content.includes('骰池值'), '[国战回合协议] 严禁残留旧版 骰子池/骰池值 描述');
assert(war && war.content.includes('@roll(') && war.content.includes('@war('), '[国战回合协议] 必须包含 @roll/@war 统一脚本掷骰与简短结算块');
const oldSpiritTags = wb.filter(e => (e.comment || '').startsWith('英灵/') && /<英灵技/.test(e.content || ''));
assert.equal(oldSpiritTags.length, 0, `有 ${oldSpiritTags.length} 条英灵世界书残留旧 <英灵技 标签`);
console.log(`  ✅ [5/6] 世界书门禁通过 (${wb.length}条唯一零重复，前传细化/判定减负/英灵协议全同步)`);

// ── 门禁 6：前后对比 Diff 摘要（如有参考旧卡） ──
if (comparePath && fs.existsSync(comparePath)) {
  try {
    const prev = parseCardFile(comparePath);
    const pd = prev.card.data || prev.card;
    const prevRx = new Set((pd.extensions?.regex_scripts || []).map(r => r.scriptName));
    const curRx = new Set(rxNames);
    const addRx = [...curRx].filter(x => !prevRx.has(x));
    const delRx = [...prevRx].filter(x => !curRx.has(x));
    const prevSc = new Set((pd.extensions?.tavern_helper?.scripts || []).map(s => s.name));
    const curSc = new Set(scriptNames);
    const addSc = [...curSc].filter(x => !prevSc.has(x));
    const delSc = [...prevSc].filter(x => !curSc.has(x));
    console.log(`  ✅ [6/6] 前后 Diff 报告: 体积 ${prev.size} → ${size} (${size - prev.size >= 0 ? '+' : ''}${size - prev.size}B) | 世界书 ${(pd.character_book?.entries || []).length} → ${wb.length} | 正则 +[${addRx.join(',')}] -[${delRx.join(',')}] | 脚本 +[${addSc.join(',')}] -[${delSc.join(',')}]`);
  } catch (e) {
    console.log('  ⚠ [6/6] 参考旧卡解析跳过:', e.message);
  }
} else {
  console.log(`  ✅ [6/6] 产物摘要: ${isPng ? 'PNG(chara+ccv3一致)' : 'JSON'} | ${size} 字节 | 世界书 ${wb.length} | 正则 ${regexes.length} | 脚本 ${scripts.length}`);
}

console.log('🎉 全部 6 项强制打包校验门禁绿灯通过，允许写入与推送！\n');
