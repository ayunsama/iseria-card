/**
 * 主线推进端到端探针（类酒馆引擎，零配额）
 * 测试矩阵：
 *   A. 主线任务管理器：序章进行中→输出序章 / 序章完成→第一章 / 多章连跳 / 回退
 *   B. 变量效果：AI 变量更新（任务状态/经验值/日期/动态新闻）经 mvu.applyCommands 应用
 *   C. 纪元触发器：civilOver/紧张度档位/地下国度门标 的渲染反应
 */
import path from 'node:path';
import _ from 'lodash';
import { loadCardFile } from './src/format/png.js';
import { evalEjs } from './src/engine/ejsval.js';
import { applyCommands, parseMessage } from './src/engine/mvu.js';

const CARD = 'G:/酒馆/编写模板/src/伊瑟利亚大陆/伊瑟利亚大陆3.7.png';
const { data } = loadCardFile(CARD);
const d = (data as any).data ?? data;
const entries: { name: string; content: string; enabled?: boolean }[] =
  (d.character_book || {}).entries || [];
const byName = new Map(entries.map((e) => [e.comment || e.name || '', e]));

function getEntryContent(name: string): string {
  const e = byName.get(name);
  if (!e) throw new Error('条目不存在: ' + name);
  return e.content;
}

// ── locals 构造 ──
function makeLocals(stat: any) {
  const vars = {
    get: (p: string, o?: { defaults?: unknown }) => {
      const m = String(p).match(/^stat_data\.?(.*)$/);
      if (!m) return o?.defaults;
      const v = m[1] ? _.get(stat, m[1].replace(/\$/g, '').split('.')) : undefined;
      return v === undefined ? o?.defaults : v;
    },
  };
  const getwi = async (name: string) => {
    const e = byName.get(name);
    return e ? e.content : '';
  };
  return {
    getvar: vars.get,
    setvar: () => {},
    getwi,
    _: _,
    stat_data: stat,
    isFloorZero: false,
    user: '用户',
    char: '伊瑟利亚大陆3.7',
    time: '',
  };
}

async function renderEntry(name: string, stat: any) {
  const locals = makeLocals(stat);
  const r = await evalEjs(getEntryContent(name), locals, name);
  if (r.error) throw new Error(name + ' EJS 错误: ' + r.error);
  return r.text;
}

// ── 主线初始变量（开局⑨ initvar 的任务段）──
function baseStat() {
  return {
    世界: {
      日期: '圣光历1497年1月1日',
      时间: '上午',
      当前位置: '阿尔比恩王国·石桥镇',
      世界见闻: { 世界概况: '', 动态新闻: {} },
    },
    主角: {
      任务: { '当前主线·序章': { 状态: '进行中' } },
      基础状态: { 经验值: { 当前: 0, 升级所需: 200 } },
    },
    $flags: { 紧张度: { 当前值: 35, 等级: '暗流期' } },
  };
}

function applyAI(stat: any, aiText: string) {
  const parsed = parseMessage(aiText);
  const r = applyCommands(stat, parsed.commands);
  return r;
}

let pass = 0, fail = 0;
function check(label: string, cond: boolean, detail = '') {
  if (cond) { pass++; console.log('  ✓', label); }
  else { fail++; console.log('  ✗', label, detail); }
}

// ── AI 回复文本（模拟 AI 按 变量更新规则 写的更新）──
const AI_COMPLETE_PROLOGUE = `<UpdateVariable>
<Analysis>
- 序章任务完成：获得职业战士，日期推进一个月
</Analysis>
<JSONPatch>
[
  { "op": "replace", "path": "/主角/任务/当前主线·序章/状态", "value": "已完成" },
  { "op": "insert", "path": "/主角/任务/当前主线·第一章", "value": { "状态": "进行中" } },
  { "op": "delta", "path": "/主角/基础状态/经验值/当前", "value": 200 },
  { "op": "replace", "path": "/世界/日期", "value": "圣光历1497年2月1日" },
  { "op": "insert", "path": "/世界/世界见闻/动态新闻/第一章开始", "value": { "内容": "边境小镇出现一名新晋战士，向王都进发", "范围": "区域" } }
]
</JSONPatch>
</UpdateVariable>`;

const AI_KING_ELECTION = `<UpdateVariable>
<Analysis>
- 王选尘埃落定，新王登基
</Analysis>
<JSONPatch>
[
  { "op": "insert", "path": "/世界/世界见闻/动态新闻/王选结束", "value": { "内容": "王选尘埃落定，新王登基，内战平息", "范围": "世界" } }
]
</JSONPatch>
</UpdateVariable>`;

