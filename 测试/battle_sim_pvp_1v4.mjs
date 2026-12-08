/**
 * 伊瑟利亚大陆 3.9 · PvP 1v4 测试：四传奇觉醒版（单挑） vs 史诗豪华四人组（伊莲娜·索菲亚 + 加雷斯 + 阿图尔大汗 + 海妖女王涅瑞雅）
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

function makeEpicTeam() {
  return {
    '伊莲娜·索菲亚': {
      等阶: '史诗', 防御值: 15, 先攻修正: 2,
      基础属性: { 力量: 8, 敏捷: 12, 体质: 12, 智力: 14, 感知: 26, 魅力: 23 },
      基础状态: { HP: { 当前: 116, 最大: 116 }, MP: { 当前: 122, 最大: 122 }, SP: { 当前: 0, 最大: 0 } },
    },
    '加雷斯·兰斯洛特': {
      等阶: '史诗', 防御值: 24, 先攻修正: 2,
      基础属性: { 力量: 22, 敏捷: 12, 体质: 20, 智力: 14, 感知: 24, 魅力: 18 },
      基础状态: { HP: { 当前: 220, 最大: 220 }, MP: { 当前: 60, 最大: 60 }, SP: { 当前: 70, 最大: 70 } },
    },
    '阿图尔·戈尔卡': {
      等阶: '史诗', 防御值: 18, 先攻修正: 5,
      基础属性: { 力量: 24, 敏捷: 18, 体质: 22, 智力: 14, 感知: 16, 魅力: 16 },
      基础状态: { HP: { 当前: 188, 最大: 188 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 86, 最大: 86 } },
    },
    '涅瑞雅·穆尔纳': {
      等阶: '史诗', 防御值: 18, 先攻修正: 4,
      基础属性: { 力量: 12, 敏捷: 16, 体质: 16, 智力: 24, 感知: 22, 魅力: 20 },
      基础状态: { HP: { 当前: 189, 最大: 189 }, MP: { 当前: 196, 最大: 196 }, SP: { 当前: 0, 最大: 0 } },
    },
  };
}

const LEGENDS = {
  erika: {
    key: 'erika', name: '勇者·艾莉卡',
    等阶: '传说', 防御值: 21, 先攻修正: 4,
    基础属性: { 力量: 24, 敏捷: 18, 体质: 20, 智力: 12, 感知: 14, 魅力: 16 },
    基础状态: { HP: { 当前: 313, 最大: 313 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 120, 最大: 120 } },
  },
  lilith: {
    key: 'lilith', name: '魔女·莉莉丝',
    等阶: '传说', 防御值: 22, 先攻修正: 6,
    基础属性: { 力量: 8, 敏捷: 20, 体质: 16, 智力: 30, 感知: 18, 魅力: 24 },
    基础状态: { HP: { 当前: 320, 最大: 320 }, MP: { 当前: 250, 最大: 250 }, SP: { 当前: 45, 最大: 45 } },
  },
  corivitan: {
    key: 'corivitan', name: '神龙·科里维坦',
    等阶: '传说', 防御值: 30, 先攻修正: 4,
    基础属性: { 力量: 30, 敏捷: 18, 体质: 30, 智力: 16, 感知: 20, 魅力: 14 },
    基础状态: { HP: { 当前: 485, 最大: 485 }, MP: { 当前: 100, 最大: 100 }, SP: { 当前: 200, 最大: 200 } },
  },
  ilya: {
    key: 'ilya', name: '贤者·伊利亚',
    等阶: '传说', 防御值: 18, 先攻修正: 5,
    基础属性: { 力量: 8, 敏捷: 18, 体质: 14, 智力: 32, 感知: 20, 魅力: 16 },
    基础状态: { HP: { 当前: 210, 最大: 210 }, MP: { 当前: 300, 最大: 300 }, SP: { 当前: 0, 最大: 0 } },
  },
};

function parseDmg(t) { const m = t.match(/【(\d+)\s*点伤害】/); return m ? parseInt(m[1], 10) : 0; }
function parseHeal(t) { const m = t.match(/【恢复\s*(\d+)\s*点生命】/); return m ? parseInt(m[1], 10) : 0; }
function parseRoll(t) { const m = t.match(/→\s*【(大成功|大失败|成功|失败)】/); return m ? m[1] : '失败'; }

function simulate1v4(seed, legendKey) {
  const rng = makeRng(seed);
  const leg = JSON.parse(JSON.stringify(LEGENDS[legendKey]));
  const team = makeEpicTeam();
  const sd = { 主角: leg, 同伴: team };

  const st = {
    // 传奇侧状态
    erikaUndying: false, erikaInvuln: 0, erika75: false, erika25: false,
    lilithDomain: 4, lilithBarrierUsed: false, lilithBarrier: 0,
    coriDomain: 10,
    ilyaAbsUsed: false,
    // 史诗4人组状态
    sophiaHealsLeft: 3, sophiaOugi: 0, sophiaOugiUsed: false,
    garethLiqLeft: 2, garethOugi: 0, garethOugiUsed: false,
    artur75: false, artur50: false, artur25: false, arturOugiUsed: false,
    nereaOugi: 0, nereaOugiUsed: false,
    defDebuffOnLegend: 0,
  };

  const getTeamRef = (n) => team[n];
  const aliveTeam = () => Object.keys(team).filter(n => team[n].基础状态.HP.当前 > 0);
  // 优先击杀奶妈索菲亚 -> 脆皮海妖/大汗 -> 肉盾加雷斯
  const targetPriority = () => ['伊莲娜·索菲亚', '涅瑞雅·穆尔纳', '阿图尔·戈尔卡', '加雷斯·兰斯洛特'].filter(n => team[n].基础状态.HP.当前 > 0);

  const initRes = engine.rewriteMessageWithResults(sd, `
    | 传奇: @init(主角, 加值=${leg.先攻修正})
    | 索菲亚: @init(伊莲娜·索菲亚, 加值=2)
    | 加雷斯: @init(加雷斯·兰斯洛特, 加值=2)
    | 大汗: @init(阿图尔·戈尔卡, 加值=5)
    | 女王: @init(涅瑞雅·穆尔纳, 加值=4)
  `, { rng });

  const order = [
    { name: leg.name, isLegend: true, init: parseInt((initRes.text.match(/传奇:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '伊莲娜·索菲亚', isLegend: false, init: parseInt((initRes.text.match(/索菲亚:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '加雷斯·兰斯洛特', isLegend: false, init: parseInt((initRes.text.match(/加雷斯:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '阿图尔·戈尔卡', isLegend: false, init: parseInt((initRes.text.match(/大汗:\s*(-?\d+)/) || [])[1] || '10', 10) },
    { name: '涅瑞雅·穆尔纳', isLegend: false, init: parseInt((initRes.text.match(/女王:\s*(-?\d+)/) || [])[1] || '10', 10) },
  ].sort((a, b) => b.init - a.init);

  function dmgLegend(raw, dtype) {
    if (leg.基础状态.HP.当前 <= 0) return 0;
    if (legendKey === 'erika' && st.erikaInvuln > 0) return 0;
    if (legendKey === 'lilith' && st.lilithBarrier > 0) return 0;

    let d = raw;
    if (legendKey === 'erika' && dtype !== 'physical') d = Math.round(d * 0.7);
    if (legendKey === 'corivitan' && dtype === 'physical') d = Math.round(d * 0.5);
    if (legendKey === 'lilith' && dtype === 'holy') d = Math.round(d * 0.5); // 魔女命格：对圣光抗性50%
    else if (legendKey === 'lilith' && dtype === 'magic') d = Math.round(d * 0.3);
    if (legendKey === 'ilya' && dtype !== 'physical' && dtype !== 'true') d = Math.round(d * 0.25);

    const cap = Math.floor(leg.基础状态.HP.最大 * 0.25);
    if (legendKey === 'ilya' && !st.ilyaAbsUsed && d > cap && d >= leg.基础状态.HP.当前) {
      st.ilyaAbsUsed = true;
      d = cap;
    }

    leg.基础状态.HP.当前 = Math.max(0, leg.基础状态.HP.当前 - d);

    if (legendKey === 'erika' && leg.基础状态.HP.当前 === 0 && !st.erikaUndying) {
      st.erikaUndying = true;
      leg.基础状态.HP.当前 = Math.floor(leg.基础状态.HP.最大 * 0.5);
      st.erikaInvuln = 1;
    }
    if (legendKey === 'lilith' && leg.基础状态.HP.当前 > 0 && leg.基础状态.HP.当前 < 120 && !st.lilithBarrierUsed) {
      st.lilithBarrierUsed = true;
      st.lilithBarrier = 3;
    }
    return d;
  }

  function hitTeamMember(targetName, dice, attrKey, hitBonus, critMin = 20, dtype = 'physical') {
    const ref = getTeamRef(targetName);
    if (!ref || ref.基础状态.HP.当前 <= 0) return;
    let def = ref.防御值;
    if (targetName === '涅瑞雅·穆尔纳' && st.nereaOugi > 0) def += 6;
    if (targetName === '加雷斯·兰斯洛特' && ref.基础状态.HP.当前 < ref.基础状态.HP.最大 * 0.5) def += 2;

    const rRes = engine.rewriteMessageWithResults(sd, `@roll(主角, ${attrKey}, DC=${def}, 加值=${hitBonus})`, { rng });
    const d20 = parseInt((rRes.text.match(/d20\((\d+)\)/) || [])[1] || '10', 10);
    if (!['成功', '大成功'].includes(parseRoll(rRes.text))) return;

    let resist = 1;
    if (targetName === '加雷斯·兰斯洛特' && dtype === 'dark') resist = 0.75;
    const isCrit = d20 >= critMin;
    const dRes = engine.rewriteMessageWithResults(sd, `@dmg(主角, ${targetName}, ${dice}, 暴击=${isCrit}, 抗性=${resist})`, { rng });
    // rewriteMessageWithResults 已经自动把 ref.基础状态.HP.当前 扣减了！
    return parseDmg(dRes.text);
  }

  let round = 0;
  while (round < 30 && leg.基础状态.HP.当前 > 0 && aliveTeam().length > 0) {
    round++;
    if (st.erikaInvuln > 0) st.erikaInvuln--;
    if (st.lilithBarrier > 0) st.lilithBarrier--;
    if (st.defDebuffOnLegend > 0) st.defDebuffOnLegend--;

    // 领域 DOT 与回血
    if (legendKey === 'lilith' && st.lilithDomain > 0) {
      st.lilithDomain--;
      for (const tn of aliveTeam()) {
        const d = engine.rewriteMessageWithResults(sd, `@dmg(主角, ${tn}, 2d12)`, { rng });
        void d;
      }
    }
    if (legendKey === 'corivitan') {
      for (const tn of aliveTeam()) {
        const d = engine.rewriteMessageWithResults(sd, `@dmg(主角, ${tn}, 4d6)`, { rng });
        void d;
      }
    }

    // 索菲亚黎明圣域每轮全队回4d8 (若没被莉莉丝禁疗)
    if (st.sophiaOugi > 0) {
      st.sophiaOugi--;
      if (!(legendKey === 'lilith' && st.lilithDomain > 0)) {
        for (const tn of aliveTeam()) {
          engine.rewriteMessageWithResults(sd, `@heal(伊莲娜·索菲亚, ${tn}, 4d8)`, { rng });
        }
      }
    }
    if (st.garethOugi > 0) {
      st.garethOugi--;
      const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(加雷斯·兰斯洛特, 主角, ${legendKey === 'lilith' ? '4d8+2d10' : '4d8'})`, { rng }).text);
      dmgLegend(d, legendKey === 'lilith' ? 'true' : 'holy');
    }
    if (st.nereaOugi > 0) {
      st.nereaOugi--;
      const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(涅瑞雅·穆尔纳, 主角, 5d8)`, { rng }).text);
      dmgLegend(d, 'magic');
    }

    for (const unit of order) {
      if (leg.基础状态.HP.当前 <= 0 || aliveTeam().length === 0) break;

      if (unit.isLegend) {
        const targets = targetPriority();
        if (!targets.length) break;
        const t = targets[0];

        if (legendKey === 'erika') {
          let atks = 2; // 加强方案2：斩舰巨剑常态横扫/连斩 2 目标
          const hpPct = leg.基础状态.HP.当前 / leg.基础状态.HP.最大;
          if (!st.erika75 && hpPct <= 0.75) { st.erika75 = true; atks += 1; }
          if (!st.erika25 && hpPct <= 0.25) { st.erika25 = true; leg.基础状态.HP.当前 = Math.max(1, Math.floor(leg.基础状态.HP.当前 * 0.5)); atks += 2; }
          const extra = hpPct <= 0.5 ? '+3d8' : '';
          for (let a = 0; a < atks; a++) {
            const curTargets = targetPriority();
            if (!curTargets.length) break;
            const curT = curTargets[a % Math.min(2, curTargets.length)] || curTargets[0];
            hitTeamMember(curT, `3d10+12${extra}`, '力量', 5, 18, 'physical');
          }
        } else if (legendKey === 'lilith') {
          hitTeamMember(t, '10d10+6d8', '智力', 4, st.lilithBarrier > 0 ? 18 : 20, 'dark');
        } else if (legendKey === 'corivitan') {
          if (leg.基础状态.MP.当前 >= 20) {
            leg.基础状态.MP.当前 -= 20;
            // 绝对零度龙息锥形范围：打中前2个目标
            for (const ct of targets.slice(0, 2)) {
              engine.rewriteMessageWithResults(sd, `@dmg(主角, ${ct}, 12d10)`, { rng });
            }
          } else {
            hitTeamMember(t, '4d10+10+3d8', '力量', 3, 20, 'physical');
          }
        } else if (legendKey === 'ilya') {
          for (let c = 0; c < 3; c++) {
            const curT = targetPriority()[0];
            if (!curT) break;
            hitTeamMember(curT, '12d10', '智力', 5, 20, 'magic');
          }
        }
      } else {
        const ref = getTeamRef(unit.name);
        if (!ref || ref.基础状态.HP.当前 <= 0) continue;
        const legDef = Math.max(10, leg.防御值 - (st.defDebuffOnLegend > 0 ? 3 : 0));

        if (unit.name === '伊莲娜·索菲亚') {
          // 优先保濒危队友（大治愈），否则开黎明圣域或放审判之光
          const injured = aliveTeam().filter(n => team[n].基础状态.HP.当前 < team[n].基础状态.HP.最大 * 0.55)
            .sort((a, b) => (team[a].基础状态.HP.当前 / team[a].基础状态.HP.最大) - (team[b].基础状态.HP.当前 / team[b].基础状态.HP.最大));
          if (injured.length > 0 && st.sophiaHealsLeft > 0 && !(legendKey === 'lilith' && st.lilithDomain > 0)) {
            st.sophiaHealsLeft--;
            engine.rewriteMessageWithResults(sd, `@heal(伊莲娜·索菲亚, ${injured[0]}, 4d8+8)`, { rng });
          } else if (!st.sophiaOugiUsed && ref.基础状态.MP.当前 >= 90) {
            st.sophiaOugiUsed = true;
            ref.基础状态.MP.当前 -= 90;
            st.sophiaOugi = 5;
          } else {
            const r = engine.rewriteMessageWithResults(sd, `@roll(伊莲娜·索菲亚, 感知, DC=${legDef}, 加值=0)`, { rng });
            if (['成功', '大成功'].includes(parseRoll(r.text))) {
              const dice = legendKey === 'lilith' ? '12d8' : '6d8';
              const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(伊莲娜·索菲亚, 主角, ${dice})`, { rng }).text);
              dmgLegend(d, 'holy');
            }
          }
        } else if (unit.name === '加雷斯·兰斯洛特') {
          if (!st.garethOugiUsed && ref.基础状态.SP.当前 >= 30 && ref.基础状态.MP.当前 >= 20) {
            st.garethOugiUsed = true;
            ref.基础状态.SP.当前 -= 30; ref.基础状态.MP.当前 -= 20;
            st.garethOugi = 3;
          } else if (st.garethLiqLeft > 0 && ref.基础状态.MP.当前 >= 6) {
            st.garethLiqLeft--;
            ref.基础状态.MP.当前 -= 6;
            const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(加雷斯·兰斯洛特, 主角, ${legendKey === 'lilith' ? '7d10+2d6' : '5d10'})`, { rng }).text);
            dmgLegend(d, 'true');
          } else {
            // 圣光连斩2刀（有制裁宣告优势取高骰）
            for (let k = 0; k < 2 && leg.基础状态.HP.当前 > 0; k++) {
              const r1 = engine.rewriteMessageWithResults(sd, `@roll(加雷斯·兰斯洛特, 力量, DC=${legDef}, 加值=3)`, { rng });
              const r2 = engine.rewriteMessageWithResults(sd, `@roll(加雷斯·兰斯洛特, 力量, DC=${legDef}, 加值=3)`, { rng });
              if (['成功', '大成功'].includes(parseRoll(r1.text)) || ['成功', '大成功'].includes(parseRoll(r2.text))) {
                const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(加雷斯·兰斯洛特, 主角, 2d8+6+2d6)`, { rng }).text);
                dmgLegend(d, 'physical');
              }
            }
          }
        } else if (unit.name === '阿图尔·戈尔卡') {
          let atks = 1;
          const hpP = ref.基础状态.HP.当前 / ref.基础状态.HP.最大;
          if (!st.artur75 && hpP <= 0.75) { st.artur75 = true; atks++; }
          if (!st.artur50 && hpP <= 0.50) { st.artur50 = true; atks++; }
          if (!st.artur25 && hpP <= 0.25) { st.artur25 = true; atks++; }
          if (!st.arturOugiUsed && ref.基础状态.SP.当前 >= 60) {
            st.arturOugiUsed = true;
            ref.基础状态.SP.当前 -= 60;
            atks += 2;
          }
          for (let a = 0; a < atks && leg.基础状态.HP.当前 > 0; a++) {
            const r = engine.rewriteMessageWithResults(sd, `@roll(阿图尔·戈尔卡, 力量, DC=${legDef}, 加值=-2)`, { rng });
            if (['成功', '大成功'].includes(parseRoll(r.text))) {
              st.defDebuffOnLegend = 2;
              const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(阿图尔·戈尔卡, 主角, 4d12+7)`, { rng }).text);
              dmgLegend(d, 'physical');
            }
          }
        } else if (unit.name === '涅瑞雅·穆尔纳') {
          if (!st.nereaOugiUsed && ref.基础状态.MP.当前 >= 100) {
            st.nereaOugiUsed = true;
            ref.基础状态.MP.当前 -= 100;
            st.nereaOugi = 4;
          } else {
            const r = engine.rewriteMessageWithResults(sd, `@roll(涅瑞雅·穆尔纳, 智力, DC=${legDef}, 加值=1)`, { rng });
            if (['成功', '大成功'].includes(parseRoll(r.text))) {
              const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(涅瑞雅·穆尔纳, 主角, 8d8+10)`, { rng }).text);
              dmgLegend(d, 'magic');
            }
          }
        }
      }
    }
  }

  return { legendWin: leg.基础状态.HP.当前 > 0 && aliveTeam().length === 0, rounds: round, legHpLeft: leg.基础状态.HP.当前, teamAlive: aliveTeam().length };
}

function runPvpSuite(legendKey, n) {
  let wins = 0, totalRounds = 0, hpLeftOnWin = 0, teamAliveOnLoss = 0;
  const t0 = Date.now();
  for (let i = 1; i <= n; i++) {
    const r = simulate1v4(30000 + i * 41, legendKey);
    if (r.legendWin) { wins++; hpLeftOnWin += r.legHpLeft; } else teamAliveOnLoss += r.teamAlive;
    totalRounds += r.rounds;
  }
  const L = LEGENDS[legendKey];
  console.log(`\n=== [${L.name} (传说) 1v4 vs 索菲亚+加雷斯+大汗+海妖女王] (${n}局 | ${Date.now() - t0}ms) ===`);
  console.log(`${L.name} 单挑胜率: ${wins}/${n} (${((wins / n) * 100).toFixed(1)}%)`);
  console.log(`平均战斗回合: ${(totalRounds / n).toFixed(2)} 轮 | 胜场平均剩HP: ${wins ? (hpLeftOnWin / wins).toFixed(0) : 0}/${L.基础状态.HP.最大} | 败场史诗方存活: ${(n - wins) ? (teamAliveOnLoss / (n - wins)).toFixed(2) : 0}/4 人`);
}

const N = parseInt(process.argv[2] || '500', 10);
runPvpSuite('erika', N);
runPvpSuite('lilith', N);
runPvpSuite('corivitan', N);
runPvpSuite('ilya', N);
