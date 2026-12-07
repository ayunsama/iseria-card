#!/usr/bin/env node
/**
 * 《伊瑟利亚大陆 3.9》全仓库与本地环境实时同步脚本
 *
 * 硬性标准：
 *   1. 同步前强制执行 `校验3.9成品卡.mjs` 全部 6 项门禁校验，不通过直接退出；
 *   2. 同步至本地 SillyTavern（characters/伊瑟利亚大陆3.9.png、worlds/伊瑟利亚3.9.json、themes/伊瑟利亚·羊皮纸手卷.json）；
 *   3. 同步至本地 iseria-ui 副克隆（git pull --ff-only）；
 *   4. 同步至 ayunsama/yiseliya 工作区（角色卡快照、29条正则快照、14个脚本快照、主题、预设5.0、更新说明）并二次校验快照！
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const CARD_REPO = 'G:/酒馆/编写模板/src/伊瑟利亚大陆';
const YISELIYA_REPO = 'C:/Users/admin/.gemini/antigravity/scratch/yiseliya-check';
const ISERIA_UI_CLONE = 'G:/酒馆/编写模板/iseria-ui-clone';
const CLIENT_DIRS = [
  { label: 'SillyTavern', dir: 'G:/酒馆/SillyTavern/data/default-user' },
  { label: 'TauriTavern', dir: process.env.APPDATA ? path.join(process.env.APPDATA, 'com.tauritavern.client', 'data', 'default-user') : '' },
];

const PNG_PATH = path.join(CARD_REPO, '伊瑟利亚大陆3.9.png');
const THEME_PATH = path.join(CARD_REPO, '伊瑟利亚·羊皮纸手卷.json');
const PRESET_PATH = path.join(CARD_REPO, '伊瑟利亚专属预设5.0.json');
const NOTES_PATH = path.join(CARD_REPO, '伊瑟利亚更新说明·3.9.md');
const VALIDATOR = path.join(CARD_REPO, '校验3.9成品卡.mjs');

function safeFileName(name) {
  return String(name).replace(/[\/\\:*?"<>|]/g, '_').trim();
}

function parsePngCard(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.slice(pos + 4, pos + 8).toString('ascii');
    if (type === 'tEXt') {
      const data = buf.slice(pos + 8, pos + 8 + len);
      const nul = data.indexOf(0);
      if (data.slice(0, nul).toString('ascii') === 'ccv3') {
        return JSON.parse(Buffer.from(data.slice(nul + 1).toString('ascii'), 'base64').toString('utf8'));
      }
    }
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  throw new Error('无法从 PNG 解析 ccv3 块: ' + filePath);
}

/** 将角色卡内置 character_book.entries 转为 SillyTavern 独立世界书格式 */
function toStandaloneWorldbook(entries) {
  const out = {};
  entries.forEach((e, idx) => {
    const ex = e.extensions || {};
    const uid = typeof e.id === 'number' ? e.id : idx;
    out[String(uid)] = {
      uid,
      displayIndex: ex.display_index ?? idx,
      comment: e.comment || e.name || '',
      disable: e.enabled === false,
      constant: !!e.constant,
      selective: e.selective !== false,
      key: Array.isArray(e.keys) ? e.keys : [],
      selectiveLogic: ex.selectiveLogic ?? 0,
      keysecondary: Array.isArray(e.secondary_keys) ? e.secondary_keys : [],
      scanDepth: ex.scan_depth ?? null,
      vectorized: !!ex.vectorized,
      position: ex.position ?? (e.position === 'before_char' ? 0 : 1),
      role: ex.role ?? 0,
      depth: ex.depth ?? 4,
      order: e.insertion_order ?? 100,
      content: e.content || '',
      useProbability: ex.useProbability ?? true,
      probability: ex.probability ?? 100,
      excludeRecursion: !!ex.exclude_recursion,
      preventRecursion: !!ex.prevent_recursion,
      delayUntilRecursion: !!ex.delay_until_recursion,
      sticky: ex.sticky ?? 0,
      cooldown: ex.cooldown ?? 0,
      delay: ex.delay ?? 0,
      addMemo: true,
      matchPersonaDescription: !!ex.match_persona_description,
      matchCharacterDescription: !!ex.match_character_description,
      matchCharacterPersonality: !!ex.match_character_personality,
      matchCharacterDepthPrompt: !!ex.match_character_depth_prompt,
      matchScenario: !!ex.match_scenario,
      matchCreatorNotes: !!ex.match_creator_notes,
      group: ex.group || '',
      groupOverride: !!ex.group_override,
      groupWeight: ex.group_weight ?? 100,
      caseSensitive: ex.case_sensitive ?? null,
      matchWholeWords: ex.match_whole_words ?? null,
      useGroupScoring: ex.use_group_scoring ?? false,
      automationId: ex.automation_id || '',
      ignoreBudget: !!ex.ignore_budget,
      outletName: ex.outletName || '',
      triggers: Array.isArray(ex.triggers) ? ex.triggers : [],
      characterFilter: ex.characterFilter || { isExclude: false, names: [], tags: [] },
    };
  });
  return { entries: out };
}

