/**
 * 伊瑟利亚大陆 3.9 · 第三代四传奇（897讨伐期传说版）vs 第五代魔王·奥姆尼斯三阶段（2500HP+传说级历代残渣）
 * 基于真实 叙事减负自动化脚本.js 规则引擎
 */
import fs from 'node:fs';
import vm from 'node:vm';

const ENGINE_PATH = 'G:/酒馆/编写模板/iseria-ui-clone/scripts/叙事减负自动化脚本.js';
const engineCode = fs.readFileSync(ENGINE_PATH, 'utf8');

const sandbox = { console, Math, Date, setTimeout, clearTimeout, window: {}, globalThis: null };
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(engineCode, sandbox);
const engine = sandbox.__iseriaAutoEngine;

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGen3Legends() {
  return {
    主角: {
      基础信息: { 姓名: '莱昂哈特·冯·韦斯特' },
      等阶: '传说',
      防御值: 23,
      先攻修正: 4,
      基础属性: { 力量: 24, 敏捷: 18, 体质: 22, 智力: 14, 感知: 18, 魅力: 19 },
      基础状态: { HP: { 当前: 335, 最大: 335 }, MP: { 当前: 120, 最大: 120 }, SP: { 当前: 120, 最大: 120 } },
    },
    同伴: {
      '伊芙·卡斯特尔': {
        等阶: '传说',
        防御值: 19,
        先攻修正: 4,
        基础属性: { 力量: 11, 敏捷: 18, 体质: 16, 智力: 27, 感知: 23, 魅力: 18 },
        基础状态: { HP: { 当前: 275, 最大: 275 }, MP: { 当前: 360, 最大: 360 }, SP: { 当前: 60, 最大: 60 } },
      },
      '瓦尔德拉': {
        等阶: '传说',
        防御值: 27,
        先攻修正: 4,
        基础属性: { 力量: 26, 敏捷: 16, 体质: 26, 智力: 19, 感知: 20, 魅力: 18 },
        基础状态: { HP: { 当前: 475, 最大: 475 }, MP: { 当前: 240, 最大: 240 }, SP: { 当前: 150, 最大: 150 } },
      },
      '阿德里安·莫里斯': {
        等阶: '传说',
        防御值: 19,
        先攻修正: 5,
        基础属性: { 力量: 12, 敏捷: 16, 体质: 17, 智力: 28, 感知: 22, 魅力: 17 },
        基础状态: { HP: { 当前: 225, 最大: 225 }, MP: { 当前: 380, 最大: 380 }, SP: { 当前: 70, 最大: 70 } },
      },
    },
  };
}

function parseDamageResult(t) {
  const m = t.match(/【(\d+)\s*点伤害】/);
  return m ? parseInt(m[1], 10) : 0;
}
function parseRollOutcome(t) {
  const m = t.match(/→\s*【(大成功|大失败|成功|失败)】/);
  return m ? m[1] : '失败';
}

