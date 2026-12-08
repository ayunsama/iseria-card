/**
 * 伊瑟利亚大陆 3.9 · 四传奇觉醒版 1v1 内部循环赛（Round-Robin，6组 × 500局）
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
function parseRoll(t) { const m = t.match(/→\s*【(大成功|大失败|成功|失败)】/); return m ? m[1] : '失败'; }

function simulate1v1(seed, kA, kB) {
  const rng = makeRng(seed);
  const A = JSON.parse(JSON.stringify(LEGENDS[kA]));
  const B = JSON.parse(JSON.stringify(LEGENDS[kB]));
  const sd = { 主角: A, 同伴: { [B.name]: B } };

  const st = {
    [kA]: { undying: false, invuln: 0, t75: false, t25: false, domain: kA === 'lilith' ? 4 : 0, barrierUsed: false, barrier: 0, absUsed: false, magicSeen: {} },
    [kB]: { undying: false, invuln: 0, t75: false, t25: false, domain: kB === 'lilith' ? 4 : 0, barrierUsed: false, barrier: 0, absUsed: false, magicSeen: {} },
  };

  const iRes = engine.rewriteMessageWithResults(sd, `| A: @init(主角, 加值=${A.先攻修正}) | B: @init(${B.name}, 加值=${B.先攻修正})`, { rng });
  const iA = parseInt((iRes.text.match(/A:\s*(-?\d+)/) || [])[1] || '10', 10);
  const iB = parseInt((iRes.text.match(/B:\s*(-?\d+)/) || [])[1] || '10', 10);
  const pair = iA >= iB ? [ { ref: A, k: kA, alias: '主角', opp: B, ok: kB, oAlias: B.name }, { ref: B, k: kB, alias: B.name, opp: A, ok: kA, oAlias: '主角' } ]
                        : [ { ref: B, k: kB, alias: B.name, opp: A, ok: kA, oAlias: '主角' }, { ref: A, k: kA, alias: '主角', opp: B, ok: kB, oAlias: B.name } ];

  function applyDmg(targetRef, tKey, raw, dtype) {
    const s = st[tKey];
    if (targetRef.基础状态.HP.当前 <= 0) return 0;
    if (tKey === 'erika' && s.invuln > 0) return 0;
    if (tKey === 'lilith' && s.barrier > 0) return 0;

    let d = raw;
    if (tKey === 'erika' && dtype !== 'physical') d = Math.round(d * 0.7);
    if (tKey === 'corivitan' && dtype === 'physical') d = Math.round(d * 0.5);
    if (tKey === 'lilith' && dtype === 'magic') d = Math.round(d * 0.3);
    if (tKey === 'ilya' && dtype === 'magic') {
      const rate = s.magicSeen[dtype] ? 0.15 : 0.25;
      s.magicSeen[dtype] = true;
      d = Math.round(d * rate);
    }

    const cap = Math.floor(targetRef.基础状态.HP.最大 * 0.25);
    if (tKey === 'ilya' && !s.absUsed && d > cap && d >= targetRef.基础状态.HP.当前) {
      s.absUsed = true;
      d = cap;
    }

    targetRef.基础状态.HP.当前 = Math.max(0, targetRef.基础状态.HP.当前 - d);

    if (tKey === 'erika' && targetRef.基础状态.HP.当前 === 0 && !s.undying) {
      s.undying = true;
      targetRef.基础状态.HP.当前 = Math.floor(targetRef.基础状态.HP.最大 * 0.5);
      s.invuln = 1;
    }
    if (tKey === 'lilith' && targetRef.基础状态.HP.当前 > 0 && targetRef.基础状态.HP.当前 < 120 && !s.barrierUsed) {
      s.barrierUsed = true;
      s.barrier = 3;
    }
    return d;
  }

  function attack(atk, oppRef, ok, oppAlias, dice, attrKey, hitAdd, critMin, dtype) {
    const r = engine.rewriteMessageWithResults(sd, `@roll(${atk.alias}, ${attrKey}, DC=${oppRef.防御值}, 加值=${hitAdd})`, { rng });
    const d20 = parseInt((r.text.match(/d20\((\d+)\)/) || [])[1] || '10', 10);
    if (!['成功', '大成功'].includes(parseRoll(r.text))) return;
    const isCrit = d20 >= critMin;
    const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${atk.alias}, ${oppAlias}, ${dice}, 暴击=${isCrit})`, { rng }).text);
    applyDmg(oppRef, ok, d, dtype);
  }

  let round = 0;
  while (round < 30 && A.基础状态.HP.当前 > 0 && B.基础状态.HP.当前 > 0) {
    round++;
    st[kA].invuln = Math.max(0, st[kA].invuln - 1);
    st[kB].invuln = Math.max(0, st[kB].invuln - 1);
    st[kA].barrier = Math.max(0, st[kA].barrier - 1);
    st[kB].barrier = Math.max(0, st[kB].barrier - 1);

    // 领域 DOT（莉莉丝 2d12 / 科里维坦 4d6）
    for (const p of pair) {
      if (p.k === 'lilith' && st[p.k].domain > 0) {
        st[p.k].domain--;
        applyDmg(p.opp, p.ok, parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${p.alias}, 2d12)`, { rng }).text), 'magic');
      }
      if (p.k === 'corivitan') {
        applyDmg(p.opp, p.ok, parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${p.alias}, 4d6)`, { rng }).text), 'magic');
      }
    }

    for (const p of pair) {
      if (A.基础状态.HP.当前 <= 0 || B.基础状态.HP.当前 <= 0) break;
      if (p.ref.基础状态.HP.当前 <= 0) continue;

      if (p.k === 'erika') {
        let atks = 2; // 加强方案2：常态双连斩
        const pct = p.ref.基础状态.HP.当前 / p.ref.基础状态.HP.最大;
        if (!st.erika.t75 && pct <= 0.75) { st.erika.t75 = true; atks += 1; }
        if (!st.erika.t25 && pct <= 0.25) { st.erika.t25 = true; p.ref.基础状态.HP.当前 = Math.max(1, Math.floor(p.ref.基础状态.HP.当前 * 0.5)); atks += 2; }
        const extra = pct <= 0.5 ? '+3d8' : '';
        for (let a = 0; a < atks && p.opp.基础状态.HP.当前 > 0; a++) {
          attack(p, p.opp, p.ok, p.oAlias, `3d10+12${extra}`, '力量', 5, 18, 'physical');
        }
      } else if (p.k === 'lilith') {
        attack(p, p.opp, p.ok, p.oAlias, '10d10+6d8', '智力', 4, st.lilith.barrier > 0 ? 18 : 20, 'magic');
      } else if (p.k === 'corivitan') {
        if (p.ref.基础状态.MP.当前 >= 20) {
          p.ref.基础状态.MP.当前 -= 20;
          const d = parseDmg(engine.rewriteMessageWithResults(sd, `@dmg(${p.alias}, ${p.oAlias}, 12d10)`, { rng }).text);
          applyDmg(p.opp, p.ok, d, 'magic');
        } else {
          attack(p, p.opp, p.ok, p.oAlias, '4d10+10+3d8', '力量', 3, 20, 'physical');
        }
      } else if (p.k === 'ilya') {
        for (let c = 0; c < 3 && p.opp.基础状态.HP.当前 > 0; c++) {
          attack(p, p.opp, p.ok, p.oAlias, '12d10', '智力', 5, 20, 'magic');
        }
      }
    }
  }
  return { winner: A.基础状态.HP.当前 > 0 ? kA : kB, rounds: round };
}

const keys = ['erika', 'lilith', 'corivitan', 'ilya'];
const N = 500;
const score = { erika: 0, lilith: 0, corivitan: 0, ilya: 0 };

console.log('=== [四传奇觉醒版 1v1 内部循环赛] (每组 500 局) ===');
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    const a = keys[i], b = keys[j];
    let wA = 0, wB = 0, totR = 0;
    for (let m = 1; m <= N; m++) {
      const r = simulate1v1(40000 + i * 1000 + j * 100 + m * 17, a, b);
      if (r.winner === a) { wA++; score[a]++; } else { wB++; score[b]++; }
      totR += r.rounds;
    }
    console.log(`${LEGENDS[a].name} vs ${LEGENDS[b].name} -> ${wA}:${wB} (${((wA/N)*100).toFixed(1)}% vs ${((wB/N)*100).toFixed(1)}%) | 平均${(totR/N).toFixed(2)}轮`);
  }
}
console.log('\n=== [1v1 总胜场排行 (满分 1500 局)] ===');
for (const k of keys.sort((x, y) => score[y] - score[x])) {
  console.log(`${LEGENDS[k].name}: ${score[k]} / 1500 (${((score[k]/1500)*100).toFixed(1)}%)`);
}
