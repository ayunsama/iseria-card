// @ts-nocheck
/**
 * 伊瑟利亚 · Tool Calling 低频高价值增强插件（v1.0 · 双轨自动降级版）
 *
 * 设计原则：
 *   1. 双轨零侵入：通过酒馆助手 / SillyTavern 原生 `registerFunctionTool` + `isToolCallingSupported()` 注册；
 *      若当前模型或前端不支持原生 Tool Calling，自动静默降级，完全不干扰现有 `@roll`/`@dmg`/`@cost` 常规链路。
 *   2. 严格低频高价值：仅覆盖 3 类最容易出现“AI 幻觉算错 / 遗忘深层状态 / 地理路线编造”的场景，
 *      日常普通检定与常规战斗仍走预注入真随机与叙事减负自动化脚本，避免多余 API 往返。
 *   3. 三大工具：
 *      - iseria_verify_finance_or_critical_check：交易/锻造验资与关键生死/突破大判定
 *      - iseria_inspect_archive：深度背包/远期聊天历史/NPC与世界状态按需核验
 *      - iseria_query_route：基于交互地图拓扑的跨势力动态路线、关隘与行程天数查询
 */
(function () {
  'use strict';

  const TAG = '[伊瑟利亚ToolCalling]';
  const TOOL_NAMES = [
    'iseria_verify_finance_or_critical_check',
    'iseria_inspect_archive',
    'iseria_query_route',
  ];

  const RANK_BONUS = {
    '普通': 0,
    '超凡': 1,
    '精英': 2,
    '史诗': 3,
    '传说': 4,
    '神话': 5,
  };

  /** 获取宿主窗口与 SillyTavern 上下文 */
  function getHostWin() {
    try {
      return (window.parent && window.parent.window) || window;
    } catch (_e) {
      return window;
    }
  }

  function getSTContext() {
    const w = getHostWin();
    try {
      if (w.SillyTavern && typeof w.SillyTavern.getContext === 'function') {
        return w.SillyTavern.getContext();
      }
    } catch (_e) {}
    return null;
  }

  /** 检测当前模型/前端是否支持原生 Function Tool Calling */
  function checkToolCallingSupported() {
    const w = getHostWin();
    try {
      if (typeof isToolCallingSupported === 'function') return !!isToolCallingSupported();
      if (w && typeof w.isToolCallingSupported === 'function') return !!w.isToolCallingSupported();
      const ctx = getSTContext();
      if (ctx && ctx.ToolManager && typeof ctx.ToolManager.isToolCallingSupported === 'function') {
        return !!ctx.ToolManager.isToolCallingSupported();
      }
      if (ctx && typeof ctx.isToolCallingSupported === 'function') {
        return !!ctx.isToolCallingSupported();
      }
    } catch (_e) {}
    return false;
  }

  /** 解析当前可用的 registerFunctionTool / unregisterFunctionTool 接口 */
  function resolveToolApi() {
    const w = getHostWin();
    const ctx = getSTContext();
    const reg =
      (typeof registerFunctionTool === 'function' && registerFunctionTool) ||
      (w && typeof w.registerFunctionTool === 'function' && w.registerFunctionTool.bind(w)) ||
      (ctx && typeof ctx.registerFunctionTool === 'function' && ctx.registerFunctionTool.bind(ctx)) ||
      (ctx && ctx.ToolManager && typeof ctx.ToolManager.registerFunctionTool === 'function' && ctx.ToolManager.registerFunctionTool.bind(ctx.ToolManager)) ||
      null;
    const unreg =
      (typeof unregisterFunctionTool === 'function' && unregisterFunctionTool) ||
      (w && typeof w.unregisterFunctionTool === 'function' && w.unregisterFunctionTool.bind(w)) ||
      (ctx && typeof ctx.unregisterFunctionTool === 'function' && ctx.unregisterFunctionTool.bind(ctx)) ||
      (ctx && ctx.ToolManager && typeof ctx.ToolManager.unregisterFunctionTool === 'function' && ctx.ToolManager.unregisterFunctionTool.bind(ctx.ToolManager)) ||
      null;
    return { reg, unreg };
  }

  /** 安全读取当前聊天的 stat_data */
  function readStatData() {
    const w = getHostWin();
    try {
      const gv =
        (typeof getVariables === 'function' && getVariables) ||
        (w && typeof w.getVariables === 'function' && w.getVariables);
      if (gv) {
        const vars = gv({ type: 'chat' }) || gv() || {};
        if (vars && vars.stat_data) return vars.stat_data;
        if (vars && (vars['主角'] || vars['世界'])) return vars;
      }
    } catch (_e) {}
    try {
      const ctx = getSTContext();
      const vars = ctx && ctx.chatMetadata && ctx.chatMetadata.variables;
      if (vars && vars.stat_data) return vars.stat_data;
    } catch (_e) {}
    return {};
  }

  /** 使用密码学真随机生成 [1, sides] 整数 */
  function secureRoll(sides) {
    const n = Math.max(2, Number(sides) || 20);
    try {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return (buf[0] % n) + 1;
    } catch (_e) {
      return Math.floor(Math.random() * n) + 1;
    }
  }

  function attrMod(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.floor((n - 10) / 2) : 0;
  }

  function rankBonusOf(rankStr) {
    const s = String(rankStr || '普通');
    for (const k of Object.keys(RANK_BONUS)) {
      if (s.includes(k)) return { name: k, bonus: RANK_BONUS[k] };
    }
    return { name: '普通', bonus: 0 };
  }

  /** 扁平化物品栏条目，兼容对象字典与数组两种结构 */
  function collectInventoryEntries(bag) {
    const list = [];
    if (!bag || typeof bag !== 'object') return list;
    if (Array.isArray(bag)) {
      bag.forEach((it, idx) => {
        if (typeof it === 'string') list.push({ name: it, qty: 1, detail: '' });
        else if (it && typeof it === 'object') {
          list.push({
            name: String(it['名称'] || it.name || `物品#${idx + 1}`),
            qty: Number(it['数量'] ?? it.count ?? it.qty ?? 1) || 1,
            detail: String(it['描述'] || it['效果'] || it.desc || JSON.stringify(it)),
          });
        }
      });
      return list;
    }
    Object.entries(bag).forEach(([k, v]) => {
      if (v === null || v === undefined) return;
      if (typeof v === 'number') {
        list.push({ name: k, qty: v, detail: '' });
      } else if (typeof v === 'string') {
        const m = v.match(/(?:×|x|数量[:：]?\s*)(\d+)/i);
        list.push({ name: k, qty: m ? Number(m[1]) : 1, detail: v });
      } else if (typeof v === 'object') {
        const qty = Number(v['数量'] ?? v.count ?? v.qty ?? 1);
        list.push({
          name: String(v['名称'] || k),
          qty: Number.isFinite(qty) ? qty : 1,
          detail: String(v['描述'] || v['效果'] || v['品质'] || JSON.stringify(v)),
        });
      }
    });
    return list;
  }

  /** 解析需求材料字符串，如 "秘银锭x2" / "炎晶*3" / "魔核" */
  function parseItemReq(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(.+?)\s*[xX×*]\s*(\d+)$/);
    if (m) return { name: m[1].trim(), need: Math.max(1, Number(m[2])) };
    return { name: s, need: 1 };
  }

  // =========================================================================
  // 工具 ①：交易/锻造/消费验资 & 关键生死/突破大判定
  // =========================================================================
  async function handleFinanceOrCriticalCheck(args) {
    const sd = readStatData();
    const mode = String(args?.mode || 'verify_funds').trim();

    if (mode === 'verify_funds') {
      const assets = sd?.['主角']?.['资产与能力'] || {};
      const currentFunds = Number(assets['货币'] ?? 0) || 0;
      const cost = Math.max(0, Number(args?.copper_cost ?? 0) || 0);
      const bagEntries = collectInventoryEntries(assets['物品栏']);
      const reqList = Array.isArray(args?.required_items) ? args.required_items : [];

      const itemChecks = reqList.map((raw) => {
        const req = parseItemReq(raw);
        const matched = bagEntries.filter(
          (it) => it.name === req.name || it.name.includes(req.name) || req.name.includes(it.name)
        );
        const owned = matched.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
        return {
          item: req.name,
          required: req.need,
          owned,
          enough: owned >= req.need,
          matched_names: matched.map((m) => `${m.name}(×${m.qty})`),
        };
      });

      const fundsEnough = currentFunds >= cost;
      const allItemsEnough = itemChecks.every((c) => c.enough);
      return JSON.stringify({
        mode: 'verify_funds',
        can_afford: fundsEnough && allItemsEnough,
        currency: {
          current: currentFunds,
          cost,
          enough: fundsEnough,
          deficit: fundsEnough ? 0 : cost - currentFunds,
          remaining_after: fundsEnough ? currentFunds - cost : currentFunds,
        },
        items: itemChecks,
        note: '本工具为只读精确验资；确认交易/锻造落地后，请仍按 MVU 协议在 <UpdateVariable> 中扣减货币与材料。',
      });
    }

    // mode === 'critical_check'
    const actorName = String(args?.actor || '主角').trim();
    const attrName = String(args?.attribute || '感知').trim();
    const dc = Number(args?.dc ?? 15);
    const extraBonus = Number(args?.bonus ?? 0) || 0;
    const adv = String(args?.advantage || 'normal').trim();
    const reason = String(args?.reason || '关键生死/突破判定').trim();

    let baseAttrVal = 10;
    let rankStr = '普通';
    let resolvedActor = actorName;

    if (!actorName || actorName === '主角' || actorName === '玩家') {
      resolvedActor = '主角';
      const attrs = sd?.['主角']?.['基础属性'] || {};
      if (attrs[attrName] !== undefined) baseAttrVal = Number(attrs[attrName]) || 10;
      rankStr = sd?.['主角']?.['等阶'] || '普通';
    } else {
      const pool = Object.assign({}, sd?.['主要NPC'] || {}, sd?.['同伴'] || {});
      const hitKey = Object.keys(pool).find((k) => k === actorName || k.includes(actorName) || actorName.includes(k));
      if (hitKey && pool[hitKey]) {
        resolvedActor = hitKey;
        const unit = pool[hitKey];
        rankStr = unit['等阶'] || unit['位阶'] || '普通';
        const attrObj = unit['属性'] || unit['基础属性'] || {};
        if (typeof attrObj === 'object' && attrObj[attrName] !== undefined) {
          baseAttrVal = Number(attrObj[attrName]) || 10;
        } else if (typeof attrObj === 'string') {
          const m = attrObj.match(new RegExp(attrName + '\\s*[:：]?\\s*(\\d+)'));
          if (m) baseAttrVal = Number(m[1]) || 10;
        }
      }
    }

    const r1 = secureRoll(20);
    const r2 = adv === 'advantage' || adv === 'disadvantage' ? secureRoll(20) : null;
    const d20 =
      r2 === null ? r1 : adv === 'advantage' ? Math.max(r1, r2) : Math.min(r1, r2);
    const mod = attrMod(baseAttrVal);
    const rankInfo = rankBonusOf(rankStr);
    const total = d20 + mod + rankInfo.bonus + extraBonus;
    const margin = total - dc;

    let outcome = total >= dc ? '成功' : '失败';
    if (d20 === 20) outcome = '大成功（自然20）';
    else if (d20 === 1) outcome = '大失败（自然1）';

    return JSON.stringify({
      mode: 'critical_check',
      reason,
      actor: resolvedActor,
      attribute: { name: attrName, value: baseAttrVal, modifier: mod },
      rank: rankInfo,
      advantage: adv,
      rolls: r2 === null ? [r1] : [r1, r2],
      chosen_d20: d20,
      extra_bonus: extraBonus,
      total,
      dc,
      margin,
      outcome,
      formula: `d20(${d20}) + ${attrName}修正(${mod >= 0 ? '+' : ''}${mod}) + ${rankInfo.name}位阶(+${rankInfo.bonus})${extraBonus ? ` + 加值(${extraBonus >= 0 ? '+' : ''}${extraBonus})` : ''} = ${total} vs DC${dc} → 【${outcome}】`,
    });
  }

  // =========================================================================
  // 工具 ②：深度背包 / 远期历史 / NPC 与世界档案按需核验
  // =========================================================================
  async function handleInspectArchive(args) {
    const sd = readStatData();
    const category = String(args?.category || 'inventory').trim();
    const query = String(args?.query || '').trim();
    const qLower = query.toLowerCase();
    const limit = Math.min(10, Math.max(1, Number(args?.limit ?? 5) || 5));

    if (category === 'inventory') {
      const assets = sd?.['主角']?.['资产与能力'] || {};
      const bag = collectInventoryEntries(assets['物品栏']);
      const filteredBag = qLower
        ? bag.filter((x) => x.name.toLowerCase().includes(qLower) || x.detail.toLowerCase().includes(qLower))
        : bag;

      const pickDict = (obj) => {
        if (!obj || typeof obj !== 'object') return {};
        if (!qLower) return obj;
        const out = {};
        for (const [k, v] of Object.entries(obj)) {
          const s = (k + ' ' + JSON.stringify(v)).toLowerCase();
          if (s.includes(qLower)) out[k] = v;
        }
        return out;
      };

      return JSON.stringify({
        category: 'inventory',
        query: query || '(全部)',
        currency: assets['货币'] ?? 0,
        matched_items: filteredBag.slice(0, limit * 2),
        total_items_count: bag.length,
        skills: pickDict(assets['角色技能']),
        magic: pickDict(assets['魔法栏']),
        divine_arts: pickDict(assets['神术栏']),
        blessings: pickDict(assets['加护']),
        authorities: pickDict(assets['权能']),
        classes: pickDict(sd?.['主角']?.['基础状态']?.['职业信息']),
      });
    }

    if (category === 'npc') {
      const companions = sd?.['同伴'] || {};
      const npcs = sd?.['主要NPC'] || {};
      const results = [];
      const scan = (src, group) => {
        Object.entries(src).forEach(([name, data]) => {
          const raw = (name + ' ' + JSON.stringify(data || {})).toLowerCase();
          if (!qLower || raw.includes(qLower)) {
            results.push({ group, name, data });
          }
        });
      };
      scan(companions, '同伴');
      scan(npcs, '主要NPC');
      return JSON.stringify({
        category: 'npc',
        query: query || '(全部)',
        total_matched: results.length,
        records: results.slice(0, limit),
      });
    }

    if (category === 'world') {
      const world = sd?.['世界'] || {};
      const quests = sd?.['主角']?.['任务'] || sd?.['任务'] || {};
      return JSON.stringify({
        category: 'world',
        query: query || '(全部)',
        date: world['日期'] || '',
        time: world['时间'] || '',
        weather: world['天气'] || '',
        location: world['当前地点'] || world['当前位置'] || '',
        tension: sd?.['$flags']?.['紧张度'] || null,
        four_legends_bond: world['四传奇羁绊'] || {},
        world_news: world['世界见闻'] || {},
        quests,
      });
    }

    // category === 'history'：跨更早楼层按关键词检索原话片段
    const ctx = getSTContext();
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    if (!chat.length) {
      return JSON.stringify({
        category: 'history',
        query,
        hits: [],
        note: '当前未能读取聊天历史数组（可能处于无消息状态或前端上下文受限）。',
      });
    }

    const hits = [];
    const maxScan = Math.min(chat.length, 80);
    for (let i = chat.length - 1; i >= chat.length - maxScan && hits.length < limit; i--) {
      const msg = chat[i];
      if (!msg || !msg.mes) continue;
      // 剥离大块变量更新与 HTML 样式，仅检索叙事正文
      const clean = String(msg.mes)
        .replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/```html[\s\S]*?```/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) continue;
      if (qLower) {
        const idx = clean.toLowerCase().indexOf(qLower);
        if (idx === -1) continue;
        const start = Math.max(0, idx - 80);
        const end = Math.min(clean.length, idx + qLower.length + 140);
        hits.push({
          floor: i,
          speaker: msg.is_user ? '玩家' : (msg.name || 'GM'),
          excerpt: (start > 0 ? '…' : '') + clean.slice(start, end) + (end < clean.length ? '…' : ''),
        });
      } else {
        hits.push({
          floor: i,
          speaker: msg.is_user ? '玩家' : (msg.name || 'GM'),
          excerpt: clean.slice(0, 180) + (clean.length > 180 ? '…' : ''),
        });
      }
    }

    return JSON.stringify({
      category: 'history',
      query: query || '(最近楼层)',
      scanned_floors: maxScan,
      hits,
    });
  }

  // =========================================================================
  // 工具 ③：基于交互地图拓扑的动态路线与关隘查询
  // =========================================================================
  /** 离线保底区域与代表据点映射（与交互地图.js 完全一致） */
  const REGION_META = {
    empire: { name: '奥尔德南帝国', hub: '艾森格拉德', aliases: ['帝国', '奥尔德南'] },
    albion: { name: '阿尔比恩王国', hub: '坎特伯里', aliases: ['王国', '阿尔比恩', '教廷', '圣都'] },
    kallantia: { name: '卡兰蒂亚合众城邦', hub: '梅萨利亚', aliases: ['城邦', '卡兰蒂亚', '黄金海岸', '时钟塔'] },
    dornheim: { name: '多尔海姆', hub: '铁心城', aliases: ['矮人王国', '多尔海姆', '雪山'] },
    urgat: { name: '乌尔加特汗国', hub: '乌尔加特牙帐', aliases: ['兽人汗国', '乌尔加特', '草原'] },
    silvantir: { name: '希尔凡蒂尔', hub: '艾尔希安', aliases: ['精灵王廷', '希尔凡蒂尔', '密林'] },
    aether: { name: '艾瑟尔邦联', hub: '瑟拉艾洛', aliases: ['翼民', '艾瑟尔', '浮岛'] },
    nereitin: { name: '涅瑞廷', hub: '莫尔纳斯', aliases: ['海妖王国', '涅瑞廷', '深海'] },
    niflheim: { name: '尼弗海姆', hub: '霜牙城', aliases: ['龙裔王国', '尼弗海姆', '极北'] },
    morgana: { name: '莫尔加纳', hub: '铁锚营', aliases: ['魔潮废土', '莫尔加纳', '魔王大陆'] },
    ulkan: { name: '乌尔坎新大陆', hub: '新梅萨利亚', aliases: ['新大陆', '乌尔坎', '蜥蜴种帝国'] },
  };

  /** 离线保底关键据点索引（地图未打开时也能精准识别 11 势力核心地标） */
  const FALLBACK_POINTS = {
    empire: ['艾森格拉德', '瓦尔海姆', '钢核地脉', '黑松镇', '铃兰镇', '布伦纳', '格伦茨堡', '枯井村', '克洛恩港', '帝国铁血'],
    albion: ['坎特伯里', '圣辉陵窟', '艾文顿', '韦克斯福德', '白崖修道院群', '圣女的终祷', '铁关堡', '格洛斯特', '灰石镇', '切尔滕纳姆', '林登', '索尔兹伯里', '布莱顿', '哈沃德', '灰沼镇', '黑石堡'],
    kallantia: ['梅萨利亚', '该死的命运', '诺瓦港', '费里亚', '翡翠港', '阿尔卡纳', '奥里安', '月牙镇', '拉庞', '沉钟回廊', '科莫', '南海岬灯塔'],
    dornheim: ['铁心城', '大锻炉', '铁门镇', '铁门关', '碎石镇', '石心关', '霜脊关', '酿造谷', '秘银深脉'],
    urgat: ['乌尔加特牙帐', '血碑林', '独眼丘', '鹰巢镇', '风牙镇', '铁角城', '狼牙关'],
    silvantir: ['艾尔希安', '界碑之环', '祈祷林', '星辉书库', '渊蚀根冠', '银叶湖畔', '银叶古殿', '织梦台地', '歌溪聚落', '药师谷', '深根聚落', '星坠平原', '灰腐林', '翠笼谷', '晨露台地'],
    aether: ['瑟拉艾洛', '天空议事厅', '风核殿', '星风岛', '采晶岛', '晨哀台', '风港台地', '风骸迷窟'],
    nereitin: ['莫尔纳斯', '浅潮镇', '珊瑚市', '铁潮堡', '深渊议厅', '涅柔斯之眼'],
    niflheim: ['霜牙城', '龙息炉', '寒铁镇', '猎火镇', '极光村', '冰桥村', '祖灵冰原', '科里维坦孤峰', '渊冰深井'],
    morgana: ['魔王巢穴', '远古战争的终结', '铁锚营', '海风补给点', '城邦观测哨', '帝国第七站', '裂隙之门', '裂痕之战', '雾穴', '朽龙巢', '雾嚎地', '蚀甲墟'],
    ulkan: ['希索拉坎', '赤岩城·烈日王座', '库库尔坎', '克洛索坎', '伊特兹坎', '希索拉之巢', '泥心城', '恩达卡之牙', '奥姆巴拉之握', '血铸', '新梅萨利亚', '帝国堡', '蓝光谷', '潮汐村', '烈矛族营', '沉木城', '无光倒影井'],
  };

  /**
   * 跨势力主干通道与关隘拓扑（无向加权边，baseDays 为标准骑乘/常规商旅天数）
   */
  const INTER_REGION_EDGES = [
    { a: 'empire', b: 'albion', baseDays: 4, mode: '陆路/战线关隘', gate: '格伦茨堡 ⇄ 铁关堡', note: '帝国与王国军事对峙前线，战时盘查极严；帝国侧有魔动列车直达格伦茨堡。' },
    { a: 'empire', b: 'kallantia', baseDays: 3, mode: '陆路商道/沿海航线', gate: '克洛恩港 / 布伦纳 ⇄ 翡翠港 / 梅萨利亚', note: '旧大陆最繁忙的南北通商路线，安全度较高。' },
    { a: 'empire', b: 'dornheim', baseDays: 5, mode: '雪山关隘', gate: '黑松镇 ⇄ 铁门镇 ⇄ 铁门关', note: '翻越北部雪山，三道铁闸封山，入冬需防暴雪封道。' },
    { a: 'empire', b: 'urgat', baseDays: 5, mode: '边境山口', gate: '瓦尔海姆北线 ⇄ 狼牙关 ⇄ 铁角城', note: '兽人汗国前线关隘，外族商旅通常须在风牙镇登记。' },
    { a: 'empire', b: 'aether', baseDays: 4, mode: '高原商道 + 云海风梯', gate: '艾森格拉德北线 ⇄ 风港台地 ⇄ 瑟拉艾洛', note: '抵达风港台地后需搭乘翼民风舟或索道升空。' },
    { a: 'albion', b: 'kallantia', baseDays: 3, mode: '海峡渡轮/陆路', gate: '林登港 ⇄ 奥里安 / 梅萨利亚；或 索尔兹伯里 ⇄ 拉庞', note: '林登海峡每日有定期商船往返卡兰蒂亚。' },
    { a: 'albion', b: 'dornheim', baseDays: 5, mode: '东麓山道', gate: '哈沃德 / 黑石堡 ⇄ 石心关 ⇄ 碎石镇', note: '阿尔比恩北境盗匪出没，建议结伴护卫同行。' },
    { a: 'albion', b: 'silvantir', baseDays: 4, mode: '密林边界通商口', gate: '阿尔比恩东北境 ⇄ 晨露台地（静壁界结外口）', note: '希尔凡蒂尔以「静壁界结」封闭，外族未经王廷许可仅限停留晨露台地，不可擅闯灰腐林。' },
    { a: 'albion', b: 'nereitin', baseDays: 2, mode: '近海帆船', gate: '韦克斯福德 / 林登 ⇄ 莫尔纳斯（潮汐岛）', note: '半日船程可达潮汐岛；若深入珊瑚市/涅柔斯之眼须备水下呼吸术式或海妖向导。' },
    { a: 'kallantia', b: 'nereitin', baseDays: 2, mode: '近海航线', gate: '奥里安 / 南海岬灯塔 ⇄ 莫尔纳斯', note: '城邦商船与海妖潮汐岛常年通航。' },
    { a: 'kallantia', b: 'morgana', baseDays: 3, mode: '跨海冒险者渡船', gate: '奥里安 / 梅萨利亚 ⇄ 铁锚营（潮息带）', note: '莫尔加纳分潮息带/蚀骨域/黯渊/魔王巢穴四层魔潮环带，深入须持高阶冒险者评级与抗魔补给。' },
    { a: 'empire', b: 'morgana', baseDays: 4, mode: '帝国殖民补给船', gate: '克洛恩港 ⇄ 帝国第七站', note: '奥尔德南军用补给航线，民船需特许通行证。' },
    { a: 'kallantia', b: 'ulkan', baseDays: 22, mode: '远洋殖民航线', gate: '诺瓦港 ⇄ 新梅萨利亚', note: '横渡万里大洋的跨洋航线，受季风与海怪影响，单程约 3 周。' },
    { a: 'dornheim', b: 'niflheim', baseDays: 6, mode: '极北冰川关隘', gate: '霜脊关 ⇄ 寒铁镇 ⇄ 霜牙城', note: '极寒暴雪路线，须备御寒魔导器；严禁擅闯祖灵冰原（视同宣战）。' },
    { a: 'dornheim', b: 'aether', baseDays: 4, mode: '高原山道', gate: '多尔海姆南坡 ⇄ 风港台地', note: '高原峭壁路段，需攀援或翼民接驳。' },
    { a: 'urgat', b: 'aether', baseDays: 5, mode: '草原—高原通道', gate: '鹰巢镇 ⇄ 风港台地', note: '鹰族崖居与翼民外贸线交汇处。' },
    { a: 'silvantir', b: 'aether', baseDays: 4, mode: '高空航线/林缘通道', gate: '晨露台地 ⇄ 风港台地', note: '陆路须绕行界结外环；翼民高空越境仍受精灵结界警戒。' },
  ];

  function getMapRegionsData() {
    const w = getHostWin();
    if (w && w.__ISERIA_MAP_TOPOLOGY__ && w.__ISERIA_MAP_TOPOLOGY__.REGIONS) {
      return w.__ISERIA_MAP_TOPOLOGY__.REGIONS;
    }
    return null;
  }

  /** 将任意地点文本解析为 { regionId, regionName, pointName, pointInfo } */
  function resolvePlace(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;
    const liveRegions = getMapRegionsData();

    // 1. 优先匹配精确/包含据点名（按长度降序）
    const pts = [];
    if (liveRegions) {
      Object.entries(liveRegions).forEach(([rid, r]) => {
        (r.pts || []).forEach((p) => pts.push({ rid, rname: r.name, pname: p.n, p }));
      });
    } else {
      Object.entries(FALLBACK_POINTS).forEach(([rid, list]) => {
        list.forEach((n) => pts.push({ rid, rname: REGION_META[rid].name, pname: n, p: { n } }));
      });
    }
    pts.sort((a, b) => b.pname.length - a.pname.length);
    for (const item of pts) {
      if (raw === item.pname || raw.includes(item.pname) || item.pname.includes(raw)) {
        return {
          regionId: item.rid,
          regionName: item.rname,
          pointName: item.pname,
          pointInfo: item.p,
        };
      }
    }

    // 2. 匹配势力名或别名
    for (const [rid, meta] of Object.entries(REGION_META)) {
      if (
        raw.includes(meta.name) ||
        meta.name.includes(raw) ||
        meta.aliases.some((al) => raw.includes(al) || al.includes(raw))
      ) {
        return {
          regionId: rid,
          regionName: meta.name,
          pointName: meta.hub,
          pointInfo: { n: meta.hub, inferredHub: true },
        };
      }
    }
    return null;
  }

  /** Dijkstra 计算两势力间最短路径 */
  function findShortestRegionPath(startId, endId) {
    if (startId === endId) return { days: 0, legs: [] };
    const adj = {};
    INTER_REGION_EDGES.forEach((e) => {
      if (!adj[e.a]) adj[e.a] = [];
      if (!adj[e.b]) adj[e.b] = [];
      adj[e.a].push({ to: e.b, edge: e });
      adj[e.b].push({ to: e.a, edge: e });
    });

    const dist = { [startId]: 0 };
    const prev = {};
    const visited = new Set();

    while (true) {
      let u = null;
      let best = Infinity;
      for (const [k, d] of Object.entries(dist)) {
        if (!visited.has(k) && d < best) {
          best = d;
          u = k;
        }
      }
      if (!u || u === endId) break;
      visited.add(u);
      for (const nxt of adj[u] || []) {
        const nd = best + nxt.edge.baseDays;
        if (nd < (dist[nxt.to] ?? Infinity)) {
          dist[nxt.to] = nd;
          prev[nxt.to] = { from: u, edge: nxt.edge };
        }
      }
    }

    if (dist[endId] === undefined) return null;
    const legs = [];
    let cur = endId;
    while (cur !== startId && prev[cur]) {
      const step = prev[cur];
      legs.unshift({
        from_region: REGION_META[step.from].name,
        to_region: REGION_META[cur].name,
        base_days: step.edge.baseDays,
        mode: step.edge.mode,
        checkpoint_or_gate: step.edge.gate,
        advisory: step.edge.note,
      });
      cur = step.from;
    }
    return { days: dist[endId], legs };
  }

  async function handleQueryRoute(args) {
    const sd = readStatData();
    const fallbackOrigin = [sd?.['世界']?.['当前地点'], sd?.['世界']?.['当前位置']].filter(Boolean).join(' ');
    const originText = String(args?.origin || fallbackOrigin || '').trim();
    const destText = String(args?.destination || '').trim();
    const transport = String(args?.transport || 'auto').trim();

    if (!destText) {
      return JSON.stringify({ ok: false, error: '请提供目的地名称（destination）。' });
    }
    const start = resolvePlace(originText);
    const end = resolvePlace(destText);
    if (!start) {
      return JSON.stringify({
        ok: false,
        error: `未能识别起点「${originText || '(空)'}」，请指定已知据点或势力名。`,
      });
    }
    if (!end) {
      return JSON.stringify({
        ok: false,
        error: `未能识别目的地「${destText}」，请确认是否为伊瑟利亚主大陆/新大陆已知据点或小世界。`,
      });
    }

    // 同势力内部行程估算（若有精确坐标则按欧氏距离折算）
    if (start.regionId === end.regionId) {
      let innerDays = 2;
      if (start.pointName === end.pointName) {
        innerDays = 0;
      } else if (
        typeof start.pointInfo?.x === 'number' &&
        typeof end.pointInfo?.x === 'number'
      ) {
        const dx = start.pointInfo.x - end.pointInfo.x;
        const dy = start.pointInfo.y - end.pointInfo.y;
        const distPct = Math.hypot(dx, dy);
        innerDays = Math.max(0.5, Math.round((distPct / 18) * 2) / 2);
      }
      const speedMult = transport === 'walk' ? 1.6 : transport === 'train' && start.regionId === 'empire' ? 0.35 : 1.0;
      const estDays = Math.round(innerDays * speedMult * 2) / 2;
      return JSON.stringify({
        ok: true,
        same_region: true,
        region: start.regionName,
        origin: start.pointName,
        destination: end.pointName,
        estimated_days: estDays,
        transport_note:
          start.regionId === 'empire'
            ? '奥尔德南帝国干线（艾森格拉德—瓦尔海姆—格伦茨堡）可搭乘魔动列车大幅缩短耗时。'
            : start.regionId === 'nereitin'
            ? '涅瑞廷为垂直深海分层结构，下潜须备避水术式与耐压装备。'
            : '同势力域内通行，按常规商旅/骑乘速率估算（步行约 ×1.6）。',
        destination_brief: end.pointInfo?.d || '',
      });
    }

    // 跨势力最短路
    const pathRes = findShortestRegionPath(start.regionId, end.regionId);
    if (!pathRes) {
      return JSON.stringify({ ok: false, error: `暂未查到从 ${start.regionName} 到 ${end.regionName} 的连通路线。` });
    }

    const mult = transport === 'walk' ? 1.5 : transport === 'mount' ? 1.0 : transport === 'ship' ? 0.9 : 1.0;
    const totalDays = Math.round(pathRes.days * mult * 2) / 2;

    return JSON.stringify({
      ok: true,
      same_region: false,
      origin: `${start.regionName} · ${start.pointName}`,
      destination: `${end.regionName} · ${end.pointName}`,
      estimated_days: totalDays,
      transport_mode: transport,
      legs_count: pathRes.legs.length,
      legs: pathRes.legs,
      destination_brief: end.pointInfo?.d || '',
    });
  }

  // =========================================================================
  // 注册与双轨降级入口
  // =========================================================================
  function registerAllTools() {
    const { reg, unreg } = resolveToolApi();
    if (!reg) {
      console.info(TAG + ' 当前酒馆环境未暴露 registerFunctionTool，已静默降级为常规脚本模式（零影响）。');
      return;
    }

    // 幂等清理旧注册，防止重载重复
    if (unreg) {
      TOOL_NAMES.forEach((n) => {
        try { unreg(n); } catch (_e) {}
      });
    }

    const shouldReg = () => checkToolCallingSupported();

    reg({
      name: 'iseria_verify_finance_or_critical_check',
      displayName: '伊瑟利亚·验资与关键大判定',
      description:
        '【低频高价值工具】仅在两种场景调用：(1) verify_funds：大额交易/锻造/购买前精确核验主角货币与物品栏材料是否充足；(2) critical_check：生死存亡、突破晋升、神授试炼等重大转折单次真随机d20大判定。日常普通检定与常规战斗请勿调用（仍走既有 @roll/@dmg 链路）。',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['verify_funds', 'critical_check'],
            description: 'verify_funds=验资与材料核查；critical_check=关键生死/突破大判定',
          },
          copper_cost: {
            type: 'number',
            description: '[verify_funds] 本次需支付的货币数额',
          },
          required_items: {
            type: 'array',
            items: { type: 'string' },
            description: '[verify_funds] 所需材料/物品列表，如 ["秘银锭x2", "炎晶"]',
          },
          actor: {
            type: 'string',
            description: '[critical_check] 判定角色名，默认"主角"',
          },
          attribute: {
            type: 'string',
            enum: ['力量', '敏捷', '体质', '智力', '感知', '魅力'],
            description: '[critical_check] 使用的六维属性',
          },
          dc: {
            type: 'number',
            description: '[critical_check] 目标难度 DC',
          },
          bonus: {
            type: 'number',
            description: '[critical_check] 熟练/情境额外加值，默认 0',
          },
          advantage: {
            type: 'string',
            enum: ['normal', 'advantage', 'disadvantage'],
            description: '[critical_check] 常规/优势骰/劣势骰',
          },
          reason: {
            type: 'string',
            description: '[critical_check] 判定事由简述',
          },
        },
        required: ['mode'],
      },
      action: handleFinanceOrCriticalCheck,
      shouldRegister: shouldReg,
      stealth: true,
    });

    reg({
      name: 'iseria_inspect_archive',
      displayName: '伊瑟利亚·深度档案与历史检索',
      description:
        '【按需核验工具】当需要确认主角深层背包物品/技能/法术/加护、某位NPC或同伴的精确变量状态、世界局势与任务，或检索数十楼前的远期聊天伏笔与原话时调用。',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['inventory', 'npc', 'world', 'history'],
            description: 'inventory=背包与能力；npc=同伴与主要NPC；world=世界状态与任务；history=远期聊天记录关键词检索',
          },
          query: {
            type: 'string',
            description: '检索关键词（如物品名、角色名、地名或伏笔词）；留空则返回概览',
          },
          limit: {
            type: 'number',
            description: '返回条数上限（1~10，默认 5）',
          },
        },
        required: ['category'],
      },
      action: handleInspectArchive,
      shouldRegister: shouldReg,
      stealth: true,
    });

    reg({
      name: 'iseria_query_route',
      displayName: '伊瑟利亚·动态路线与关隘查询',
      description:
        '【地理路线工具】当角色规划跨城/跨国远行、需要确认从起点到目的地的精确路线、必经关隘、跨海航线、结界限制与预估行程天数时调用。',
      parameters: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            description: '起点据点或势力名；留空时自动读取主角当前所在地点',
          },
          destination: {
            type: 'string',
            description: '目的地据点或势力名（必填）',
          },
          transport: {
            type: 'string',
            enum: ['auto', 'walk', 'mount', 'train', 'ship'],
            description: '交通方式（默认 auto）',
          },
        },
        required: ['destination'],
      },
      action: handleQueryRoute,
      shouldRegister: shouldReg,
      stealth: true,
    });

    const supportedNow = checkToolCallingSupported();
    console.info(
      `${TAG} 已挂载 3 项低频高价值增强工具（当前模型原生 Tool Calling 支持状态：${supportedNow ? '已启用' : '待机降级中'}）。`
    );
  }

  // 延迟注册，确保 SillyTavern ToolManager 与酒馆助手完成初始化
  if (typeof $ === 'function') {
    $(() => setTimeout(registerAllTools, 400));
  } else if (document.readyState === 'complete') {
    setTimeout(registerAllTools, 400);
  } else {
    window.addEventListener('load', () => setTimeout(registerAllTools, 400), { once: true });
  }
})();
