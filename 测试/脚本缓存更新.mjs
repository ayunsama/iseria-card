import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import vm from 'node:vm';

const png = readFileSync('伊瑟利亚大陆3.9.png');
const start = png.indexOf('ccv3\0');
assert.ok(start > 8);
const scripts = JSON.parse(Buffer.from(png.subarray(start+5,start+png.readUInt32BE(start-8)).toString(),'base64')).data.extensions.tavern_helper.scripts;
const updater = scripts.find(s => s.name === '伊瑟利亚脚本更新器');
const keys = scripts.flatMap(s => s.content.match(/const _yzKey = '([^']+)'/)?.slice(1) ?? []);
assert.equal(keys.length, 9);
const data = { save:'存档', iseria_cache_其他:'设置', iseria_cache_自动升级脚本:'旧',
  iseria_pve_arena_share_code_v1:'old', iseria_cache_三合一悬浮窗_main_v1:'old' };
const original = {...data};
let click, mode, requests = 0;
const messages = [];
const storage = Object.assign(Object.create({
  getItem(k) { return this[k] ?? null; },
  setItem(k,v) {
    if (mode === 'quota' && k === keys.at(-1)) throw Error('QuotaExceededError');
    this[k] = v;
  },
  removeItem(k) { delete this[k]; },
}), data);
const bytes = Buffer.from('// script');
const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const manifest = {sha:'a'.repeat(40),tree:[...scripts.map(s=>s.name),'PVE竞技场','pve_roster_db'].map(name =>
  ({ path:'scripts/'+name+'.js', type:'blob', size:bytes.length, sha }))};
const curl = promisify(execFile);
async function fetch(url,options) {
  assert.equal(options.cache,'no-store');
  if (mode === 'live') {
    const {stdout} = await curl('curl.exe',['-fsSL','--max-time','18',encodeURI(url)],{encoding:'buffer',maxBuffer:5000000});
    return new Response(stdout);
  }
  if (url.includes('api.github.com')) {
    requests++;
    if (mode === 'offline') throw Error('offline');
    return Response.json(manifest);
  }
  return new Response(mode === 'bad' && url.includes('战斗轮脚本') ? Buffer.alloc(bytes.length,65) : bytes);
}
vm.runInNewContext(updater.content, { localStorage:storage, crypto, TextEncoder, TextDecoder, AbortSignal, fetch,
  console, getButtonEvent:n=>n,eventOn:(n,fn)=>{assert.equal(n,updater.button.buttons[0].name);click=fn;},
  toastr:{info(){},error:m=>messages.push(m),success:m=>messages.push('OK '+m)} });
for (mode of ['offline','bad','quota']) {
  await click();
  assert.deepEqual({...storage},original);
  assert.match(messages.pop(),/同步未完成/);
}
requests = 0;
mode = 'success';
await Promise.all([click(), click()]);
assert.equal(requests,1);
assert.match(messages.pop(),/^OK/);
for (const key of keys) assert.equal(storage[key],'// script');
assert.equal(storage.iseria_cache_自动升级脚本,undefined);
assert.equal(storage.save,'存档');
assert.equal(storage.iseria_cache_其他,'设置');
assert.equal(storage.iseria_pve_db_v3_9,storage.iseria_pve_db_v3_6);
assert.equal(storage.iseria_pve_arena_share_code_v1,'// script');
console.log('通过：断网、损坏响应、写入回滚、防连点、9 项脚本、独立 PVE、保留存档设置');
if (process.argv.includes('--live')) {
  mode = 'live';
  await click();
  const result = messages.pop();
  assert.match(result,/^OK/);
  console.log(result);
}
