// 伊瑟利亚 · EJS 全量冲突审计（高保真模拟酒馆 ST-Prompt-Template）
// 引擎：直接 require ST-PT 自带 ejs.js（同款），选项与 ST-PT evalTemplate 一致：
//   { async:true, _with:true, outputFunctionName:'print', localsName:'locals', client:true }
// 编译模型：ST-PT evaluateWIEntities 是 for 循环逐条 evalTemplate → 每条独立函数作用域。
//   因此【跨条目变量名重复不会引发 SyntaxError】；本工具同时做合并编译作为保守兜底。
// 用法: node _ejs_audit.js [worlds路径]
const fs = require('fs');
const path = require('path');
const EJS_PATH = String.raw`G:\酒馆\SillyTavern\data\default-user\extensions\ST-Prompt-Template\src\3rdparty\ejs.js`;
const ejs = require(EJS_PATH);
const _ = require(String.raw`G:\酒馆\编写模板\node_modules\lodash`);

const WORLDS = process.argv[2] || String.raw`G:\酒馆\SillyTavern\data\default-user\worlds\伊瑟利亚3.7.json`;
const MOCK = JSON.parse(fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\_mock_stat.json`, 'utf-8'));
const clone = o => JSON.parse(JSON.stringify(o));

// ── 构造 mock getvar（支持 stat_data 路径 + 聊天变量 + defaults） ──
function makeGetvar(stat, chatVars) {
  return function (key, opts) {
    const def = opts && opts.defaults !== undefined ? opts.defaults : undefined;
    if (key == null) return stat;
    const k = String(key);
    if (k === 'stat_data') return stat;
    if (k.startsWith('stat_data.')) {
      const parts = k.slice('stat_data.'.length).split('.');
      let cur = stat;
      for (const p of parts) { if (cur == null || typeof cur !== 'object') return def; cur = cur[p]; }
      return cur === undefined ? def : cur;
    }
    if (chatVars && k in chatVars) return chatVars[k];
    return def;
  };
}

// ── 构造 env（复刻 SHARE_CONTEXT + prepareContext 的常用全局） ──
function makeEnv(stat, chatVars) {
  const writes = [];
  const getvar = makeGetvar(stat, chatVars);
  const noop = () => {};
  const env = {
    _, $: noop, z: { object: () => ({ parse: x => x }), string: () => ({}), number: () => ({}) },
    console, toastr: { error: noop, success: noop, info: noop, warning: noop },
    getvar, getLocalVar: getvar, getGlobalVar: getvar, getMessageVar: getvar,
    setvar: (k, v) => { writes.push(['setvar', k, v]); }, setLocalVar: noop, setGlobalVar: noop, setMessageVar: noop,
    incvar: noop, decvar: noop, incLocalVar: noop, decLocalVar: noop,
    delvar: noop, patchVariables: noop, findVariables: () => ({}),
    getwi: async () => '', getWorldInfo: async () => '', getchar: async () => '', getChara: async () => '',
    getpreset: async () => '', getPresetPrompt: async () => '', getprp: async () => '',
    getqr: async () => '', getQuickReply: async () => '',
    define: noop, evalTemplate: async (c) => c, execute: async () => '',
    getCharaData: () => ({}), getCharData: () => ({}), getWorldInfoData: () => [],
    getEnabledWorldInfoEntries: async () => [], selectActivatedEntries: () => [],
    getChatMessages: () => [], getChatMessage: () => ({}), matchChatMessages: () => [],
    jsonPatch: noop, parseJSON: (s) => { try { return JSON.parse(s); } catch (e) { return null; } },
    setVariableSchema: noop, applyVarYamlAnnotate: () => '',
    injectPrompt: noop, getPromptsInjected: () => [], hasPromptsInjected: () => false,
    activateWorldInfo: noop, activewi: noop, activateWorldInfoByKeywords: noop, activateRegex: noop,
    getEnabledLoreBooks: () => [], getWorldInfoActivatedData: () => [], getQuickReplyData: () => ({}),
    SillyTavern: { getContext: () => ({}), getCurrentChatId: () => 'audit' },
    faker: { name: { firstName: () => '名', lastName: () => '姓' } },
    userName: '测试者', assistantName: '伊瑟利亚', charName: '伊瑟利亚',
    chatId: 'audit', characterId: '0', charAvatar: '', userAvatar: '',
    groups: [], groupId: null, charLoreBook: null, userLoreBook: null, chatLoreBook: null,
    lastUserMessageId: 0, lastUserMessage: '', lastCharMessageId: 0, lastCharMessage: '', lastMessageId: 0,
    model: 'audit-model',
    stat_data: stat,
    variables: Object.assign({ stat_data: stat }, chatVars || {}),
    __writes: writes,
  };
  return env;
}

const EJS_OPTS = { async: true, _with: true, outputFunctionName: 'print', localsName: 'locals', client: true };

// ── 场景 ──
function scenarios() {
  const base = clone(MOCK);
  const setYear = (y) => { const s = clone(MOCK); s.世界.日期 = `圣光历${y}年6月15日`; return s; };
  // 状态机分歧场景：$flags.世界状态 已有结算结果（事件旗标/控制/存续/命运/变动记录）
  const ws = clone(MOCK);
  ws.$flags = ws.$flags || {};
  ws.$flags.世界状态 = {
    版本: 1,
    事件旗标: {
      '奥尔德南帝国大举入侵': { 状态: '已结束', 月: 17973, 说明: '新闻确认：停战' },
      '魔王·奥姆尼斯降世': { 状态: '已阻止', 月: 0, 说明: '被联军讨伐' }
    },
    势力控制: { '格洛斯特': '奥尔德南帝国' },
    据点存续: { '灰石镇': false },
    人物命运: { '爱德华': '驾崩' },
    已结算后果: { '格洛斯特陷落': 12 },
    地点变动: { '西境': ['格洛斯特已易手，现由奥尔德南帝国控制', '灰石镇已被摧毁/消失'], '东境': ['爱德华已死亡：驾崩'] },
    势力变动: { '阿尔比恩王国': ['王选尘埃落定，新王即位（王国暂时止血）'] },
    内战已结束: true
  };
  const core = [
    ['默认1497', clone(MOCK), {}],
    ['状态机分歧', ws, {}],
    ['空stat', {}, {}],
    ['早期1400', setYear(1400), {}],
    ['中期1461', setYear(1461), {}],
    ['晚期1500', setYear(1500), {}],
    ['无日期', (() => { const s = clone(MOCK); s.世界 = {}; return s; })(), {}],
    ['IF线', clone(MOCK), { '终焉纪元IF线': true }],
    ['大炎危机', clone(MOCK), { '大炎王朝DLC危机期': '危机期挂载内容' }],
  ];
  // 统一年代模型边界年份（验证 7 段分支正确切换）
  const boundaries = [1439, 1440, 1460, 1461, 1469, 1470, 1487, 1488, 1491, 1492, 1496]
    .map(y => [`边界${y}`, setYear(y), {}]);
  return core.concat(boundaries);
}

// ── 提取【顶层】声明名（深度感知：拼接所有脚本块代码，跟踪 {} 深度，仅 depth=0 计入） ──
// 块级/IIFE 内部的 const/let 不算跨条目冲突源（合并编译已验证）。
function extractDecls(content) {
  const decls = { var: new Set(), let: new Set(), const: new Set() };
  const re = /<%([-_=#]?)([\s\S]*?)[-_]?%>/g;
  let m, code = '';
  while ((m = re.exec(content))) {
    if (m[1] === '#' || m[1] === '=') continue;
    code += m[2] + '\n';
  }
  // 去掉字符串与注释，避免误匹配
  code = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
             .replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""')
             .replace(/`(?:\\.|[^`\\])*`/g, '``');
  let depth = 0;
  const dre = /\b(var|let|const)\s+([A-Za-z_$][\w$]*)|[{}]/g;
  let d;
  while ((d = dre.exec(code))) {
    if (d[0] === '{') depth++;
    else if (d[0] === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0) decls[d[1]].add(d[2]);
  }
  return decls;
}

(async () => {
  const w = JSON.parse(fs.readFileSync(WORLDS, 'utf-8'));
  const allEjs = Object.values(w.entries).filter(e => (e.content || '').includes('<%'));
  const entries = allEjs;
  const nEnabled = allEjs.filter(e => !e.disable).length;
  console.log('════════ EJS 全量审计 ════════');
  console.log('世界书:', path.basename(WORLDS), '| 含EJS条目:', entries.length, '（启用', nEnabled, '/ 禁用', entries.length - nEnabled, '；禁用条目被激活时同样会编译，故一并测）');
  console.log('引擎: ST-PT 自带 ejs.js | 选项: async/_with/print/client（与酒馆一致）\n');

  const scen = scenarios();
  const syntaxFail = [];
  const runtimeFail = {};   // comment -> [{scen, err}]
  const declMap = {};       // name -> {kind, entries:[]}
  const unsafe = [];

  for (const e of entries) {
    const name = e.comment;
    // 1) 编译（语法）
    let func;
    try { func = ejs.compile(e.content, { ...EJS_OPTS, filename: name }); }
    catch (err) { syntaxFail.push([name, err.message.split('\n')[0]]); continue; }

    // 2) 声明盘点
    const d = extractDecls(e.content);
    for (const kind of ['var', 'let', 'const']) for (const n of d[kind]) {
      (declMap[n] = declMap[n] || { kind, entries: [] }).entries.push(name);
    }

    // 3) 不安全模式扫描
    const c = e.content;
    if (/getvar\([^)]*\)\s*\.\s*(match|split|replace|trim|toLowerCase|toUpperCase)\b/.test(c) && !/String\(\s*getvar/.test(c))
      unsafe.push([name, 'getvar(...).match/split 等未包 String()，返回非字符串时崩']);
    if (/JSON\.parse\(/.test(c) && !/try\s*{[^}]*JSON\.parse/.test(c))
      unsafe.push([name, 'JSON.parse 无 try 兜底（疑似）']);

    // 4) 逐场景运行
    for (const [sname, stat, chat] of scen) {
      const env = makeEnv(stat, chat);
      try { await func.call(env, env); }
      catch (err) { (runtimeFail[name] = runtimeFail[name] || []).push([sname, String(err.message || err).split('\n')[0]]); }
    }
  }

  // ── 报告 ──
  console.log('═══ ① 语法编译失败 ═══');
  if (!syntaxFail.length) console.log('  ✅ 0 条（全部可编译）');
  else syntaxFail.forEach(([n, m]) => console.log('  ✗', n, '→', m));

  console.log('\n═══ ② 运行时错误（条目×场景） ═══');
  const rfKeys = Object.keys(runtimeFail);
  if (!rfKeys.length) console.log('  ✅ 0 条（' + scen.length + ' 场景全过）');
  else {
    // 按错误聚合
    const byErr = {};
    for (const n of rfKeys) for (const [s, m] of runtimeFail[n]) (byErr[m] = byErr[m] || []).push(`${n} [${s}]`);
    for (const [m, list] of Object.entries(byErr)) {
      console.log(`  ✗ ${m}  （${list.length} 处）`);
      list.slice(0, 12).forEach(x => console.log('      -', x));
      if (list.length > 12) console.log('      … 另', list.length - 12, '处');
    }
  }

  console.log('\n═══ ③ 跨条目变量名重叠盘点 ═══');
  console.log('  说明：ST-PT 逐条独立编译，var/let/const 跨条目同名【不会】引发 SyntaxError。');
  console.log('        下表仅供命名规范参考；let/const 同名在合并编译兜底中才会冲突。');
  const overlaps = Object.entries(declMap).filter(([n, v]) => v.entries.length > 1);
  const hardOverlap = overlaps.filter(([n, v]) => v.kind !== 'var');
  console.log('  重叠名总数:', overlaps.length, '| 其中 let/const（潜在硬冲突）:', hardOverlap.length);
  hardOverlap.forEach(([n, v]) => console.log(`    ⚠ ${v.kind} ${n}: ${v.entries.join(', ')}`));
  const varOverlap = overlaps.filter(([n, v]) => v.kind === 'var');
  console.log('  var 同名（隔离下无害，仅列前20）:');
  varOverlap.slice(0, 20).forEach(([n, v]) => console.log(`    · var ${n} ×${v.entries.length}: ${v.entries.slice(0, 4).join(', ')}${v.entries.length > 4 ? '…' : ''}`));

  console.log('\n═══ ④ 不安全模式（疑似运行时隐患） ═══');
  if (!unsafe.length) console.log('  ✅ 未发现');
  else unsafe.forEach(([n, m]) => console.log('  ⚠', n, '→', m));

  console.log('\n═══ ⑤ 合并编译兜底（保守超纲测试） ═══');
  const blue = entries.filter(e => e.constant === true);
  const merged = blue.map(e => e.content).join('\n');
  try { ejs.compile(merged, { ...EJS_OPTS, filename: '蓝灯合并' }); console.log('  蓝灯合并: ✅ PASS'); }
  catch (err) { console.log('  蓝灯合并: ✗', err.message.split('\n')[0]); }
  try { ejs.compile(entries.map(e => e.content).join('\n'), { ...EJS_OPTS, filename: '全量合并' }); console.log('  全量合并: ✅ PASS'); }
  catch (err) { console.log('  全量合并: ✗', err.message.split('\n')[0]); }

  const totalIssues = syntaxFail.length + rfKeys.length;
  console.log('\n════════ 总结: ' + (totalIssues ? `✗ ${syntaxFail.length} 语法 + ${rfKeys.length} 运行时问题条目` : '✅ 无语法/运行时问题') + ' ════════');
})();