// 1. 推送/同步前强制执行 6 项门禁校验
console.log('=== [Step 1] 强制校验 3.9 成品卡 ===');
execFileSync('node', [VALIDATOR, PNG_PATH], { stdio: 'inherit' });

const card = parsePngCard(PNG_PATH);
const d = card.data || card;

// 2. 同步到本地 SillyTavern 与 TauriTavern（角色卡 PNG + 世界书 JSON + 羊皮纸主题）
console.log('=== [Step 2] 同步到本地 SillyTavern & TauriTavern ===');
const wbObj = toStandaloneWorldbook(d.character_book?.entries || []);
const wbStr = JSON.stringify(wbObj, null, 2);
for (const client of CLIENT_DIRS) {
  if (!client.dir || !fs.existsSync(client.dir)) continue;
  const stChar = path.join(client.dir, 'characters', '伊瑟利亚大陆3.9.png');
  const stWorld = path.join(client.dir, 'worlds', '伊瑟利亚3.9.json');
  const stTheme = path.join(client.dir, 'themes', '伊瑟利亚·羊皮纸手卷.json');
  fs.mkdirSync(path.dirname(stChar), { recursive: true });
  fs.mkdirSync(path.dirname(stWorld), { recursive: true });
  fs.mkdirSync(path.dirname(stTheme), { recursive: true });
  fs.copyFileSync(PNG_PATH, stChar);
  fs.writeFileSync(stWorld, wbStr, 'utf8');
  if (fs.existsSync(THEME_PATH)) fs.copyFileSync(THEME_PATH, stTheme);
  console.log(`  ✅ 已同步 ${client.label}: 角色卡(${fs.statSync(stChar).size}B) / 世界书(${Object.keys(wbObj.entries).length}条) / 主题`);
}

// 3. 同步本地 iseria-ui 副克隆
console.log('=== [Step 3] 同步本地 iseria-ui 副克隆 ===');
if (fs.existsSync(path.join(ISERIA_UI_CLONE, '.git'))) {
  try {
    const out = execSync(`git -C "${ISERIA_UI_CLONE}" pull --ff-only origin main`, { encoding: 'utf8' });
    console.log('  ✅ iseria-ui-clone:', out.trim() || 'Already up to date');
  } catch (e) {
    console.warn('  ⚠ iseria-ui-clone pull 警告:', e.message);
  }
}

// 4. 同步至 ayunsama/yiseliya 工作区
console.log('=== [Step 4] 同步至 ayunsama/yiseliya 工作区 ===');
if (!fs.existsSync(YISELIYA_REPO)) {
  throw new Error('未找到 yiseliya 工作区: ' + YISELIYA_REPO);
}
const distDir = path.join(YISELIYA_REPO, 'dist', '伊瑟利亚');
const snapCardPath = path.join(distDir, '角色卡快照', '伊瑟利亚大陆3.9.json');
const snapRxDir = path.join(distDir, '正则快照', '3.9');
const snapScDir = path.join(distDir, '脚本快照', '3.9');
const yThemePath = path.join(distDir, '主题', '伊瑟利亚·羊皮纸手卷.json');
const yPresetPath = path.join(distDir, '预设', '伊瑟利亚专属预设5.0.json');
const yNotesPath = path.join(distDir, '伊瑟利亚更新说明·3.9.md');

// 4.1 角色卡快照 JSON
fs.mkdirSync(path.dirname(snapCardPath), { recursive: true });
fs.writeFileSync(snapCardPath, JSON.stringify(card, null, 2), 'utf8');

// 4.2 正则快照/3.9（清空重建为最新 29 条）
fs.rmSync(snapRxDir, { recursive: true, force: true });
fs.mkdirSync(snapRxDir, { recursive: true });
for (const r of d.extensions.regex_scripts || []) {
  const fname = safeFileName(r.scriptName) + '.json';
  fs.writeFileSync(path.join(snapRxDir, fname), JSON.stringify(r, null, 1), 'utf8');
}

// 4.3 脚本快照/3.9（清空重建为最新 14 个干净脚本）
fs.rmSync(snapScDir, { recursive: true, force: true });
fs.mkdirSync(snapScDir, { recursive: true });
for (const s of d.extensions.tavern_helper.scripts || []) {
  const fname = safeFileName(s.name) + '.js';
  fs.writeFileSync(path.join(snapScDir, fname), s.content || '', 'utf8');
}

// 4.4 主题、预设 5.0 与更新说明
if (fs.existsSync(THEME_PATH)) {
  fs.mkdirSync(path.dirname(yThemePath), { recursive: true });
  fs.copyFileSync(THEME_PATH, yThemePath);
}
if (fs.existsSync(PRESET_PATH)) {
  fs.mkdirSync(path.dirname(yPresetPath), { recursive: true });
  fs.copyFileSync(PRESET_PATH, yPresetPath);
}
if (fs.existsSync(NOTES_PATH)) {
  fs.copyFileSync(NOTES_PATH, yNotesPath);
}

// 5. 对同步到 yiseliya 的角色卡快照再跑一次 6 项门禁校验
console.log('=== [Step 5] 二次校验 yiseliya 角色卡快照 ===');
execFileSync('node', [VALIDATOR, snapCardPath], { stdio: 'inherit' });

console.log('✅ 全仓库与本地环境实时同步完成！');
