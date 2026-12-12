// node 测试/社区反馈回归.mjs [成品卡 JSON] [--browser]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(f, 'utf8');
const png = fs.readFileSync('伊瑟利亚大陆3.9.png');
const start = png.indexOf('ccv3\0');
const data = JSON.parse(Buffer.from(png.subarray(start+5,start+png.readUInt32BE(start-8)).toString(),'base64')).data;
const preset = JSON.parse(read('伊瑟利亚专属预设5.1.json'));
const cardRules = data.extensions.regex_scripts;
const byName = name => cardRules.find(x => x.scriptName === name).replaceString;
const rules = [...preset.extensions.regex_scripts, ...cardRules].filter(r => r.placement.includes(2) && r.markdownOnly && !r.disabled);
const showdown = require(process.env.SHOWDOWN_PATH || 'G:/酒馆/SillyTavern/node_modules/showdown');
const md = new showdown.Converter({ tables: true, strikethrough: true, literalMidWordUnderscores: true, ghCodeBlocks: true });
function render(msg) {
  for (const r of rules) {
    const parsed = r.findRegex.match(/^\/(.*)\/([gimsuy]*)$/);
    if (!parsed) continue;
    msg = msg.replace(new RegExp(parsed[1], parsed[2]), (...args) =>
      r.replaceString.replace(/\$(\d+)/g, (_, n) => args[n] || ''));
  }
  return msg;
}
function frames(source, layout) {
  const html = md.makeHtml(render(source));
  const docs = [];
  const rest = html.replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g, (_, s) => {
    const doc = s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    assert.ok(['html>', '<head>', '<body'].some(tag => doc.includes(tag)), '酒馆助手不能识别的代码块 ' + doc.slice(0, 80));
    assert.ok(/<\/(?:body|html)>\s*$/i.test(doc), '面板提前结束 ' + doc.slice(-100));
    docs.push(doc);
    return layout ? '<div class="TH-render" data-slot="'+(docs.length-1)+'"></div>' : '';
  });
  assert.doesNotMatch(rest, /pt-footer|pt-av|jrpg-status-wrapper|pt-savebar|<script|&lt;style|[\x60]{3}/i);
  if (layout) layout.html = rest;
  return docs;
}
const dialogue = '{陌生人}<来客|平静>晚安。</来客>';
const variable = '<UpdateVariable><JSONPatch>[]</JSONPatch></UpdateVariable>';
const status = '<StatusPlaceHolderImpl/>';
const sample = '<思维链>时空</思维链><content>第一句' + dialogue + '<检定结算>检定</检定结算>第二句<战斗结算>结算</战斗结算>第三句<选项栏>选择</选项栏>第四句' + status + '尾句</content>' + variable + status;
const optionBlock = '<选项栏 >\n【探索】｜查看门边的纸条 | 保留原文\n[等待]|无\n[返回]：{回到大厅}\n[尝试]|再问一次\n</选项栏 >';
const oldBlock = '<选项栏>\n[过时]|不应出现\n</选项栏>';
const optionsSource = '<content>故事开头'+oldBlock+'\n'+optionBlock+'</content>'+variable+status;
const optionPanels = source => frames(source).filter(doc=>doc.includes('id="optionsList"'));
for (const input of [optionsSource, '<content>收尾</content>'+optionBlock, '<thinking>'+oldBlock+'</thinking><content>正文'+optionBlock+'</content>']) {
  assert.equal(optionPanels(input).length,1);
}
const broken = '<content>前文<选项栏>未闭合</content>'+variable+oldBlock;
const repaired = frames(broken);
assert.ok(repaired.some(doc=>doc.includes('前文') && doc.includes('pt-footer')));
assert.ok(repaired.some(doc=>doc.includes('世界状态更新')));
const hideRule = preset.extensions.regex_scripts.find(r=>r.scriptName==='隐藏选项栏');
const hideOptions = new RegExp(hideRule.findRegex.slice(1,-3),'gi');
assert.equal(optionsSource.replace(hideOptions,'').replace(/\n/g,''),'<content>故事开头</content>'+variable+status);
assert.ok(broken.replace(hideOptions,'').includes('</content>'+variable));
for (const name of ['选项栏','隐藏选项栏']) {
  const native=preset.extensions.regex_scripts.find(r=>r.scriptName===name);
  const bound=preset.extensions.SPreset.RegexBinding.regexes.find(r=>r.scriptName===name);
  assert.equal(native.findRegex,bound.findRegex);
  assert.equal(native.replaceString,bound.replaceString);
}
console.log('通过  选项栏内外嵌套、重复块、残缺标签、历史过滤及两套预设绑定');
const npcSample = `<content>城门前，年轻的守卫放下了盾牌。
<npc_data>
[姓名|罗恩]
[种族|人类]
[性别|男]
[年龄|22]
[身份|见习守卫]
[等阶|普通]
[等级|2]
[加护|无]
[HP|24|24]
[防御值|14]
[属性|力量15|敏捷12|体质14|智力10|感知11|魅力10]
[攻击|铁制长剑|斩击|5|1d8+3|无]
[能力|举盾格挡|保持防御姿态，保护身后队友。]
[背景故事|曾是边境村庄的农民，为了买下一块属于自己的田地而注册成为冒险者。]
</npc_data>
“请进吧，城里的灯刚刚亮起来。”</content>`;
const layout = {};
const npcDocs = frames(npcSample,layout);
assert.equal(npcDocs.length,2);
assert.equal(npcDocs.filter(x=>x.includes('pt-tab-wrap')).length,1);
assert.match(layout.html, /<div class="iz-story-sheet">\s*(?:<div class="TH-render" data-slot="\d"><\/div>\s*){2}<\/div>/);
const docs = frames(sample);
const body = docs.find(x => x.includes('第一句'));
assert.ok(body && body.includes('pt-footer') && body.includes('晚安。'));
assert.equal(docs.filter(x => x.includes('jrpg-status-wrapper')).length, 1);
for (const text of ['第一句','第二句','第三句','第四句','尾句']) assert.equal(docs.filter(x=>x.includes(text)).length, 1);
assert.ok(frames('<content>前文<StatusPlaceHolderImpl />后文</content>').some(x => x.includes('后文')));
assert.ok(frames('<UpdateVariable>残缺<content>不能消失</content>' + status).some(x => x.includes('不能消失')));
assert.ok(frames('<content>甲<小圣女索菲亚|微笑>乙</小圣女索菲亚>丙</content>').some(x=>x.includes('丙')));
for (const opening of data.alternate_greetings) {
  const panels=frames(opening);
  assert.equal(panels.filter(x=>x.includes('jrpg-status-wrapper')).length,1);
  assert.equal(panels.filter(x=>x.includes('<div data-parchment data-part=""')).length,1);
  assert.equal(panels.filter(x=>x.includes('<div data-parchment data-part=""') && x.includes('data-iz-savebar')).length,1);
}
assert.ok(frames('<content>{艾莉卡}<艾莉卡|微笑>欢迎</艾莉卡></content>').some(x=>x.includes('isa-dlg-name') && x.includes('欢迎')));
console.log('通过  预设 + 角色卡 + Showdown，混排面板、状态栏去重、异常变量及开局 ' + data.alternate_greetings.length + ' 篇');