async function main() {
  console.log('═══ A. 主线任务管理器 · 章节推进 ═══');

  // T0 初始：序章进行中
  let stat = baseStat();
  let out = await renderEntry('主线任务管理器', stat);
  check('T0 序章进行中 → 输出序章内容', out.includes('当前主线·序章') && out.includes('异界者的第一滴血'), out.slice(0, 80));
  check('T0 不含第一章', !out.includes('当前主线·第一章'));

  // T1 序章完成（AI 文本→MVU 应用）
  stat = applyAI(stat, AI_COMPLETE_PROLOGUE).stat_data;
  check('T1 AI 更新应用: 序章=已完成', stat.主角.任务['当前主线·序章'].状态 === '已完成');
  check('T1 经验值 +200', stat.主角.基础状态.经验值.当前 === 200);
  check('T1 第一章任务已建立', stat.主角.任务['当前主线·第一章']?.状态 === '进行中');
  check('T1 日期推进 1497年2月', String(stat.世界.日期).includes('2月'));
  out = await renderEntry('主线任务管理器', stat);
  check('T1 管理器 → 输出第一章', out.includes('当前主线·第一章'), out.slice(0, 80));
  check('T1 不再输出序章', !out.includes('当前主线·序章'));

  // T2 第一章完成 → 第二章（连跳验证 cnNums 循环）
  stat.主角.任务['当前主线·第一章'].状态 = '已完成';
  stat.主角.任务['当前主线·第二章'] = { 状态: '进行中' };
  out = await renderEntry('主线任务管理器', stat);
  check('T2 第一章完成 → 输出第二章', out.includes('当前主线·第二章'));

  // T3 回退：新档只有序章进行中
  stat = baseStat();
  out = await renderEntry('主线任务管理器', stat);
  check('T3 回退 → 输出序章', out.includes('异界者的第一滴血'));

  console.log('\n═══ B. 纪元触发器 · 状态反应 ═══');
  // T4 基线渲染
  stat = baseStat();
  out = await renderEntry('纪元触发器', stat);
  check('T4 触发器渲染成功（长度 ' + out.length + '）', out.length > 500);
  check('T4 IF 线未激活（无终焉内容）', !out.includes('终焉纪元·IF线'));

  // T5 王选结束新闻 → civilOver
  stat = applyAI(stat, AI_KING_ELECTION).stat_data;
  stat.世界.日期 = '圣光历1497年10月1日';
  out = await renderEntry('纪元触发器', stat);
  check('T5 含王选/内战相关渲染', out.length > 500);

  // T6 决战期：紧张度拉满
  stat.$flags.紧张度 = { 当前值: 95, 等级: '决战期' };
  stat.世界.日期 = '圣光历1500年9月1日';
  out = await renderEntry('纪元触发器', stat);
  check('T6 决战期渲染', out.includes('决战') || out.includes('魔王') || out.includes('奥姆尼斯'));

  // T7 DLC 门标（重置紧张度到动荡期，隔离 T6 的决战期影响）
  stat.$flags.紧张度 = { 当前值: 45, 等级: '动荡期' };
  stat.世界.地下国度 = { 开启: true, 起义: true, 魔潮: false };
  out = await renderEntry('纪元触发器', stat);
  check('T7 门标开 → 地下国度状态机渲染', out.includes('地下国度·局势状态机'));
  const st = (out.match(/当前局势: 【[^】]*】/) || [''])[0];
  check('T7 起义已锁 → 大起义状态', st.includes('奴隶鼠大起义'), st);
  stat.世界.地下国度.魔潮 = true;
  out = await renderEntry('纪元触发器', stat);
  check('T7 魔潮锁 → 魔潮渗透状态', (out.match(/当前局势: 【[^】]*】/) || [''])[0].includes('魔潮渗透'));

  // T8 门标关 → 零输出
  stat.世界.地下国度.开启 = false;
  out = await renderEntry('纪元触发器', stat);
  check('T8 门标关 → 零输出', !out.includes('地下国度·局势状态机'));

  console.log('\n═══ C. 章节条目 getwi 拉取 ═══');
  for (const ch of ['当前主线·序章', '当前主线·第一章', '当前主线·第二章']) {
    const c = getEntryContent(ch);
    check(ch + ' 条目在卡内且非空', c.length > 200);
  }

  console.log('\n═══ 结果: PASS ' + pass + ' / FAIL ' + fail + ' ═══');
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error('探针崩溃:', e); process.exit(1); });