function simulateGen3Match(seed, opts = {}) {
  const bossHp = opts.bossHp || 2500;
  const focusSage = !!opts.focusSage;
  const bossFirst = !!opts.bossFirst;
  const rng = makeRng(seed);
  const sd = makeGen3Legends();
  const boss = { name: '奥姆尼斯（绝望相）', hp: bossHp, maxHp: bossHp, def: 22, rank: '神话' };

  const pastThresholds = [
    { pct: 0.75, triggered: false, name: '霸王·加尔巴罗斯(传说)', hp: 520, maxHp: 520, def: 27, atkBonus: 18, dmgDice: '4d10+12', rank: '传说', isPhys: true },
    { pct: 0.50, triggered: false, name: '理之主·奥斯维尔(传说)', hp: 380, maxHp: 380, def: 22, atkBonus: 16, dmgDice: '6d8+8', rank: '传说', silenceMage: true },
    { pct: 0.25, triggered: false, name: '残壳·伊莉丝(传说)', hp: 280, maxHp: 280, def: 19, atkBonus: 14, dmgDice: '4d8+6', rank: '传说' },
    { pct: 0.25, triggered: false, name: '万兽之门·亚斯塔禄(传说)', hp: 340, maxHp: 340, def: 21, atkBonus: 14, dmgDice: '4d10+8', rank: '传说', isPhys: true },
  ];
  const activeAdds = [];

  const state = {
    leoUndyingUsed: false,
    leoInvulnRounds: 0,
    eveDomainRounds: 4, // 焦土枯穗领域 4轮：敌无法常规治愈 + 每轮2d10
    valdraDomeRounds: 4, // 霜铁穹壁 4轮：敌每轮3d6 + 首次致命AOE减半
    valdraAoeHalfUsed: false,
    adrianSandboxRounds: 4, // 无悔沙盘 4轮：全队命中+3、暴击范围+1
    adrianShield: 75, // 每轮奥术析理盾（受终末零点减半后37）
    adrianSilenced: false,
    bossOugiUsed: false,
    stunned: { '莱昂哈特·冯·韦斯特': 0, '伊芙·卡斯特尔': 0, '瓦尔德拉': 0, '阿德里安·莫里斯': 0 },
  };

  const getAllyRef = (n) => n === '莱昂哈特·冯·韦斯特' ? sd.主角 : sd.同伴[n];
  const aliveAllies = () => ['莱昂哈特·冯·韦斯特', '伊芙·卡斯特尔', '瓦尔德拉', '阿德里安·莫里斯'].filter(n => getAllyRef(n).基础状态.HP.当前 > 0);

  const initRes = engine.rewriteMessageWithResults(sd, `
    | 莱昂: @init(莱昂哈特·冯·韦斯特, 加值=4)
    | 伊芙: @init(伊芙·卡斯特尔, 加值=4)
    | 瓦尔: @init(瓦尔德拉, 加值=4)
    | 阿德: @init(阿德里安·莫里斯, 加值=5)
    | 魔王: @init(奥姆尼斯（绝望相）, 加值=0)
  `, { historyTexts: [`<enemy_data>[名称|奥姆尼斯（绝望相）][等阶|神话][HP|${boss.hp}|${boss.maxHp}]</enemy_data>`], rng });

  const initOrders = [
    { name: '莱昂哈特·冯·韦斯特', side: 'ally', init: parseInt((initRes.text.match(/莱昂:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '伊芙·卡斯特尔', side: 'ally', init: parseInt((initRes.text.match(/伊芙:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '瓦尔德拉', side: 'ally', init: parseInt((initRes.text.match(/瓦尔:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '阿德里安·莫里斯', side: 'ally', init: parseInt((initRes.text.match(/阿德:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '奥姆尼斯（绝望相）', side: 'boss', init: bossFirst ? 999 : parseInt((initRes.text.match(/魔王:\s*(-?\d+)/) || [])[1] || '10', 10) },
  ].sort((a, b) => b.init - a.init);

  function applyDamageToAlly(targetName, rawDmg, dmgType, isAoe = false) {
    const ref = getAllyRef(targetName);
    if (!ref || ref.基础状态.HP.当前 <= 0) return 0;
    if (targetName === '莱昂哈特·冯·韦斯特' && state.leoInvulnRounds > 0) return 0;

    let dmg = rawDmg;
    if (isAoe && state.valdraDomeRounds > 0 && !state.valdraAoeHalfUsed && dmg >= ref.基础状态.HP.当前 * 0.6) {
      state.valdraAoeHalfUsed = true;
      dmg = Math.round(dmg * 0.5);
    }
    if (targetName === '莱昂哈特·冯·韦斯特' && dmgType !== 'physical') dmg = Math.round(dmg * 0.75);
    if (targetName === '瓦尔德拉' && dmgType === 'physical') dmg = Math.round(dmg * 0.5);
    if (targetName === '伊芙·卡斯特尔' && dmgType === 'magic') dmg = Math.round(dmg * 0.45);
    if (targetName === '阿德里安·莫里斯' && dmgType === 'magic') dmg = Math.round(dmg * 0.45);

    if (targetName === '阿德里安·莫里斯' && state.adrianShield > 0) {
      const absorb = Math.min(state.adrianShield, dmg);
      state.adrianShield -= absorb;
      dmg -= absorb;
    }

    ref.基础状态.HP.当前 = Math.max(0, ref.基础状态.HP.当前 - dmg);

    // 莱昂哈特传说权能·晨誓断罪：HP归零以40%HP矗立并无敌1轮，立即必中反击 8d10+8+4d8
    if (targetName === '莱昂哈特·冯·韦斯特' && ref.基础状态.HP.当前 === 0 && !state.leoUndyingUsed) {
      state.leoUndyingUsed = true;
      ref.基础状态.HP.当前 = Math.floor(ref.基础状态.HP.最大 * 0.4);
      state.leoInvulnRounds = 1;
      const cRes = engine.rewriteMessageWithResults(sd, `@dmg(莱昂哈特·冯·韦斯特, 奥姆尼斯（绝望相）, 8d10+8+4d8, 抗性=0.95)`, { rng });
      boss.hp = Math.max(0, boss.hp - parseDamageResult(cRes.text));
    }
    return dmg;
  }

  function hitBoss(attackerName, formula, attrKey, hitAdd, isMeleePhysical, baseCritMin = 20, resist = 0.9) {
    const sandHit = state.adrianSandboxRounds > 0 ? 3 : 0;
    const sandCrit = state.adrianSandboxRounds > 0 ? 1 : 0;
    const rollMsg = `@roll(${attackerName}, ${attrKey}, DC=${boss.def}, 加值=${hitAdd + sandHit})`;
    const rRes = engine.rewriteMessageWithResults(sd, rollMsg, { rng });
    const d20Match = rRes.text.match(/d20\((\d+)\)/);
    const d20 = d20Match ? parseInt(d20Match[1], 10) : 10;
    if (!['成功', '大成功'].includes(parseRollOutcome(rRes.text))) return 0;

    const isCrit = d20 >= (baseCritMin - sandCrit);
    const dmgRes = engine.rewriteMessageWithResults(sd, `@dmg(${attackerName}, 奥姆尼斯（绝望相）, ${formula}, 暴击=${isCrit}, 抗性=${resist})`, { rng });
    const dmg = parseDamageResult(dmgRes.text);
    boss.hp = Math.max(0, boss.hp - dmg);
    if (isMeleePhysical && dmg > 0) {
      applyDamageToAlly(attackerName, Math.max(7, Math.round(dmg * 0.2)), 'true');
    }
    return dmg;
  }

  let round = 0;
  while (round < 30 && boss.hp > 0 && aliveAllies().length > 0) {
    round++;
    if (state.leoInvulnRounds > 0) state.leoInvulnRounds--;
    if (state.adrianSandboxRounds > 0) state.adrianSandboxRounds--;
    // 终末零点法则：阿德里安每轮护盾上限减半
    if (aliveAllies().includes('阿德里安·莫里斯')) state.adrianShield = 37;

    // 领域结算（伊芙焦土领域禁疗 + 2d10；瓦尔德拉霜铁穹壁 3d6）
    if (state.eveDomainRounds > 0) {
      state.eveDomainRounds--;
      const dRes = engine.rewriteMessageWithResults(sd, `@dmg(伊芙·卡斯特尔, 奥姆尼斯（绝望相）, 2d10, 抗性=1)`, { rng });
      boss.hp = Math.max(0, boss.hp - parseDamageResult(dRes.text));
    } else {
      boss.hp = Math.min(boss.maxHp, boss.hp + 125); // 2500HP 的 5% = 125HP
    }
    if (state.valdraDomeRounds > 0) {
      state.valdraDomeRounds--;
      const dRes = engine.rewriteMessageWithResults(sd, `@dmg(瓦尔德拉, 奥姆尼斯（绝望相）, 3d6, 抗性=1)`, { rng });
      boss.hp = Math.max(0, boss.hp - parseDamageResult(dRes.text));
    }

    // 魔王光环每轮全体 2d6
    for (const an of aliveAllies()) {
      const auraRes = engine.rewriteMessageWithResults(sd, `@dmg(2d6)`, { rng });
      applyDamageToAlly(an, parseDamageResult(auraRes.text), 'magic');
    }

    for (const th of pastThresholds) {
      if (!th.triggered && boss.hp > 0 && boss.hp <= boss.maxHp * th.pct) {
        th.triggered = true;
        activeAdds.push({ ...th });
      }
    }

    for (const unit of initOrders) {
      if (boss.hp <= 0 || aliveAllies().length === 0) break;
      if (unit.side === 'ally') {
        const ref = getAllyRef(unit.name);
        if (ref.基础状态.HP.当前 <= 0) continue;
        if (state.stunned[unit.name] > 0) { state.stunned[unit.name]--; continue; }

        if (unit.name === '莱昂哈特·冯·韦斯特') {
          hitBoss('莱昂哈特·冯·韦斯特', '5d10+8+5d6', '力量', 4, true, 18, 0.9);
        } else if (unit.name === '伊芙·卡斯特尔') {
          hitBoss('伊芙·卡斯特尔', '7d10+8', '智力', 4, false, 20, 0.9);
        } else if (unit.name === '瓦尔德拉') {
          if (ref.基础状态.MP.当前 >= 35) {
            ref.基础状态.MP.当前 -= 35;
            const dRes = engine.rewriteMessageWithResults(sd, `@dmg(瓦尔德拉, 奥姆尼斯（绝望相）, 8d10, 抗性=0.9)`, { rng });
            boss.hp = Math.max(0, boss.hp - parseDamageResult(dRes.text));
          } else {
            hitBoss('瓦尔德拉', '5d10+10+2d8', '力量', 4, true, 20, 0.9);
          }
        } else if (unit.name === '阿德里安·莫里斯') {
          if (state.adrianSilenced) { state.adrianSilenced = false; continue; }
          hitBoss('阿德里安·莫里斯', '9d10+8', '智力', 4, false, 20, 0.95);
        }
      } else {
        const allies = aliveAllies();
        if (!allies.length) break;

        if (!state.bossOugiUsed && boss.hp <= boss.maxHp * 0.1) {
          state.bossOugiUsed = true;
          for (const an of allies) {
            const sv = engine.rewriteMessageWithResults(sd, `@roll(${an}, 敏捷, DC=26, 加值=0)`, { rng });
            if (['成功', '大成功'].includes(parseRollOutcome(sv.text))) {
              const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${an}, 8d12)`, { rng });
              applyDamageToAlly(an, parseDamageResult(dRes.text), 'magic', true);
            } else {
              applyDamageToAlly(an, Math.floor(getAllyRef(an).基础状态.HP.最大 * 0.25), 'true', true);
              state.stunned[an] += 2;
            }
          }
        } else if (focusSage && allies.includes('阿德里安·莫里斯')) {
          const targets = ['阿德里安·莫里斯', ...allies.filter(n => n !== '阿德里安·莫里斯').slice(0, 1)];
          for (const tn of targets) {
            const hitRoll = engine.rewriteMessageWithResults(sd, `@roll(奥姆尼斯（绝望相）, 力量, DC=${getAllyRef(tn).防御值}, 加值=5)`, { rng });
            if (['成功', '大成功'].includes(parseRollOutcome(hitRoll.text))) {
              const isCrit = /d20\(20\)/.test(hitRoll.text);
              const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d12+20, 暴击=${isCrit})`, { rng });
              applyDamageToAlly(tn, parseDamageResult(dRes.text), 'physical', false);
            }
          }
        } else {
          const move = round % 3;
          if (move === 1 || move === 2) {
            const targets = move === 1 ? allies.slice(0, 2) : [...allies].reverse().slice(0, 2);
            for (const tn of targets) {
              const hitRoll = engine.rewriteMessageWithResults(sd, `@roll(奥姆尼斯（绝望相）, 力量, DC=${getAllyRef(tn).防御值}, 加值=5)`, { rng });
              if (['成功', '大成功'].includes(parseRollOutcome(hitRoll.text))) {
                const isCrit = /d20\(20\)/.test(hitRoll.text);
                const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d12+20, 暴击=${isCrit})`, { rng });
                applyDamageToAlly(tn, parseDamageResult(dRes.text), move === 1 ? 'physical' : 'magic', move === 2);
              }
            }
          } else {
            for (const tn of allies) {
              const dRes = engine.rewriteMessageWithResults(sd, `@dmg(奥姆尼斯（绝望相）, ${tn}, 8d8)`, { rng });
              applyDamageToAlly(tn, parseDamageResult(dRes.text), 'magic', true);
              const sv = engine.rewriteMessageWithResults(sd, `@roll(${tn}, 感知, DC=24, 加值=0)`, { rng });
              if (!['成功', '大成功'].includes(parseRollOutcome(sv.text))) state.stunned[tn] += 1;
            }
          }
        }

        for (const add of activeAdds) {
          const al2 = aliveAllies();
          if (!al2.length) break;
          if (add.silenceMage && al2.includes('阿德里安·莫里斯') && rng() < 0.5) state.adrianSilenced = true;
          const tn = (focusSage && al2.includes('阿德里安·莫里斯')) ? '阿德里安·莫里斯' : al2[Math.floor(rng() * al2.length)];
          const d20 = Math.floor(rng() * 20) + 1;
          if (d20 === 20 || d20 + add.atkBonus >= getAllyRef(tn).防御值) {
            const dRes = engine.rewriteMessageWithResults(sd, `@dmg(${add.dmgDice})`, { rng });
            applyDamageToAlly(tn, Math.round(parseDamageResult(dRes.text) * 2.2), add.isPhys ? 'physical' : 'magic');
          }
        }
      }
    }
  }

  return { legendsWin: boss.hp === 0 && aliveAllies().length > 0, rounds: round, survivors: aliveAllies().length, bossHpLeft: boss.hp };
}

function runSuite(label, n, opts = {}) {
  let wins = 0, totalRounds = 0, totalSurv = 0, bossLeft = 0;
  const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const r = simulateGen3Match(20000 + i * 37, opts);
    if (r.legendsWin) { wins++; totalSurv += r.survivors; } else bossLeft += r.bossHpLeft;
    totalRounds += r.rounds;
  }
  console.log(`\n=== [${label}] (${n}局 | ${Date.now() - t0}ms) ===`);
  console.log(`第三代四传奇 胜率: ${wins}/${n} (${((wins / n) * 100).toFixed(1)}%)`);
  console.log(`平均结束回合: ${(totalRounds / n).toFixed(2)} 轮 | 胜场存活: ${wins ? (totalSurv / wins).toFixed(2) : '0.00'}/4 人 | 败场魔王平均剩HP: ${(n - wins) ? (bossLeft / (n - wins)).toFixed(0) : 0}`);
}

const N = parseInt(process.argv[2] || '500', 10);
runSuite('场景A：第三代四传奇(897传说) vs 新版魔王三阶段(2500HP·常规)', N, { bossHp: 2500 });
runSuite('场景B：第三代四传奇(897传说) vs 新版魔王三阶段(2500HP·魔王先手锁头阿德里安)', N, { bossHp: 2500, focusSage: true, bossFirst: true });
runSuite('场景C：第三代四传奇(897传说) vs 旧版魔王三阶段(1200HP·对比参考)', N, { bossHp: 1200 });
