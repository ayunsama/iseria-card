/**
 * 伊瑟利亚大陆 3.9 · 勇者·艾莉卡（传说觉醒版）1v1 单挑各史诗级强者实测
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

const EPICS = {
  gareth: {
    name: '加雷斯·兰斯洛特(史诗16)',
    等阶: '史诗', 防御值: 24, 先攻修正: 2,
    基础属性: { 力量: 22, 敏捷: 12, 体质: 20, 智力: 14, 感知: 24, 魅力: 18 },
    基础状态: { HP: { 当前: 220, 最大: 220 }, MP: { 当前: 60, 最大: 60 }, SP: { 当前: 70, 最大: 70 } },
    hitAttr: '力量', hitBonus: 3, dice: '2d8+6+2d6', multi: 2, liqLeft: 2, ougiLeft: 1, dtype: 'physical',
  },
  artur: {
    name: '大汗·阿图尔(史诗16)',
    等阶: '史诗', 防御值: 18, 先攻修正: 5,
    基础属性: { 力量: 24, 敏捷: 18, 体质: 22, 智力: 14, 感知: 16, 魅力: 16 },
    基础状态: { HP: { 当前: 188, 最大: 188 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 86, 最大: 86 } },
    hitAttr: '力量', hitBonus: -2, dice: '4d12+7', ougiLeft: 1, dtype: 'physical',
  },
  nerea: {
    name: '海妖女王·涅瑞雅(史诗16)',
    等阶: '史诗', 防御值: 18, 先攻修正: 4,
    基础属性: { 力量: 12, 敏捷: 16, 体质: 16, 智力: 24, 感知: 22, 魅力: 20 },
    基础状态: { HP: { 当前: 189, 最大: 189 }, MP: { 当前: 196, 最大: 196 }, SP: { 当前: 0, 最大: 0 } },
    hitAttr: '智力', hitBonus: 1, dice: '8d8+10', ougiLeft: 1, dtype: 'magic',
  },
  sophia: {
    name: '伊莲娜·索菲亚(史诗15)',
    等阶: '史诗', 防御值: 15, 先攻修正: 2,
    基础属性: { 力量: 8, 敏捷: 12, 体质: 12, 智力: 14, 感知: 26, 魅力: 23 },
    基础状态: { HP: { 当前: 116, 最大: 116 }, MP: { 当前: 122, 最大: 122 }, SP: { 当前: 0, 最大: 0 } },
    hitAttr: '感知', hitBonus: 0, dice: '6d8', healsLeft: 3, dtype: 'magic',
  },
  balkan: {
    name: '铁额巴尔坎(史诗13)',
    等阶: '史诗', 防御值: 20, 先攻修正: 1,
    基础属性: { 力量: 26, 敏捷: 12, 体质: 24, 智力: 10, 感知: 14, 魅力: 15 },
    基础状态: { HP: { 当前: 210, 最大: 210 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 80, 最大: 80 } },
    hitAttr: '力量', hitBonus: -2, dice: '4d10+8', ougiLeft: 1, dtype: 'physical',
  },
};

function parseDmg(t) { const m = t.match(/【(\d+)\s*点伤害】/); return m ? parseInt(m[1], 10) : 0; }
function parseRoll(t) { const m = t.match(/→\s*【(大成功|大失败|成功|失败)】/); return m ? m[1] : '失败'; }

function simErikaVs(seed, epicKey, buffErika = false) {
  const rng = makeRng(seed);
  const erika = {
    等阶: '传说', 防御值: buffErika ? 23 : 21, 先攻修正: 4,
    基础属性: { 力量: 24, 敏捷: 18, 体质: 20, 智力: 12, 感知: 14, 魅力: 16 },
    基础状态: { HP: { 当前: 313, 最大: 313 }, MP: { 当前: 0, 最大: 0 }, SP: { 当前: 120, 最大: 120 } },
  };
  const opp = JSON.parse(JSON.stringify(EPICS[epicKey]));
  const sd = { 主角: erika, 同伴: { [opp.name]: opp } };

  const st = {
    undying: false, invuln: 0, t75: false, t25: false,
    garethLiq: opp.liqLeft || 0, garethOugi: 0, garethOugiLeft: opp.ougiLeft || 0,
    nereaOugi: 0, nereaOugiLeft: opp.ougiLeft || 0,
    artur75: false, artur50: false, artur25: false, arturOugi: opp.ougiLeft || 0,
    heals: opp.healsLeft || 0, defDebuff: 0,
  };

  const iRes = engine.rewriteMessageWithResults(sd, `| A: @init(主角, 加值=4) | B: @init(${opp.name}, 加值=${opp.先攻修正})`, { rng });
  const iA = parseInt((iRes.text.match(/A:\s*(-?\d+)/) || [])[1] || '10', 10);
  const iB = parseInt((iRes.text.match(/B:\s*(-?\d+)/) || [])[1] || '10', 10);
  const erikaFirst = iA >= iB;

  function dmgErika(raw, dtype) {
    if (st.invuln > 0) return;
    let d = dtype !== 'physical' ? Math.round(raw * 0.7) : raw;
    erika.基础状态.HP.当前 = Math.max(0, erika.基础状态.HP.当前 - d);
    if (erika.基础状态.HP.当前 === 0 && !st.undying) {
      st.undying = true;
      erika.基础状态.HP.当前 = Math.floor(erika.基础状态.HP.最大 * 0.5);
      st.invuln = 1;
    }
  }

  function stepErika() {
    let atks = buffErika ? 2 : 1; // 加强方案：常态军武双连斩（2动）
    const pct = erika.基础状态.HP.当前 / erika.基础状态.HP.最大;
    if (!st.t75 && pct <= 0.75) { st.t75 = true; atks++; }
    if (!st.t25 && pct <= 0.25) { st.t25 = true; erika.基础状态.HP.当前 = Math.max(1, Math.floor(erika.基础状态.HP.当前 * 0.5)); atks += 2; }
    const extra = pct <= 0.5 ? '+3d8' : '';
    const baseDice = buffErika ? '4d10+12' : '3d10+12';

    let oppDef = opp.防御值;
    if (epicKey === 'nerea' && st.nereaOugi > 0) oppDef += 6;
    if (epicKey === 'gareth' && opp.基础状态.HP.当前 < opp.基础状态.HP.最大 * 0.5) oppDef += 2;

    for (let a = 0; a < atks && opp.基础状态.HP.当前 > 0; a++) {
      const r = engine.rewriteMessageWithResults(sd, `@roll(主角, 力量, DC=${oppDef}, 加值=5)`, { rng });
      const d20 = parseInt((r.text.match(/d20\((\d+)\)/) || [])[1] || '10', 10);
      if (['成功', '大成功'].includes(parseRoll(r.text))) {
        const isCrit = d20 >= 18;
        engine.rewriteMessageWithResults(sd, `@dmg(主角, ${opp.name}, ${baseDice}${extra}, 暴击=${isCrit})`, { rng });
      }
    }
  }

  function stepOpp() {
    if (opp.基础状态.HP.当前 <= 0) return;
    const eDef = Math.max(10, erika.防御值 - (st.defDebuff > 0 ? 3 : 0));

    if (epicKey === 'gareth') {
      if (st.garethOugiLeft > 0) { st.garethOugiLeft--; st.garethOugi = 3; }
      else if (st.garethLiq > 0) {
        st.garethLiq--;
        dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 5d10)`, { rng }).text), 'true');
      } else {
        for (let k = 0; k < 2 && erika.基础状态.HP.当前 > 0; k++) {
          const r1 = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 力量, DC=${eDef}, 加值=3)`, { rng });
          const r2 = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 力量, DC=${eDef}, 加值=3)`, { rng });
          if (['成功', '大成功'].includes(parseRoll(r1.text)) || ['成功', '大成功'].includes(parseRoll(r2.text))) {
            dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 2d8+6+2d6)`, { rng }).text), 'physical');
          }
        }
      }
    } else if (epicKey === 'artur') {
      let atks = 1;
      const p = opp.基础状态.HP.当前 / opp.基础状态.HP.最大;
      if (!st.artur75 && p <= 0.75) { st.artur75 = true; atks++; }
      if (!st.artur50 && p <= 0.50) { st.artur50 = true; atks++; }
      if (!st.artur25 && p <= 0.25) { st.artur25 = true; atks++; }
      if (st.arturOugi > 0) { st.arturOugi--; atks += 2; }
      for (let a = 0; a < atks && erika.基础状态.HP.当前 > 0; a++) {
        const r = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 力量, DC=${eDef}, 加值=-2)`, { rng });
        if (['成功', '大成功'].includes(parseRoll(r.text))) {
          st.defDebuff = 2;
          dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 4d12+7)`, { rng }).text), 'physical');
        }
      }
    } else if (epicKey === 'nerea') {
      if (st.nereaOugiLeft > 0) { st.nereaOugiLeft--; st.nereaOugi = 4; }
      else {
        const r = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 智力, DC=${eDef}, 加值=1)`, { rng });
        if (['成功', '大成功'].includes(parseRoll(r.text))) {
          dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 8d8+10)`, { rng }).text), 'magic');
        }
      }
    } else if (epicKey === 'sophia') {
      if (opp.基础状态.HP.当前 < opp.基础状态.HP.最大 * 0.55 && st.heals > 0) {
        st.heals--;
        engine.rewriteMessageWithResults(sd, `@heal(${opp.name}, ${opp.name}, 4d8+8)`, { rng });
      } else {
        const r = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 感知, DC=${eDef}, 加值=0)`, { rng });
        if (['成功', '大成功'].includes(parseRoll(r.text))) {
          dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 6d8)`, { rng }).text), 'magic');
        }
      }
    } else if (epicKey === 'balkan') {
      const r = engine.rewriteMessageWithResults(sd, `@roll(${opp.name}, 力量, DC=${eDef}, 加值=-2)`, { rng });
      if (['成功', '大成功'].includes(parseRoll(r.text))) {
        dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 4d10+8)`, { rng }).text), 'physical');
      }
    }
  }

  let round = 0;
  while (round < 25 && erika.基础状态.HP.当前 > 0 && opp.基础状态.HP.当前 > 0) {
    round++;
    if (st.invuln > 0) st.invuln--;
    if (st.defDebuff > 0) st.defDebuff--;
    if (st.garethOugi > 0) {
      st.garethOugi--;
      dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 4d8)`, { rng }).text), 'magic');
    }
    if (st.nereaOugi > 0) {
      st.nereaOugi--;
      dmgErika(parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${opp.name}, 主角, 5d8)`, { rng }).text), 'magic');
    }
    if (erikaFirst) { stepErika(); if (opp.基础状态.HP.当前 > 0) stepOpp(); }
    else { stepOpp(); if (erika.基础状态.HP.当前 > 0) stepErika(); }
  }
  return { win: erika.基础状态.HP.当前 > 0, rounds: round, hpLeft: erika.基础状态.HP.当前 };
}

const N = 500;
console.log('=== [现状：艾莉卡觉醒版(传说) 1v1 单挑各史诗强者] (每组 500 局) ===');
for (const k of Object.keys(EPICS)) {
  let w = 0, rSum = 0, hpSum = 0;
  for (let i = 1; i <= N; i++) {
    const res = simErikaVs(50000 + i * 29, k, false);
    if (res.win) { w++; hpSum += res.hpLeft; }
    rSum += res.rounds;
  }
  console.log(`艾莉卡 vs ${EPICS[k].name} -> 胜率 ${w}/${N} (${((w/N)*100).toFixed(1)}%) | 平均${(rSum/N).toFixed(2)}轮 | 胜场剩HP ${w ? (hpSum/w).toFixed(0) : 0}/313`);
}
