import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const ui='../../iseria-ui-clone/';
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r','');
const arena=read(ui+'scripts/PVE竞技场.js').trim();
for(const f of [ui+'scripts/三合一悬浮窗.js','脚本/三合一悬浮窗/三合一悬浮窗.js'])assert.ok(read(f).includes(arena));
const plugin=read(ui+'scripts/pve_roster_db.js')+'\n;'+arena;
const name='伊瑟利亚演武台-手机适配版';
const file='部署物/'+name;
const json={type:'script',enabled:true,name,id:'71649fb7-c876-4347-9fa3-b1f26c9a963a',content:plugin,info:'伊瑟利亚 3.9 独立演武台，内置图鉴，支持手机及桌面布局。',button:{enabled:false,buttons:[]},data:{},export_with:{data:true,button:true}};
const app=read(ui+'独立测试-PVE竞技场.html').replace('150 实体','191 实体').replace(/<script src="\.\/scripts\/pve_roster_db.js"[\s\S]*?PVE竞技场.js"><\/script>/,()=>'<script src="data:text/javascript;base64,'+Buffer.from(plugin).toString('base64')+'"></script>');
const tmp=fs.realpathSync(os.tmpdir()),dir=fs.mkdtempSync(path.join(tmp,'iseria-mobile-'));
async function test(){
 const q=s=>document.querySelector(s), click=s=>q(s).click();
 const results=[];
 const host=q('#arx-hub-host');
 const box=s=>q(s).getBoundingClientRect();
 const fits=s=>{const e=q(s);if(!e.clientWidth||e.scrollWidth>e.clientWidth+2)results.push(s+' '+e.clientWidth+'/'+e.scrollWidth)};
 for(const [w,h] of [[320,568],[390,844],[430,932],[844,390],[1024,768],[1366,840]]){
  host.style.cssText='position:fixed;inset:0;width:'+w+'px;height:'+h+'px';
  const mobile=w<=1060;
  if(!!box('#arx-mob-nav').height!==mobile)throw Error('nav '+w);
  click('[data-mobnav=stage]');
  if(mobile) click('#arx-settings-toggle');
  for(const s of ['#arx-body','#arx-center','#arx-stage','#arx-controls','#arx-immortal-finish','#arx-run-live','#arx-run-mc'])fits(s);
  if(mobile)click('#arx-settings-toggle');
  click('#arx-run-instant');
  if(!q('.arx-log-round'))throw Error('instant');
  fits('#arx-log-pane');
  click('[data-mobnav=roster]'); fits('#arx-roster-list');click('[data-add^="A:"]');
  click('[data-mobnav=b]'); fits('#arx-list-b');
  click('[data-mobnav=a]'); fits('#arx-list-a');click('[data-edit]');
  if(!box('#arx-ed-save').height||box('#arx-ed-save').bottom>h+1)throw Error('editor '+w+' '+['#arx-ed-save','#arx-editor-mask','#arx-parchment','#arx-scroll-wrap'].map(x=>[x,box(x).top,box(x).height,box(x).bottom]));
  for(const b of document.querySelectorAll('[data-edtab]')){b.click();fits('#arx-ed-body')}
  click('#arx-ed-cancel');click('[data-del]');click('[data-preset=legends_post_vs_omnis]');
  if(results.length)throw Error(w+' '+results.join(';'));
 }
 host.style.cssText='position:fixed;inset:0;width:390px;height:844px';
 click('[data-mobnav=stage]');click('#arx-run-live');
 q('#arx-mc-runs').value='100';click('#arx-run-mc');fits('#arx-mc-pane');
 if(!q('.arx-mc-banner')||results.length)throw Error('MC '+results);
 return 'PASS '+q('#arx-stage-round').textContent;
}
try{
 const testPath=path.join(dir,'test.html');
 const harness='<div id="arx-hub-host" style="position:fixed;inset:0"></div><script>setTimeout(async()=>{try{document.body.textContent=await ('+test+')()}catch(e){document.body.textContent=e.stack}},500)</script>';
 fs.writeFileSync(testPath,app.replace('<body>','<body>'+harness));
 const output=execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--window-size=1520,960','--user-data-dir='+dir,'--virtual-time-budget=4000','--dump-dom',pathToFileURL(testPath).href],{windowsHide:true,encoding:'utf8',maxBuffer:5e6,timeout:45000,stdio:['ignore','pipe','ignore']});
 console.log(output.slice(-380)); assert.ok(output.includes('<body>PASS '));
 const standalone = () => {
  const q=s=>document.querySelector(s);
  const visible=s=>q(s).getBoundingClientRect().width>0;
  if(!visible('#arx-compact-close')||!visible('#arx-mob-nav')) throw Error('compact navigation');
  q('#arx-compact-close').click();
  if(visible('#arx-parchment')) throw Error('close');
  q('#arx-fab').click();
  if(!visible('#arx-run-instant')) throw Error('reopen');
  q('#arx-settings-toggle').click();
  if(!visible('#arx-mc-runs'))throw Error('settings');
  q('#arx-settings-toggle').click();
  q('#arx-run-instant').click();
  if(!q('.arx-log-round'))throw Error('combat');
  return 'PASS standalone '+innerWidth+'x'+innerHeight;
 };
 fs.writeFileSync(testPath,app.replace('<body>','<body><script>setTimeout(()=>{try{document.body.textContent=('+standalone+')()}catch(e){document.body.textContent=e.stack}},850)</script>'));
 const narrow=execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--window-size=390,844','--user-data-dir='+dir,'--virtual-time-budget=3000','--dump-dom',pathToFileURL(testPath).href],{windowsHide:true,encoding:'utf8',maxBuffer:5e6,timeout:45000,stdio:['ignore','pipe','ignore']});
 console.log(narrow.slice(-300));assert.ok(narrow.includes('<body>PASS standalone'));
 fs.writeFileSync(file+'.html',app);
 fs.writeFileSync(file+'.json',JSON.stringify(json,null,2));
 fs.writeFileSync(file+'.js',plugin);
}finally{if(path.dirname(dir)===tmp&&fs.realpathSync(dir)===dir&&/^iseria-mobile-[a-zA-Z0-9]{6}$/.test(path.basename(dir)))fs.rmSync(dir,{recursive:true,maxRetries:6})}