const events = {};
let last = {role:'assistant', message_id:4, message:''}, extra = false;
let next = [0, .999], writes = 0;
const ctx = {
  console, Math: Object.assign(Object.create(Math), { random: () => next.shift() ?? .45 }),
  eventOn: (name, cb) => { events[name] = cb; },
  tavern_events: { CHAT_COMPLETION_PROMPT_READY:'prompt', MESSAGE_RECEIVED:'received', CHAT_CHANGED:'switch' },
  Mvu: {events:{VARIABLE_UPDATE_ENDED:'end',BEFORE_MESSAGE_UPDATE:'before'},isDuringExtraAnalysis:()=>extra},
  waitGlobalInitialized: async () => {},
  getChatMessages: id => id === -1 ? [last] : [], getLastMessageId: () => 4,
  setChatMessages: async ([m]) => { last.message = m.message; writes++; },
  setTimeout: fn => fn(),
};
vm.runInNewContext(data.extensions.tavern_helper.scripts.find(x => x.name==='叙事减负自动化脚本').content, ctx);
await new Promise(resolve => setImmediate(resolve));
const engine = ctx.__iseriaAutoEngine;
const chat = () => [{role:'system',content:[{type:'text',text:'[判定规则]'}]}, {role:'user',content:'检定'}];
const request = {chat:chat()};
events.prompt(request);
assert.match(request.chat[1].content, /d20: #1=1, #2=20,/);
events.prompt(request);
assert.equal(request.chat.length,3);
for (const dryRun of [true,false]) {
  extra = !dryRun;
  const preview = chat();
  events.prompt({chat:preview,dryRun});
  assert.equal(preview.length,2);
}
extra=false;
const roll = (bonus, result) => '<检定结算>\n| 掷骰: @roll(主角, 力量, DC=15, 加值='+bonus+') |\n| 判定结果: '+result+' |\n</检定结算>';
last.message = '<思维链>@roll(示例,力量)<UpdateVariable></思维链><!--@init(示例)--><content>'+roll(99,'大成功') + status + roll(-99,'大失败') + '尾句</content>'+variable+status;
await events.end({stat_data:{}});
assert.match(last.message, /d20\(1\).*【大失败】[\s\S]+判定结果: 大失败\(自然1\)/);
assert.match(last.message, /d20\(20\).*【大成功】[\s\S]+判定结果: 大成功\(自然20\)/);
assert.equal(last.message.split(status).length,2);
assert.ok(last.message.endsWith(variable+'\n\n'+status));
const sameLine = engine.rewriteMessageWithResults({}, '<检定结算>| @roll(主角,力量) | 结果: 成功 | @roll(主角,力量) | 结果: 失败 |</检定结算>',{dicePool:{d20:[1,20]}});
assert.match(sameLine.text,/结果: 大失败\(自然1\).*结果: 大成功\(自然20\)/);
assert.equal(engine.normalizeMessageLayout('<content>没有闭合'+variable+status),'<content>没有闭合\n</content>\n\n'+variable+'\n\n'+status);
const settled = last.message;
await events.end({stat_data:{}});
assert.equal(last.message,settled);
assert.equal(writes,1);
const retry={message_content:'<思维链><UpdateVariable></思维链><UpdateVariable>残缺<content>保留全部'+variable+'尾句</content>'+status};
events.before(retry);
const cleaned=retry.message_content;
const retried=cleaned.slice(0,cleaned.lastIndexOf('<UpdateVariable>'))+cleaned.slice(cleaned.lastIndexOf('</UpdateVariable>')+17);
assert.ok(retried.includes('<content>保留全部尾句</content>'));
assert.equal(engine.normalizeMessageLayout(retried+variable),cleaned);
last.role='user';last.message=roll(0,'待回填');
await events.end({stat_data:{}});
assert.equal(writes,1);
console.log('通过  自然1/20、预览与变量重试、不消耗示例、重复回调、保留正文、跳过玩家消息');

const packed=byName('开局').match(/const packed = '([^']+)'/)[1];
assert.ok(gunzipSync(Buffer.from(packed,'base64')).equals(fs.readFileSync('../../iseria-ui-clone/开局.html')));
const files=new Set([...body.matchAll(/iseria-avatars@[^/]+\/([^"?]+)/g)].map(m=>decodeURIComponent(m[1])));
for(const f of files) assert.ok(fs.existsSync(path.resolve('../../../iseria-avatars',f)), f);
console.log('通过  内嵌开局页逐字节一致，头像本地路径 ' + files.size + ' 个');

if(process.argv.includes('--browser')){
  const tmpRoot=fs.realpathSync(os.tmpdir());
  const dir=fs.mkdtempSync(path.join(tmpRoot,'iseria-test-'));
  process.on('exit',()=>{
    if(fs.realpathSync(dir)===dir && path.dirname(dir)===tmpRoot && /^iseria-test-[a-zA-Z0-9]{6}$/.test(path.basename(dir))){
      fs.rmSync(dir,{recursive:true,force:true,maxRetries:5});
    }
  });
  const chrome=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const fixture=read('测试/_mock_stat.json');
  const page=(app, test) => {
    const html='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' file:; style-src \'unsafe-inline\'; img-src data:"><script src="'+pathToFileURL(require.resolve('lodash'))+'"></script><script src="'+pathToFileURL(require.resolve('jquery'))+'"></script><script>'+
    'var store={character:{},chat:{},message:{stat_data:'+fixture+'}},errors=[];'+
    'window.onerror=(msg,url,line)=>errors.push(msg+" line "+line);window.onunhandledrejection=e=>errors.push(String(e.reason));'+
    'var getVariables=o=>structuredClone(store[o.type]||{}),replaceVariables=(v,o)=>store[o.type]=structuredClone(v),updateVariablesWith=(fn,o)=>replaceVariables(fn(getVariables(o)),o),getAllVariables=()=>getVariables({type:"message"}), Mvu={events:{},getMvuData:getVariables,replaceMvuData:replaceVariables}, waitGlobalInitialized=async()=>{},getLastMessageId=()=>1,getCurrentMessageId=()=>1,eventOn=()=>{},errorCatched=f=>f,toastr={success(){},info(){},error:m=>errors.push(m)},getChatMessages=()=>[],tavern_events={};'+
    'window.generateRaw=async()=>JSON.stringify({name:"雪灯",className:"祭司",level:3,stats:{力量:12},skills:[{name:"照明",desc:"光"}],items:[{name:"旅行包"}]});'+
    'setTimeout(async()=>{try{await ('+test+')();if(errors.length)throw Error(errors.join(" | "));document.documentElement.innerHTML="<body>PASS</body>"}catch(e){document.documentElement.innerHTML="<body></body>";document.body.textContent=String(e.stack)+" "+errors.join(" | ") }},1800)</script>'+app;
    const file=path.join(dir,'test.html');
    fs.writeFileSync(file,html);
    const out=execFileSync(chrome,['--headless','--no-first-run','--disable-background-networking','--disable-gpu','--user-data-dir='+path.join(dir,'profile'),'--dump-dom','--virtual-time-budget=4000',pathToFileURL(file).href],{encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:10_000_000,stdio:['ignore','pipe','ignore']});
    assert.ok(out.includes('<body>PASS</body>'), out.slice(-700));
  };
  const storyHtml = layout.html.replace(/data-slot="(\d+)">/g,(_,n) =>
    'data-slot="'+n+'"><iframe srcdoc="'+npcDocs[n].replaceAll('&','&amp;').replaceAll('"','&quot;')+'"></iframe>');
  page(storyHtml,async()=>{
    const sheet=document.querySelector('.iz-story-sheet');
    const list=[...sheet.querySelectorAll('iframe')];
    if(list.length!==2 || !sheet.style.getPropertyValue('--iz-bg1'))throw Error('卷轴未挂载');
    for(const w of [1200,390,320]){
      sheet.style.width=w+'px';
      await new Promise(r=>setTimeout(r,80));
      const embedded=list[0].contentDocument.querySelector('iframe[title="npc_data"]');
      const d=embedded.contentDocument, panel=d.querySelector('.scroll-panel');
      if(!panel || !panel.textContent.includes('罗恩')) throw Error('NPC 未渲染 '+d.body.innerText.slice(0,110));
      if(panel.offsetWidth<Math.min(850,embedded.clientWidth-20)||d.documentElement.scrollWidth>embedded.clientWidth)throw Error('NPC 宽度异常 '+w+' '+panel.offsetWidth+' '+d.documentElement.scrollWidth);
      for(const i of [0]){
        const inner=list[i].contentDocument;
        if(inner.defaultView.getComputedStyle(inner.querySelector('.pt-footer')).display!=='none')throw Error('重复页尾');
      }
    }
    const radio=list[0].contentDocument.querySelector('input[name="pt-theme"][value="night"]');
    const before=sheet.style.getPropertyValue('--iz-bg1');
    radio.click();
    if(sheet.style.getPropertyValue('--iz-bg1')===before) throw Error('主题未同步');
    localStorage.removeItem('pt_theme');
  });
  console.log('通过  Chrome 同一卷轴内正文、NPC、续段，1200 / 390 / 320 px 与切换主题');
  if(process.env.ISERIA_SAMPLE){
    const source=read(process.env.ISERIA_SAMPLE);
    const pages=frames(source).filter(x=>x.includes('pt-footer'));
    assert.equal(pages.length,1);
    const battle=read('../../iseria-ui-clone/battle/combat_panel.html');
    page('<script>window.fetch=async()=>new Response('+JSON.stringify(battle).replaceAll('<','\\u003c')+')</script>'+pages[0],async()=>{
      const panels=[...document.querySelectorAll('[data-content] iframe')];
      if(panels.length!==4 || !panels[0].contentDocument.querySelector('.scroll-panel')) throw Error('面板数量或敌人卡错误 '+panels.length);
      for(const f of panels){
        const text=f.contentDocument.body.innerText;
        if(f.offsetHeight<30 || text.includes('正在展开战斗卷轴') || !text.trim()) throw Error(f.title+': '+f.offsetHeight+' '+text.slice(0,80));
      }
      if(!document.querySelector('[data-content]').innerText.includes('第二轮的扑击'))throw Error('尾段丢失');
    });
    console.log('通过 原文 1 个正文页面、灰狼卡、3 次结算和尾段');
  }
  const mockOptions = '<textarea id="send_textarea"></textarea><script>'+
    'var sent=[],commands=[],changes=0,reads=0;document.querySelector("#send_textarea").oninput=()=>changes++;'+
    'window.getChatMessages=id=>id===1 && ++reads>1 ? [{message:'+JSON.stringify(optionsSource)+'}]:[];'+
    'window.createChatMessages=async list=>sent.push(...list);window.triggerSlash=async cmd=>commands.push(cmd);'+
    '</script>';
  page(mockOptions+optionPanels(optionsSource)[0],async()=>{
    const btns=document.querySelectorAll('.option-btn');
    const mode=m=>document.querySelector('[data-mode="'+m+'"]').click();
    if(btns.length!==4 || !btns[1].disabled || !btns[0].textContent.includes('探索'))throw Error('选项读取失败 '+document.querySelector('#optionsList')?.innerText);
    const input=document.getElementById('send_textarea');
    mode('readonly');btns[0].click();
    if(input.value||sent.length)throw Error('只读模式仍能操作');
    mode('input');btns[1].click();btns[0].click();
    if(input.value!=='查看门边的纸条 | 保留原文'||changes!==1||sent.length)throw Error('输入模式丢字或重复');
    mode('send');btns[2].click();btns[2].click();
    await Promise.resolve();
    if(sent.length!==1||sent[0].message!=='回到大厅'||commands.join()!=='/trigger')throw Error('重复发送或文本不符');
  });
  console.log('通过  Chrome 选项栏延时读楼、发送防连点、只读、输入框、禁用项与特殊字符');
  page(body,()=>{
    const img=document.querySelector('.pt-av');
    if(!img || img.width>60 || !img.naturalWidth) throw Error('默认头像尺寸异常');
    document.querySelector('input[value="night"]').click();
    if(localStorage.getItem('pt_theme')!=='night') throw Error('正文主题未保存');
  });
  page(docs.find(x=>x.includes('jrpg-status-wrapper')),()=>{ if(document.querySelector('.jrpg-profile-name')?.textContent!=='测试者')throw Error('状态栏没有显示主角') });
  page(frames('<首页>')[0],async()=>{
    const q=s=>document.querySelector(s);
    store.message={stat_data:{}};
    q('#cc-tab6').click();
    const buttons = [...q('#content6').firstElementChild.querySelectorAll('button')];
    const boxes = buttons.map(b=>b.getBoundingClientRect());
    if(boxes.length!==2 || boxes.some((r,i)=>r.width<75||r.height<32||buttons[i].scrollHeight>r.height||buttons[i].scrollWidth>r.width) ||
       (boxes[0].right>boxes[1].left && boxes[0].bottom>boxes[1].top) ||
       boxes[1].bottom>q('#content6 .jrpg-cc-label').getBoundingClientRect().top)
       throw Error('伙伴按钮挤压 '+boxes.map(r=>r.width+'x'+r.height));
    q('#cc-name').value='';
    q('#npc-ai-prompt').value='测试';
    generateNpcWithAI();
    await Promise.resolve();
    const cb=q('[data-npc-id="cecilia"]');
    cb.checked=true;
    q('#content6 button').click();
    const list=store.character.伊瑟利亚主角存档列表;
    if(!list?.[0]?.数据?._homeForm.companions.customNpcs.length) throw Error('AI 伙伴未保存');
    removeCustomNpc(list[0].数据._homeForm.companions.customNpcs[0].id);
    cb.checked=false;
    store.message={stat_data:{}};store.chat={};
    async function load(){const p=loadProtagonistData();resolveHomeConfirm(true);await p}
    await load();
    for(const {stat_data:sd} of [store.message,store.chat]){
      if(Object.keys(sd.同伴).length!==2||!sd.同伴.雪灯.技能.照明||!sd.同伴.雪灯.物品栏.旅行包||sd.主角._homeForm||!cb.checked)throw Error('跨聊天导入失败');
    }
    if(!q('#custom-npc-container').innerHTML.includes('雪灯'))throw Error('伙伴表单未恢复');
    addCustomNpc();
    const input = document.querySelectorAll('.jrpg-custom-companion-box')[1].querySelector('input');
    input.value='手填伙伴';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    saveProtagonistData();
    const latest=store.character.伊瑟利亚主角存档列表.at(-1).数据;
    if(new Set(latest._homeForm.companions.customNpcs.map(x=>x.id)).size!==2)throw Error('再次保存 ID 冲突');
    await load();
    if(!store.message.stat_data.同伴.手填伙伴)throw Error('手填伙伴未恢复');
    delete latest._homeForm.companions;
    await load();
    if(!store.message.stat_data.同伴.雪灯)throw Error('旧档误删伙伴');
  });
  console.log('通过  Chrome 默认头像、主题、状态栏、AI 模拟生成、手填伙伴、空白主角、换聊天导入、旧档兼容');
}

export { npcSample, frames, settled, variable, status, optionBlock };
