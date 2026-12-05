// 世界状态结算脚本 · 功能冒烟（模拟酒馆环境喂新闻，验证状态机结算全链路）
const fs = require('fs');
const path = require('path');

const SCRIPT = path.join(__dirname, '..', '..', '..', 'iseria-ui-clone', 'scripts', '世界状态.js');
const code = fs.readFileSync(SCRIPT, 'utf-8');

// ── 测试数据：一条正常后果申报 + 内战结束新闻 + 事件结束词新闻 + 两条幻觉申报 ──
const stat = {
  世界: {
    日期: '圣光历1497年10月5日',
    世界见闻: {
      动态新闻: {
        '格洛斯特陷落': { 内容: '帝国军团攻破铁关堡，格洛斯特城头升起帝国军旗', 是否过期: '否', 后果: { 类型: '据点易手', 目标: '格洛斯特', 新值: '奥尔德南帝国' } },
        '灰石镇消失': { 内容: '大转移余波，灰石镇彻底消失', 是否过期: '否', 后果: { 类型: '据点毁灭', 目标: '灰石镇', 新值: '' } },
        '新王加冕': { 内容: '亨利加冕登基，王选尘埃落定', 是否过期: '否' },
        '西境停战': { 内容: '奥尔德南帝国与王国停战，格伦茨堡大军后撤', 是否过期: '否' },
        '幻觉新闻': { 内容: '某地发生某事', 是否过期: '否', 后果: { 类型: '飞天遁地', 目标: '某地', 新值: '' } },
        '无目标申报': { 内容: '无关紧要', 是否过期: '否', 后果: { 类型: '据点毁灭', 目标: '', 新值: '' } },
        '过期新闻': { 内容: '旧事', 是否过期: '是', 后果: { 类型: '人物死亡', 目标: '某人', 新值: '' } }
      }
    }
  }
};

// ── 酒馆环境桩 ──
let captured = null;
const warns = [];
const $ = (fn) => { if (typeof fn === 'function') fn(); };
const eventOn = (evt, fn) => { if (evt === 'VARIABLE_UPDATE_ENDED') captured = fn; };
const waitGlobalInitialized = async () => true;
const Mvu = { events: { VARIABLE_UPDATE_ENDED: 'VARIABLE_UPDATE_ENDED' } };
const getVariables = ({ type }) => (type === 'chat' ? {} : {});   // 无 IF 线标志
const getLastMessageId = () => 5;
const toastr = { error: (...a) => warns.push('toastr:' + a.join(' ')), success(){}, info(){} };
const myConsole = { log(){}, warn: (...a) => warns.push(String(a.join(' '))), error: (...a) => warns.push('ERR:' + a.join(' ')), info(){} };

(async () => {
  const fn = new Function('window', '$', 'eventOn', 'waitGlobalInitialized', 'Mvu', 'getVariables', 'getLastMessageId', 'toastr', 'console', code + '\n//# sourceURL=世界状态.js');
  fn({ top: { document: {} } }, $, eventOn, waitGlobalInitialized, Mvu, getVariables, getLastMessageId, toastr, myConsole);
  await new Promise(r => setTimeout(r, 50)); // 等 init 的 await

  let pass = 0, fail = 0;
  const check = (name, cond) => { if (cond) { pass++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name); } };

  check('handler 已注册到 VARIABLE_UPDATE_ENDED', typeof captured === 'function');
  if (!captured) process.exit(1);

  // 第一次结算
  captured({ stat_data: stat }, {});
  const ws = stat.$flags && stat.$flags.世界状态;
  check('$flags.世界状态 已惰性创建', !!ws);
  check('据点易手 → 势力控制.格洛斯特=奥尔德南帝国', ws && ws.势力控制['格洛斯特'] === '奥尔德南帝国');
  check('据点毁灭 → 据点存续.灰石镇=false', ws && ws.据点存续['灰石镇'] === false);
  check('路由 → 地点变动.西境 含易手+毁灭 2 条', ws && ws.地点变动['西境'] && ws.地点变动['西境'].length === 2);
  check('内战扫描 → 内战已结束=true', ws && ws.内战已结束 === true);
  check('内战 → 势力变动.阿尔比恩王国 有记录', ws && ws.势力变动['阿尔比恩王国'] && ws.势力变动['阿尔比恩王国'].length >= 1);
  check('结束词扫描 → 帝国入侵事件旗标=已结束', ws && ws.事件旗标['奥尔德南帝国大举入侵'] && ws.事件旗标['奥尔德南帝国大举入侵'].状态 === '已结束');
  check('幻觉类型被忽略（无 飞天遁地 痕迹）', ws && !JSON.stringify(ws).includes('飞天遁地'));
  check('空目标被忽略', ws && Object.keys(ws.据点存续).length === 1);
  check('过期新闻不结算（某人无命运记录）', ws && !ws.人物命运['某人']);
  check('已结算后果记录 4 条（2 有效 + 2 被拒也标记防重复告警；过期新闻不标记）', ws && Object.keys(ws.已结算后果).length === 4);

  // 第二次结算（幂等：新闻删除后果后重跑不重复追加）
  const westBefore = ws.地点变动['西境'].length;
  captured({ stat_data: stat }, {});
  check('重复结算幂等（西境变动不增）', ws.地点变动['西境'].length === westBefore);

  // 新闻删除后：已结算后果清理不报错（孤儿键保留是设计——状态永久）
  delete stat.世界.世界见闻.动态新闻['格洛斯特陷落'];
  captured({ stat_data: stat }, {});
  check('删除新闻后状态保留（格洛斯特仍=帝国）', ws.势力控制['格洛斯特'] === '奥尔德南帝国');

  console.log('\n警告/错误输出（应只有2条防幻觉告警）:');
  warns.forEach(x => console.log('  ·', x.slice(0, 90)));
  console.log('\n══════ ' + (fail ? `✗ FAIL ${fail}` : '✅ 全部通过') + ` (${pass}/${pass + fail}) ══════`);
  process.exit(fail ? 1 : 0);
})();
