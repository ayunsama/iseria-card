# -*- coding: utf-8 -*-
"""从已部署PNG解出状态栏补丁 → 双层真卡冒烟测试（含边界场景）"""
import struct, json, base64, re, os, html as H

DIR = os.path.dirname(os.path.abspath(__file__))
PNG = os.path.join(DIR, '伊瑟利亚大陆3.42.png')

# ── 1. 从 PNG 解出状态栏 replaceString ──
data = open(PNG, 'rb').read()
pos, rs = 8, None
while pos < len(data):
    ln = struct.unpack('>I', data[pos:pos+4])[0]
    ctype = data[pos+4:pos+8]
    cdata = data[pos+8:pos+8+ln]
    if ctype == b'tEXt' and cdata.startswith(b'chara\0'):
        card = json.loads(base64.b64decode(cdata[6:]))
        d = card.get('data', card)
        for r in d.get('extensions', {}).get('regex_scripts', []):
            if r.get('scriptName') == '状态栏':
                rs = r.get('replaceString', '')
        break
    if ctype == b'IEND': break
    pos += 12 + ln

assert rs, '未找到状态栏正则'
print('状态栏 replaceString 长度:', len(rs))
print('含修复标记(严禁 .then 链):', '严禁 .then 链' in rs)
print('含数组兼容:', 'Array.isArray(ctx)' in rs)

# ```html 围栏 → 取内部 iframe 文档
m = re.search(r'```html\n([\s\S]*?)\n```\s*$', rs)
iframe_doc = m.group(1) if m else rs
assert '时空存档' in iframe_doc, '补丁不在iframe文档内'
print('iframe文档长度:', len(iframe_doc))

# ── 2. 宿主页面（模拟ST）：3个楼层 + 存档按钮排 + mock TavernHelper ──
svbar = lambda fid: f'''
<div class="mes" mesid="{fid}" id="floor{fid}">
  <div data-iz-savebar style="display:flex;gap:6px;align-items:center;padding:4px;border:1px solid #333">
    <span>◈ 时空存档(楼{fid})</span>
    <button type="button" data-iz-save="1">存一</button>
    <button type="button" data-iz-load="1">读一</button>
    <button type="button" data-iz-save="2">存二</button>
    <button type="button" data-iz-load="2">读二</button>
    <button type="button" data-iz-save="3">存三</button>
    <button type="button" data-iz-load="3">读三</button>
    <span data-iz-info></span>
  </div>
  <div class="content">楼{fid}正文……圣光历1497年3月4日，王都。</div>
</div>'''

PARENT = '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>真卡存档冒烟</title></head>
<body>
{floors}
<div id="test-log" style="font-family:monospace;white-space:pre-wrap;background:#111;color:#9f9;padding:10px;"></div>
<script>
window.__mock = { chats: {}, deleted: null, toasts: [], confirms: 0, lastId: 20 };
window.TavernHelper = {
  getVariables: function (opt) { return JSON.parse(JSON.stringify(window.__mock.chats)); },
  insertOrAssignVariables: function (vars, opt) { Object.assign(window.__mock.chats, JSON.parse(JSON.stringify(vars))); return {}; },
  getChatMessages: function (floor) { return [{ message: '楼' + floor + '正文。圣光历1497年3月4日，王都。' }]; },
  getLastMessageId: function () { return window.__mock.lastId; },
  deleteChatMessages: function (ids) { window.__mock.deleted = ids; return Promise.resolve(); },
  toastr: {
    success: function (m, t) { window.__mock.toasts.push('success:' + m); },
    error: function (m, t) { window.__mock.toasts.push('error:' + m); },
    info: function (m, t) { window.__mock.toasts.push('info:' + m); }
  }
};
window.confirm = function () { window.__mock.confirms++; return true; };
function hasToast(s) { return window.__mock.toasts.some(function (t) { return t.indexOf(s) !== -1; }); }
function clickSave(fid, slot) { document.querySelector('#floor' + fid + ' [data-iz-save="' + slot + '"]').click(); }
function clickLoad(fid, slot) { document.querySelector('#floor' + fid + ' [data-iz-load="' + slot + '"]').click(); }
function slots() { return window.__mock.chats.isuria_save_slots || {}; }
function infoOf(fid) { return document.querySelector('#floor' + fid + ' [data-iz-info]').textContent; }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

