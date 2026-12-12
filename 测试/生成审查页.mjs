import {npcSample,frames,settled,variable,status,optionBlock} from './社区反馈回归.mjs';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const read=f=>fs.readFileSync(f,'utf8');
const template=read('../../../iseria-ui/独立测试-正文渲染.html');
const sample=JSON.parse(template.match(/^const RAW = (.*);/m)[1]);
const lib=['lodash','jquery'].map(x=>'<script src="data:text/javascript;base64,'+fs.readFileSync(require.resolve(x)).toString('base64')+'"></script>').join('');
const combat=read('../../iseria-ui-clone/battle/combat_panel.html');
const cases=[
 ['伙伴存档','<首页>'],
 ['仓库正文样例',sample],
 ['正文内选项','<content>薄雾笼罩着街道。\n{路人}<来客|平静>请问，你也看见了那封信吗？</来客>\n'+optionBlock+'</content>'+variable+status],
 ['检定与变量',settled.replace(/<思维链>[\s\S]*?<\/思维链>/,'').replace('<content>','<content>两次检定，预掷自然 1 和自然 20。')],
 ['变量重试','<content>重试前后的正文均应保留。\n{旅人}<陌生访客|微笑>明天再见。</陌生访客>\n这句话是正文末尾。</content>'+variable+status],
 ['正文与 NPC',npcSample]
].map(([name,raw])=>{
 const layout={};
 const docs=frames(raw,layout);
 return {name,raw,docs,layout:layout.html};
});
if(process.env.ISERIA_SAMPLE){
 const raw=read(process.env.ISERIA_SAMPLE),layout={};
 cases[5]={name:'灰狼战斗原文',raw,docs:frames(raw,layout),layout:layout.html};
}
const js=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const shell=template.slice(0,template.indexOf('<script>')).replace(/<script src=.*?<\/script>/,'').replace(/<h1>.*?<\/h1>/,'<h1>伊瑟利亚大陆 3.9　·　社区反馈审查　｜　酒馆接口模拟，存档仅在本页生效</h1>').replace('<div class="btns">','<div class="btns" id="tabs">').replace('▶ 重跑','重载当前场景').replace('🔍 泄漏检测','检查源码外露');
const leak=template.slice(template.indexOf('function checkLeak()'),template.indexOf("document.getElementById('btn-run').onclick"));
const script=String.raw`
const $id=id=>document.getElementById(id);
let active=0,phone=false;
const store={character:{},chat:{},message:{stat_data:fixture}};
function mock(){
 const p=window.parent;
 Object.assign(window,{
  getVariables:o=>structuredClone(p.reviewStore[o.type]||{}),
  replaceVariables:(v,o)=>p.reviewStore[o.type]=structuredClone(v),
  updateVariablesWith:(fn,o)=>replaceVariables(fn(getVariables(o)),o),
  getAllVariables:()=>getVariables({type:'message'}), getCurrentMessageId:()=>1,getLastMessageId:()=>1,
  getChatMessages:()=>[{message:p.document.getElementById('raw').textContent,role:'assistant',message_id:1}],
  waitGlobalInitialized:async()=>{},eventOn:()=>{},errorCatched:f=>f,tavern_events:{},
  createChatMessages:async list=>p.note('模拟发送　'+list[0].message),triggerSlash:async()=>{},
  generateRaw:async()=>JSON.stringify({name:'雪灯',className:'祭司',level:3,skills:[{name:'照明',desc:'光'}]}),
  toastr:{success:p.note,error:p.note,warning:p.note,info:p.note},
  fetch:async url=>{if(String(url).includes('combat_panel.html'))return new Response(p.combatHtml);throw Error('本地演示')}
 });
 window.Mvu={events:{},getMvuData:getVariables,replaceMvuData:replaceVariables};
}
window.reviewStore=store;window.combatHtml=combat;
window.note=text=>$id('verdict').textContent=text;
function button(name,fn){
 const btn=document.createElement('button');btn.textContent=name;btn.onclick=fn;
 $id('tabs').insertBefore(btn,$id('btn-run'));return btn;
}
const buttons=cases.map((item,i)=>button(item.name,()=>{active=i;run()}));
const size=button('手机 390px',()=>{phone=!phone;size.textContent=phone?'桌面宽度':'手机 390px';run()});
function run(){
 const item=cases[active];
 buttons.forEach((b,i)=>b.classList.toggle('selected',i===active));
 document.querySelector('.pane').classList.toggle('wide',active===0);
 $id('raw').textContent=item.raw;
 const out=$id('out');out.replaceChildren();out.parentElement.scrollTop=0;
 out.style.maxWidth=phone?'390px':'1200px';
 window.__FRAMES__=[];
 note('正在加载…');
 const tree=new DOMParser().parseFromString(item.layout,'text/html');
 const sheets=new Map();
 for(const [index,doc] of item.docs.entries()){
  const group=tree.querySelector('[data-slot="'+index+'"]')?.closest('.iz-story-sheet');
  if(group&&!sheets.has(group)){
   const sheet=document.createElement('div');sheet.className='iz-story-sheet';out.appendChild(sheet);sheets.set(group,sheet);
  }
  const f=document.createElement('iframe');
  f.style.height=active===0?'890px':'100px';
  f.onload=()=>{
   const d=f.contentDocument;
   if(item===cases[0]){
    let attempts=0;
    const timer=setInterval(()=>{
     if(!f.isConnected||++attempts>80){clearInterval(timer);return}
     const tab=d.querySelector('#cc-tab6');if(!tab)return;
     clearInterval(timer);tab.click();
     setTimeout(()=>{
      const bs=[...d.querySelectorAll('.companion-save-actions button')];
      const rects=bs.map(b=>b.getBoundingClientRect());
      const ok=bs.length===2&&rects.every((r,i)=>r.width>=75&&r.height>=32&&bs[i].scrollHeight<=r.height&&bs[i].scrollWidth<=r.width)&&
       (rects[0].right<=rects[1].left||rects[0].bottom<=rects[1].top)&&rects[1].bottom<=d.querySelector('#content6 label').getBoundingClientRect().top;
      if(f.isConnected)note((ok?'布局通过':'请检查布局')+'　视口 '+f.clientWidth+' px　'+rects.map((r,i)=>bs[i].textContent+' '+Math.round(r.width)+' × '+Math.round(r.height)).join('　'));
     },150);
    },60);
   } else {
    if (d.querySelector('body.iz-bound')) d.documentElement.style.overflow='hidden';
    const resize=()=>{f.style.height=Math.max(1,Math.ceil(d.body.getBoundingClientRect().height)+(group?2:24))+'px'};
    new ResizeObserver(resize).observe(d.body);resize();
   }
  };
  f.srcdoc='<meta charset="utf-8">'+lib+'<script>('+mock.toString()+')()<\/script>'+doc;
  const slot=document.createElement('div');slot.className='TH-render';
  (sheets.get(group)||out).appendChild(slot);slot.appendChild(f);window.__FRAMES__.push(f);
 }
 if(active!==0)setTimeout(()=>{if(cases[active]===item)checkLeak()},700);
}
$id('btn-run').onclick=run;$id('btn-check').onclick=checkLeak;
if(location.hash==='#mobile'){phone=true;active=5;size.textContent='桌面宽度'}
if(location.hash==='#body')active=1;
if(location.hash==='#npc'||!location.hash)active=5;
if(location.hash==='#options')active=2;
if(location.hash==='#roll')active=3;
run();
`;
const page=shell+'<style>body{display:flex;flex-direction:column;height:100vh}.pane{flex:1;min-height:0}.wide{display:block}.wide .col:first-child{display:none}.wide .col:last-child{height:100%}.bar .selected{background:#86582c;color:white;border-color:#d6af74}#out{margin:auto}iframe{display:block;background:#faf3e6;border:0;margin-bottom:6px}.verdict{color:#ead3a2}textarea{width:100%;box-sizing:border-box} @media(max-width:840px){.pane{grid-template-columns:1fr}.col:first-child{display:none}}</style><script>const cases='+js(cases)+',lib='+js(lib)+',fixture='+js(JSON.parse(read('测试/_mock_stat.json')))+',combat='+js(combat)+';\n'+leak+script+'</script></body></html>';
fs.writeFileSync('社区反馈审查.html',page.replace('<pre id="raw"></pre>','<pre id="raw"></pre><h2>模拟输入框</h2><textarea id="send_textarea"></textarea>'));

