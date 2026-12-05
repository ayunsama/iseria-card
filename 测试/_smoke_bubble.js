// 对话气泡正则冲突冒烟：复现旧bug（吞面板/注释/代码围栏→源码暴露）+ 验证修复
const fs = require('fs');
const idx = fs.readFileSync(String.raw`G:\酒馆\编写模板\src\伊瑟利亚大陆\index.yaml`, 'utf-8');
// 从 index.yaml 提取当前（新）气泡查找表达式
const m = idx.match(/- 正则名称: "对话气泡渲染（统一）"[\s\S]*?查找表达式: (\/.*\/g)\n/);
if (!m) { console.log('✗ 未找到气泡正则'); process.exit(1); }
const NEW = eval(m[1]);
// 旧版 = 同名但正文 loose（[\s\S]*?），即修复前
const HARD = '((?:(?!\\n[ \\t]*\\n)(?!' + String.fromCharCode(96) + ')(?!<!--)(?!<)[\\s\\S])*?)';
const OLD = new RegExp(NEW.source.split(HARD).join('([\\s\\S]*?)'), 'g');
const REPL = '<div class="isa-dlg"><img class="pt-av" data-n="$1"><div class="isa-dlg-body"><div class="isa-dlg-head"><span class="isa-dlg-name">$1</span><span class="isa-dlg-mood">$3</span></div><div class="isa-dlg-text">$4</div></div></div>';

let pass = 0, fail = 0;
const check = (n, c) => { c ? (pass++, console.log('  ✓', n)) : (fail++, console.log('  ✗', n)); };

// 场景A：面板/注释/围栏已生成后的消息（旧顺序下气泡最后扫到它）
const postPanel = '爱德华·阿尔比恩：他走了。\n<div class="npc-panel">名字：爱德华·阿尔比恩</div>\n<!-- 渲染设置 -->\n<div class="battle"><script>var b=1;</script></div>\n```html\n<!DOCTYPE html><script>var x=1;</script>\n```';
const oldOut = postPanel.replace(OLD, REPL);
const newOutPost = postPanel.replace(NEW, REPL);
check('旧版复现bug：气泡吞掉代码围栏/脚本（源码暴露）', oldOut.includes('isa-dlg-text') && oldOut.includes('<!DOCTYPE html><script>'));
check('新版对已生成面板不再误吞（无气泡包裹围栏）', !newOutPost.includes('isa-dlg-text'));

// 场景B：新顺序=气泡最先扫原始AI文本；正常对话(空行分隔)应渲染，raw面板标签不被吞
const raw = '<content>\n爱德华·阿尔比恩：他走了。\n\n旁白继续。\n</content>\n<npc_data>\n姓名: 爱德华·阿尔比恩\nHP: 10\n</npc_data>';
const rawAfterBubble = raw.replace(NEW, REPL);
check('新顺序正常对话仍渲染气泡', rawAfterBubble.includes('isa-dlg-name">爱德华·阿尔比恩'));
check('新顺序不吞 raw <npc_data> 标签', rawAfterBubble.includes('<npc_data>') && rawAfterBubble.includes('</npc_data>'));
check('新顺序不吞 <content> 标签', rawAfterBubble.includes('<content>') && rawAfterBubble.includes('</content>'));

// 场景C：带 <xx_> 神态标签的对话仍正常
const rawXX = '塞拉娜·沃克：<xx_calm|微笑>她点头。\n\n下一段。';
const xxOut = rawXX.replace(NEW, REPL);
check('xx_神态标签对话正常（mood=微笑）', xxOut.includes('isa-dlg-mood">微笑') && xxOut.includes('她点头。'));

// 场景D：名字后紧跟面板标签(无空行)不应产生破坏性包裹
const rawNoBlank = '亨利·阿尔比恩：下令。\n<npc_data>姓名: 亨利</npc_data>';
const nbOut = rawNoBlank.replace(NEW, REPL);
check('名字后紧跟面板(无空行)不吞面板', nbOut.includes('<npc_data>姓名: 亨利</npc_data>'));

console.log('\n══════ ' + (fail ? `✗ FAIL ${fail}` : '✅ 全部通过') + ` (${pass}/${pass + fail}) ══════`);
process.exit(fail ? 1 : 0);
