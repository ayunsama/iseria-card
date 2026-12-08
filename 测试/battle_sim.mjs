/**
 * 伊瑟利亚大陆 3.9 · 离线自动化战斗模拟器 (基于真实 叙事减负自动化脚本.js 规则引擎)
 * 用法：node battle_sim.mjs [局数=500]
 */
import fs from 'node:fs';
import vm from 'node:vm';

const ENGINE_PATH = 'G:/酒馆/编写模板/iseria-ui-clone/scripts/叙事减负自动化脚本.js';
const engineCode = fs.readFileSync(ENGINE_PATH, 'utf8');

const sandbox = {
  console,
  Math,
  Date,
  setTimeout,
  clearTimeout,
  window: {},
  globalThis: null,
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(engineCode, sandbox);

const engine = sandbox.__iseriaAutoEngine;
if (!engine || typeof engine.rewriteMessageWithResults !== 'function') {
  throw new Error('未能加载 __iseriaAutoEngine.rewriteMessageWithResults');
}

// 可复现伪随机数生成器（Mulberry32）
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFourLegends() {
  return {
    主角: {
      基础信息: { 姓名: '艾莉卡·冯·艾森' },
      等阶: '传说',
      防御值: 21,
      先攻修正: 4,
      基础属性: { 力量: 24, 敏捷: 18, 体质: 20, 智力: 12, 感知: 14, 魅力: 16 },
      基础状态: {
        HP: { 当前: 313, 最大: 313 },
        MP: { 当前: 0, 最大: 0 },
        SP: { 当前: 120, 最大: 120 },
      },
    },
    同伴: {
      '莉莉丝·诺恩': {
        等阶: '传说',
        防御值: 22,
        先攻修正: 6,
        基础属性: { 力量: 8, 敏捷: 20, 体质: 16, 智力: 30, 感知: 18, 魅力: 24 },
        基础状态: {
          HP: { 当前: 320, 最大: 320 },
          MP: { 当前: 250, 最大: 250 },
          SP: { 当前: 45, 最大: 45 },
        },
      },
      '科里维坦·库尔德': {
        等阶: '传说',
        防御值: 30,
        先攻修正: 4,
        基础属性: { 力量: 30, 敏捷: 18, 体质: 30, 智力: 16, 感知: 20, 魅力: 14 },
        基础状态: {
          HP: { 当前: 485, 最大: 485 },
          MP: { 当前: 100, 最大: 100 }, // 龙息能量 100
          SP: { 当前: 200, 最大: 200 },
        },
      },
      '伊利亚·艾尔诺尔': {
        等阶: '传说',
        防御值: 18,
        先攻修正: 5,
        基础属性: { 力量: 8, 敏捷: 18, 体质: 14, 智力: 32, 感知: 20, 魅力: 16 },
        基础状态: {
          HP: { 当前: 210, 最大: 210 },
          MP: { 当前: 300, 最大: 300 },
          SP: { 当前: 0, 最大: 0 },
        },
      },
    },
  };
}

function makeFourLegendsPre() {
  return {
    主角: {
      基础信息: { 姓名: '艾莉卡·冯·艾森' },
      等阶: '史诗',
      防御值: 21,
      先攻修正: 4,
      基础属性: { 力量: 24, 敏捷: 18, 体质: 20, 智力: 12, 感知: 14, 魅力: 16 },
      基础状态: { HP: { 当前: 185, 最大: 185 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 85, 最大: 85 } },
    },
    同伴: {
      '莉莉丝·诺恩': {
        等阶: '史诗',
        防御值: 16,
        先攻修正: 4,
        基础属性: { 力量: 8, 敏捷: 18, 体质: 12, 智力: 28, 感知: 14, 魅力: 22 },
        基础状态: { HP: { 当前: 115, 最大: 115 }, MP: { 当前: 160, 最大: 160 }, SP: { 当前: 25, 最大: 25 } },
      },
      '科里维坦·库尔德': {
        等阶: '史诗',
        防御值: 20,
        先攻修正: 2,
        基础属性: { 力量: 26, 敏捷: 12, 体质: 28, 智力: 14, 感知: 16, 魅力: 10 },
        基础状态: { HP: { 当前: 224, 最大: 224 }, MP: { 当前: 40, 最大: 40 }, SP: { 当前: 110, 最大: 110 } },
      },
      '伊利亚·艾尔诺尔': {
        等阶: '史诗',
        防御值: 13,
        先攻修正: 5,
        基础属性: { 力量: 8, 敏捷: 16, 体质: 12, 智力: 28, 感知: 16, 魅力: 14 },
        基础状态: { HP: { 当前: 75, 最大: 75 }, MP: { 当前: 210, 最大: 210 }, SP: { 当前: 0, 最大: 0 } },
      },
    },
  };
}

const BOSS_ENEMY_CARD = `<enemy_data>
[名称|奥姆尼斯（绝望相）]
[种族|魔族][等阶|神话][等级|25]
[HP|1200|1200][防御值|22][移动速度|15][先攻修正|0]
[属性|力量30|敏捷10|体质30|智力10|感知10|魅力10]
</enemy_data>`;

// 解析回填文本里的各目标最新 HP
function parseDamageResult(resText) {
  const m = resText.match(/【(\d+)\s*点伤害】/);
  return m ? parseInt(m[1], 10) : 0;
}
function parseRollOutcome(resText) {
  const m = resText.match(/→\s*【(大成功|大失败|成功|失败)】/);
  return m ? m[1] : '失败';
}
function parseInitVal(resText) {
  const m = resText.match(/先攻:\s*(-?\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function simulateOneMatch(seed, opts = {}) {
  const withPastDemonLords = !!opts.withAdds;
  const legendaryAdds = !!opts.legendaryAdds;
  const noAbsDomain = !!opts.noAbsDomain;
  const preAwaken = !!opts.preAwaken;
  const focusIlya = !!opts.focusIlya;
  const bossFirst = !!opts.bossFirst;
  const customBossHp = opts.bossHp || 1200;
  const rng = makeRng(seed);
  const sd = preAwaken ? makeFourLegendsPre() : makeFourLegends();
  const boss = { name: '奥姆尼斯（绝望相）', hp: customBossHp, maxHp: customBossHp, def: 22, rank: '神话' };

  // 历代魔王降临召唤池（75% / 50% / 25%，可选史诗原版或传说加强版）
  const pastThresholds = legendaryAdds ? [
    { pct: 0.75, triggered: false, name: '霸王·加尔巴罗斯(传说)', hp: 520, maxHp: 520, def: 27, atkBonus: 18, dmgDice: '4d10+12', rank: '传说', isPhys: true },
    { pct: 0.50, triggered: false, name: '理之主·奥斯维尔(传说)', hp: 380, maxHp: 380, def: 22, atkBonus: 16, dmgDice: '6d8+8', rank: '传说', silenceMage: true },
    { pct: 0.25, triggered: false, name: '残壳·伊莉丝(传说)', hp: 280, maxHp: 280, def: 19, atkBonus: 14, dmgDice: '4d8+6', rank: '传说' },
    { pct: 0.25, triggered: false, name: '万兽之门·亚斯塔禄(传说)', hp: 340, maxHp: 340, def: 21, atkBonus: 14, dmgDice: '4d10+8', rank: '传说', isPhys: true },
  ] : [
    { pct: 0.75, triggered: false, name: '初代魔王·加尔巴罗斯', hp: 400, maxHp: 400, def: 25, atkBonus: 14, dmgDice: '4d10+10', rank: '史诗', isPhys: true },
    { pct: 0.50, triggered: false, name: '二代魔王·奥斯维尔', hp: 300, maxHp: 300, def: 20, atkBonus: 12, dmgDice: '6d8', rank: '史诗', silenceMage: true },
    { pct: 0.25, triggered: false, name: '三代魔王·残壳伊莉丝', hp: 200, maxHp: 200, def: 16, atkBonus: 10, dmgDice: '4d8', rank: '史诗' },
  ];
  const activeAdds = [];

  // 角色独立状态标记
  const state = {
    erikaUndyingUsed: false,
    erikaInvulnRounds: 0,
    erikaThreshold75: false,
    erikaThreshold50: false,
    erikaThreshold25: false,
    lilithDomainRounds: 4, // 开局展开深渊领域·魔女王座（持续4轮：敌无法回血 + 每轮2d12）
    lilithBarrierUsed: false,
    lilithBarrierRounds: 0,
    ilyaAbsDomainUsed: noAbsDomain, // 若开启 noAbsDomain 则直接视为无绝对领域
    ilyaSilenced: false,
    bossOugiUsed: false,
    stunned: { '艾莉卡·冯·艾森': 0, '莉莉丝·诺恩': 0, '科里维坦·库尔德': 0, '伊利亚·艾尔诺尔': 0 },
  };

  let historyTexts = [BOSS_ENEMY_CARD];

  const getAllyRef = (name) => name === '艾莉卡·冯·艾森' ? sd.主角 : sd.同伴[name];
  const aliveAllies = () => ['艾莉卡·冯·艾森', '莉莉丝·诺恩', '科里维坦·库尔德', '伊利亚·艾尔诺尔'].filter(n => getAllyRef(n).基础状态.HP.当前 > 0);

  // 先攻掷骰（调用真引擎 @init）
  const initRes = engine.rewriteMessageWithResults(sd, `
    | 艾莉卡: @init(艾莉卡·冯·艾森, 加值=4)
    | 莉莉丝: @init(莉莉丝·诺恩, 加值=6)
    | 科里维坦: @init(科里维坦·库尔德, 加值=4)
    | 伊利亚: @init(伊利亚·艾尔诺尔, 加值=5)
    | 魔王: @init(奥姆尼斯（绝望相）, 加值=0)
  `, { historyTexts, rng });

  const initOrders = [
    { name: '艾莉卡·冯·艾森', side: 'ally', init: parseInt((initRes.text.match(/艾莉卡:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '莉莉丝·诺恩', side: 'ally', init: parseInt((initRes.text.match(/莉莉丝:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '科里维坦·库尔德', side: 'ally', init: parseInt((initRes.text.match(/科里维坦:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '伊利亚·艾尔诺尔', side: 'ally', init: parseInt((initRes.text.match(/伊利亚:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '奥姆尼斯（绝望相）', side: 'boss', init: bossFirst ? 999 : parseInt((initRes.text.match(/魔王:\s*(-?\d+)/) || [])[1] || '10', 10) },
  ].sort((a, b) => b.init - a.init);

  function applyDamageToAlly(targetName, rawDmg, dmgType) {
    const ref = getAllyRef(targetName);
    if (!ref || ref.基础状态.HP.当前 <= 0) return 0;
    if (targetName === '艾莉卡·冯·艾森' && state.erikaInvulnRounds > 0) return 0;
    if (targetName === '莉莉丝·诺恩' && state.lilithBarrierRounds > 0) return 0;

    let dmg = rawDmg;
    // 被动减伤
    if (targetName === '艾莉卡·冯·艾森' && dmgType !== 'physical') dmg = Math.round(dmg * 0.7);
    if (targetName === '科里维坦·库尔德' && dmgType === 'physical') dmg = Math.round(dmg * 0.5);
    if (targetName === '伊利亚·艾尔诺尔' && dmgType === 'magic') dmg = Math.round(dmg * 0.25);
    if (targetName === '莉莉丝·诺恩' && dmgType === 'magic') dmg = Math.round(dmg * 0.3);

    // 伊利亚绝对领域（每场1次单次受击不超过25%最大HP）
    const cap = Math.floor(ref.基础状态.HP.最大 * 0.25);
    if (!state.ilyaAbsDomainUsed && dmg > cap && dmg >= ref.基础状态.HP.当前) {
      state.ilyaAbsDomainUsed = true;
      dmg = cap;
    }

    ref.基础状态.HP.当前 = Math.max(0, ref.基础状态.HP.当前 - dmg);

    // 艾莉卡权能·不屈（HP归零回50% + 1轮无敌）
    if (targetName === '艾莉卡·冯·艾森' && ref.基础状态.HP.当前 === 0 && !state.erikaUndyingUsed) {
      state.erikaUndyingUsed = true;
      ref.基础状态.HP.当前 = Math.floor(ref.基础状态.HP.最大 * 0.5);
      state.erikaInvulnRounds = 1;
    }
    // 莉莉丝深渊结界（濒死/残血自动开3轮无敌）
    if (targetName === '莉莉丝·诺恩' && ref.基础状态.HP.当前 > 0 && ref.基础状态.HP.当前 < 120 && !state.lilithBarrierUsed) {
      state.lilithBarrierUsed = true;
      state.lilithBarrierRounds = 3;
    }
    return dmg;
  }

  function hitBoss(attackerName, formula, attrKey, hitAdd, isMeleePhysical, forceCrit18 = false, resist = 1) {
    // 同步当前血量给引擎
    const bossCardNow = `<enemy_data>\n[名称|奥姆尼斯（绝望相）][等阶|神话][HP|${boss.hp}|${boss.maxHp}][防御值|${boss.def}]\n</enemy_data>`;
    const hist = [bossCardNow];
    const rollMsg = `@roll(${attackerName}, ${attrKey}, DC=${boss.def}, 加值=${hitAdd})`;
    const rRes = engine.rewriteMessageWithResults(sd, rollMsg, { historyTexts: hist, rng });
    const d20Match = rRes.text.match(/d20\((\d+)\)/);
    const d20 = d20Match ? parseInt(d20Match[1], 10) : 10;
    const outcome = parseRollOutcome(rRes.text);
    const isHit = outcome === '成功' || outcome === '大成功';
    if (!isHit) return 0;

    const isCrit = d20 === 20 || (forceCrit18 && d20 >= 18);
    // 计算万骸碑林减伤（约平均2层 = 10%）
    const dmgRes = engine.rewriteMessageWithResults(sd, `@dmg(${attackerName}, 奥姆尼斯（绝望相）, ${formula}, 暴击=${isCrit}, 抗性=${resist})`, { historyTexts: hist, rng });
    const dmg = parseDamageResult(dmgRes.text);
    boss.hp = Math.max(0, boss.hp - dmg);

    // 魔王概念侵蚀：近战物理反伤 20%
    if (isMeleePhysical && dmg > 0) {
      const refl = Math.max(7, Math.round(dmg * 0.2));
      applyDamageToAlly(attackerName, refl, 'true');
    }
    return dmg;
  }

  let round = 0;
  let totalDmgToBoss = 0;

  while (round < 30 && boss.hp > 0 && aliveAllies().length > 0) {
    round++;

    // 1. 回合初环境与领域结算
    if (state.erikaInvulnRounds > 0) state.erikaInvulnRounds--;
    if (state.lilithBarrierRounds > 0) state.lilithBarrierRounds--;

    // 魔王残渣的绝望回血（若深渊领域激活则无法恢复）
    if (state.lilithDomainRounds > 0) {
      state.lilithDomainRounds--;
      // 深渊领域 2d12 + 永冻领域 4d6 固定场伤
      const dotRes = engine.rewriteMessageWithResults(sd, `@dmg(莉莉丝·诺恩, 奥姆尼斯（绝望相）, 2d12+4d6, 抗性=1)`, { historyTexts: [`<enemy_data>[名称|奥姆尼斯（绝望相）][等阶|神话][HP|${boss.hp}|${boss.maxHp}]</enemy_data>`], rng });
      const dotDmg = parseDamageResult(dotRes.text);
      boss.hp = Math.max(0, boss.hp - dotDmg);
      totalDmgToBoss += dotDmg;
    } else {
      boss.hp = Math.min(boss.maxHp, boss.hp + 60);
      // 只有永冻领域 4d6 场伤
      const dotRes = engine.rewriteMessageWithResults(sd, `@dmg(科里维坦·库尔德, 奥姆尼斯（绝望相）, 4d6, 抗性=1)`, { historyTexts: [`<enemy_data>[名称|奥姆尼斯（绝望相）][等阶|神话][HP|${boss.hp}|${boss.maxHp}]</enemy_data>`], rng });
      const dotDmg = parseDamageResult(dotRes.text);
      boss.hp = Math.max(0, boss.hp - dotDmg);
      totalDmgToBoss += dotDmg;
    }

    // 领域内敌方全体每轮 2d6 暗蚀
    for (const an of aliveAllies()) {
      const auraRes = engine.rewriteMessageWithResults(sd, `@dmg(2d6)`, { rng });
      applyDamageToAlly(an, parseDamageResult(auraRes.text), 'magic');
    }

    // 2. 历代魔王降临检查（若启用场景 B）
    if (withPastDemonLords) {
      for (const th of pastThresholds) {
        if (!th.triggered && boss.hp > 0 && boss.hp <= boss.maxHp * th.pct) {
          th.triggered = true;
          activeAdds.push({ ...th });
        }
      }
    }

    // 3. 按先攻顺位行动
    for (const unit of initOrders) {
      if (boss.hp <= 0 || aliveAllies().length === 0) break;

      if (unit.side === 'ally') {
        const ref = getAllyRef(unit.name);
        if (ref.基础状态.HP.当前 <= 0) continue;
        if (state.stunned[unit.name] > 0) {
          state.stunned[unit.name]--;
          continue;
        }

        // 若场上存在历代魔王召唤物，50%概率由主力集火清理召唤物，否则集火本体
        const targetIsAdd = activeAdds.length > 0 && (unit.name === '艾莉卡·冯·艾森' || unit.name === '科里维坦·库尔德');

        if (unit.name === '艾莉卡·冯·艾森') {
          let attacks = 1;
          const hpPct = ref.基础状态.HP.当前 / ref.基础状态.HP.最大;
          if (!state.erikaThreshold75 && hpPct <= 0.75) { state.erikaThreshold75 = true; attacks += 1; }
          if (!state.erikaThreshold25 && hpPct <= 0.25) {
            state.erikaThreshold25 = true;
            ref.基础状态.HP.当前 = Math.max(1, Math.floor(ref.基础状态.HP.当前 * 0.5));
            attacks += 2;
          }
          const extra50 = hpPct <= 0.50 ? '+3d8' : '';
          for (let a = 0; a < attacks && boss.hp > 0; a++) {
            if (targetIsAdd && activeAdds.length > 0) {
              const add = activeAdds[0];
              const d = Math.round(engine.rewriteMessageWithResults(sd, `@dmg(艾莉卡·冯·艾森, ${add.name}, 3d10+12${extra50})`, { rng }).text.match(/【(\d+)\s*点伤害】/)?.[1] || 0);
              add.hp = Math.max(0, add.hp - d);
              if (add.hp === 0) activeAdds.shift();
            } else {
              totalDmgToBoss += hitBoss('艾莉卡·冯·艾森', `3d10+12${extra50}`, '力量', 5, true, true, 0.9);
            }
          }
        } else if (unit.name === '莉莉丝·诺恩') {
          totalDmgToBoss += hitBoss('莉莉丝·诺恩', '10d10+6d8', '智力', 4, false, state.lilithBarrierRounds > 0, 0.9);
        } else if (unit.name === '科里维坦·库尔德') {
          if (ref.基础状态.MP.当前 >= 20) {
            ref.基础状态.MP.当前 -= 20;
            // 绝对零度龙息（自动命中 12d10 × 传说2.2）
            const dRes = engine.rewriteMessageWithResults(sd, `@dmg(科里维坦·库尔德, 奥姆尼斯（绝望相）, 12d10, 抗性=0.9)`, { rng });
            const d = parseDamageResult(dRes.text);
            boss.hp = Math.max(0, boss.hp - d);
            totalDmgToBoss += d;
          } else {
            totalDmgToBoss += hitBoss('科里维坦·库尔德', '4d10+10+3d8', '力量', 3, true, false, 0.9);
          }
        } else if (unit.name === '伊利亚·艾尔诺尔') {
          if (state.ilyaSilenced) {
            state.ilyaSilenced = false;
            continue;
          }
          // 觉醒版真理刻印：每轮共释放 3 次 12d10；未觉醒版：每轮 1 次 6d8
          const casts = preAwaken ? 1 : 3;
          const spellDice = preAwaken ? '6d8' : '12d10';
          for (let cast = 0; cast < casts && boss.hp > 0; cast++) {
            totalDmgToBoss += hitBoss('伊利亚·艾尔诺尔', spellDice, '智力', preAwaken ? 3 : 5, false, false, 0.95);
          }
        }
      } else {
        // 魔王行动
        const allies = aliveAllies();
        if (!allies.length) break;

        // HP <= 10% 释放终焉万骸归葬（每场1次）
        if (!state.bossOugiUsed && boss.hp <= boss.maxHp * 0.1) {
          state.bossOugiUsed = true;
          for (const an of allies) {
            const sv = engine.rewriteMessageWithResults(sd, `@roll(${an}, 敏捷, DC=26, 加值=0)`, { rng });
            const ok = ['成功', '大成功'].includes(parseRollOutcome(sv.text));
            if (ok) {
              const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${an}, 8d12)`, { rng });
              applyDamageToAlly(an, parseDamageResult(dRes.text), 'magic');
            } else {
              const ref = getAllyRef(an);
              applyDamageToAlly(an, Math.floor(ref.基础状态.HP.最大 * 0.25), 'true');
              state.stunned[an] += 2;
            }
          }
        } else {
          // 轮流使用：若开启 focusIlya 且伊利亚存活，魔王优先用高伤物理/酸液双连或锁头点名伊利亚！
          const ilyaAlive = allies.includes('伊利亚·艾尔诺尔');
          const move = round % 3;
          if (focusIlya && ilyaAlive) {
            // 优先使用 触须横扫（近战物理+20，对伊利亚无75%魔免！）+ 顺带扫到艾莉卡
            const targets = ['伊利亚·艾尔诺尔', ...allies.filter(n => n !== '伊利亚·艾尔诺尔').slice(0, 1)];
            for (const tn of targets) {
              if (getAllyRef(tn).基础状态.HP.当前 <= 0) continue;
              const tDef = getAllyRef(tn).防御值;
              const hitRoll = engine.rewriteMessageWithResults(sd, `@roll(奥姆尼斯（绝望相）, 力量, DC=${tDef}, 加值=5)`, { rng });
              if (['成功', '大成功'].includes(parseRollOutcome(hitRoll.text))) {
                const isCrit = /d20\(20\)/.test(hitRoll.text);
                const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d12+20, 暴击=${isCrit})`, { rng });
                applyDamageToAlly(tn, parseDamageResult(dRes.text), 'physical');
              }
            }
          } else if (move === 1) {
            // 触须横扫打击2个活着的单位
            const targets = allies.slice(0, 2);
            for (const tn of targets) {
              const tDef = getAllyRef(tn).防御值;
              const hitRoll = engine.rewriteMessageWithResults(sd, `@roll(奥姆尼斯（绝望相）, 力量, DC=${tDef}, 加值=5)`, { rng });
              if (['成功', '大成功'].includes(parseRollOutcome(hitRoll.text))) {
                const isCrit = /d20\(20\)/.test(hitRoll.text);
                const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d12+20, 暴击=${isCrit})`, { rng });
                applyDamageToAlly(tn, parseDamageResult(dRes.text), 'physical');
              }
            }
          } else if (move === 2) {
            // 酸液喷吐打击2个后排优先单位
            const targets = [...allies].reverse().slice(0, 2);
            for (const tn of targets) {
              const tDef = getAllyRef(tn).防御值;
              const hitRoll = engine.rewriteMessageWithResults(sd, `@roll(奥姆尼斯（绝望相）, 体质, DC=${tDef}, 加值=5)`, { rng });
              if (['成功', '大成功'].includes(parseRollOutcome(hitRoll.text))) {
                const isCrit = /d20\(20\)/.test(hitRoll.text);
                const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d12+20, 暴击=${isCrit})`, { rng });
                applyDamageToAlly(tn, parseDamageResult(dRes.text), 'magic');
              }
            }
          } else {
            // 遗民哀嚎：全队 8d8 精神 + 意志DC24 失败眩晕1轮
            for (const tn of allies) {
              const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d8)`, { rng });
              applyDamageToAlly(tn, parseDamageResult(dRes.text), 'magic');
              const sv = engine.rewriteMessageWithResults(sd, `@roll(${tn}, 感知, DC=24, 加值=0)`, { rng });
              if (!['成功', '大成功'].includes(parseRollOutcome(sv.text))) {
                state.stunned[tn] += 1;
              }
            }
          }
        }

        // 活跃历代魔王召唤物轮流出手
        for (const add of activeAdds) {
          const al2 = aliveAllies();
          if (!al2.length) break;
          if (add.silenceMage && al2.includes('伊利亚·艾尔诺尔') && rng() < 0.5) {
            state.ilyaSilenced = true;
          }
          const tn = (focusIlya && al2.includes('伊利亚·艾尔诺尔')) ? '伊利亚·艾尔诺尔' : al2[Math.floor(rng() * al2.length)];
          const tDef = getAllyRef(tn).防御值;
          const d20 = Math.floor(rng() * 20) + 1;
          if (d20 === 20 || d20 + add.atkBonus >= tDef) {
            const dRes = engine.rewriteMessageWithResults(sd, `@dmg(${add.dmgDice})`, { rng });
            const mult = add.rank === '传说' ? 2.2 : 1.8;
            const rawD = Math.round(parseDamageResult(dRes.text) * mult);
            applyDamageToAlly(tn, rawD, add.isPhys ? 'physical' : 'magic');
          }
        }
      }
    }
  }

  return {
    legendsWin: boss.hp === 0 && aliveAllies().length > 0,
    rounds: round,
    survivors: aliveAllies().length,
    bossHpLeft: boss.hp,
    ilyaDead: getAllyRef('伊利亚·艾尔诺尔').基础状态.HP.当前 <= 0,
  };
}

function runSuite(label, n, opts = {}) {
  let wins = 0;
  let ilyaDeaths = 0;
  let totalRounds = 0;
  let totalSurvivorsOnWin = 0;
  let bossHpOnLoss = 0;
  const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const res = simulateOneMatch(10000 + i * 37, opts);
    if (res.ilyaDead) ilyaDeaths++;
    if (res.legendsWin) {
      wins++;
      totalSurvivorsOnWin += res.survivors;
    } else {
      bossHpOnLoss += res.bossHpLeft;
    }
    totalRounds += res.rounds;
  }
  const ms = Date.now() - t0;
  const winRate = ((wins / n) * 100).toFixed(1);
  const ilyaDeadRate = ((ilyaDeaths / n) * 100).toFixed(1);
  const avgRounds = (totalRounds / n).toFixed(2);
  const avgSurv = wins ? (totalSurvivorsOnWin / wins).toFixed(2) : '0.00';
  const avgBossLeft = (n - wins) ? (bossHpOnLoss / (n - wins)).toFixed(0) : '0';
  console.log(`\n=== [${label}] (${n}局 | 耗时 ${ms}ms) ===`);
  console.log(`小队胜率: ${wins}/${n} (${winRate}%) | 伊利亚阵亡率: ${ilyaDeaths}/${n} (${ilyaDeadRate}%)`);
  console.log(`平均结束回合: ${avgRounds} 轮 | 胜场平均存活: ${avgSurv}/4 人 | 败场魔王平均剩HP: ${avgBossLeft}`);
}

const N = parseInt(process.argv[2] || '500', 10);
runSuite('场景A：保留绝对领域 + 传说历代（2500HP·不刻意锁头）', N, { withAdds: true, legendaryAdds: true, noAbsDomain: false, bossHp: 2500 });
runSuite('场景B：保留绝对领域 + 传说历代（2500HP·正常先攻锁头伊利亚）', N, { withAdds: true, legendaryAdds: true, noAbsDomain: false, focusIlya: true, bossHp: 2500 });
runSuite('场景C：保留绝对领域 + 传说历代（2500HP·魔王先手锁头伊利亚）', N, { withAdds: true, legendaryAdds: true, noAbsDomain: false, focusIlya: true, bossFirst: true, bossHp: 2500 });
runSuite('场景D：对比参考·去掉绝对领域 + 传说历代（2500HP·不刻意锁头）', N, { withAdds: true, legendaryAdds: true, noAbsDomain: true, bossHp: 2500 });