window.__runTests = async function () {
  var out = [];
  await sleep(1300);   // 等补丁安装（iframe load + setTimeout 800 首刷）
  out.push('T0 补丁装到宿主页: ' + (window.__isuriaSavePatch ? 'PASS' : 'FAIL'));

  // T1 楼12 点存一
  clickSave(12, 1);
  await sleep(150);
  var s1 = slots()['1'];
  out.push('T1 存一@楼12: ' + (s1 && s1.floor === 12 && s1.date === '圣光历1497年3月4日' ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(s1));
  out.push('T1 toast: ' + (hasToast('已存档：楼12') ? 'PASS' : 'FAIL'));

  // T2 楼20 点存二
  clickSave(20, 2);
  await sleep(150);
  var s2 = slots()['2'];
  out.push('T2 存二@楼20: ' + (s2 && s2.floor === 20 ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(s2));

  // T3 信息栏刷新（等待轮询）
  await sleep(2200);
  var inf = infoOf(12);
  out.push('T3 信息栏(楼12): ' + (inf.indexOf('存1:楼12') !== -1 && inf.indexOf('存2:楼20') !== -1 && inf.indexOf('存3:空') !== -1 ? 'PASS' : 'FAIL') + ' → ' + inf);
  out.push('T3 信息栏(楼20独立): ' + (infoOf(20).indexOf('存1:楼12') !== -1 ? 'PASS' : 'FAIL') + ' → ' + infoOf(20));

  // T4 空槽读三
  clickLoad(12, 3);
  await sleep(150);
  out.push('T4 空槽提示: ' + (hasToast('该存档槽为空') ? 'PASS' : 'FAIL'));

  // T5 读二（槽=楼20，latest=20 → 无需读档）
  clickLoad(20, 2);
  await sleep(150);
  out.push('T5 无需读档判定: ' + (hasToast('当前已在存档点或更早') ? 'PASS' : 'FAIL'));

  // T6 读一（槽=楼12 < latest 20 → 确认+删13..20）
  clickLoad(12, 1);
  await sleep(300);
  var del = window.__mock.deleted || [];
  out.push('T6 确认弹窗: ' + (window.__mock.confirms === 1 ? 'PASS' : 'FAIL'));
  out.push('T6 删除楼层: ' + (del.length === 8 && del[0] === 13 && del[7] === 20 ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(del));
  out.push('T6 读档toast: ' + (hasToast('已回溯到 第12楼') ? 'PASS' : 'FAIL'));

  // T7 旧楼(楼5)存档 → 槽记录楼5
  clickSave(5, 3);
  await sleep(150);
  var s3 = slots()['3'];
  out.push('T7 旧楼存档: ' + (s3 && s3.floor === 5 ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(s3));

  // T8 无TavernHelper时的优雅降级（不应抛错）
  var bak = window.TavernHelper;
  var crashed = false;
  try { window.TavernHelper = null; clickSave(5, 1); } catch (e) { crashed = true; }
  await sleep(150);
  window.TavernHelper = bak;
  var s1b = slots()['1'];
  out.push('T8 无TH优雅降级: ' + (!crashed && s1b && s1b.floor === 12 ? 'PASS' : 'FAIL') + ' (未崩=' + !crashed + ', 槽未被污染=' + !!(s1b && s1b.floor === 12) + ')');

  return out.join('\\n');
};
</script>
</body></html>'''

floors = svbar(5) + svbar(12) + svbar(20)
html_doc = PARENT.replace('{floors}', floors)

# iframe srcdoc（状态栏本体，含补丁脚本）
frames = ''
for fid in (5, 12, 20):
    frames += '<iframe style="width:600px;height:60px" srcdoc="%s"></iframe>\n' % H.escape(iframe_doc, quote=True)
html_doc = html_doc.replace('</body>', frames + '</body>')

out_path = os.path.join(DIR, '_真卡存档冒烟.html')
open(out_path, 'w', encoding='utf-8').write(html_doc)
print('测试页已生成:', out_path)
