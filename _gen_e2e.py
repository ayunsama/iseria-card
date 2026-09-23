# -*- coding: utf-8 -*-
"""把管线输出的 ```html 代码块转成 iframe srcdoc（模拟酒馆助手渲染），供浏览器视觉实测"""
import re, os, html as htmllib

DIR = os.path.dirname(os.path.abspath(__file__))
text = open(os.path.join(DIR, '_管线输出.html'), encoding='utf-8').read()

def code_to_iframe(m):
    code = m.group(1)
    # 页签 iframe 注入本地 mock（模拟酒馆助手 API，使视觉预览可见）
    if 'pt-tab-btn' in code and '__SEGS_MOCK' not in code:
        mock = '''<script>
var __SEGS_MOCK = [
  { floor: 2,  place: '塔伦镇',   date: '圣光历1497年1月' },
  { floor: 18, place: '西境官道', date: '圣光历1497年3月' },
  { floor: 26, place: '坎特伯里', date: '圣光历1497年5月' },
  { floor: 61, place: '钢铁要塞', date: '圣光历1500年9月' }
];
function getCurrentMessageId(){ return 71; }
function getLastMessageId(){ return 71; }
function getVariables(opt){
  var f = typeof opt.message_id === 'number' ? opt.message_id : 71;
  var place = '', date = '';
  for (var i = 0; i < __SEGS_MOCK.length; i++) if (f >= __SEGS_MOCK[i].floor) { place = __SEGS_MOCK[i].place; date = __SEGS_MOCK[i].date; }
  return { stat_data: { 世界: { 当前地点: place, 日期: date } } };
}
function triggerSlash(cmd){
  var t = document.createElement('div');
  t.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);background:#2a2016;color:#f0d48a;border:1px solid #d4b478;padding:5px 14px;border-radius:14px;font-size:12px;z-index:99';
  t.textContent = '⟫ ' + cmd;
  document.body.appendChild(t);
  setTimeout(function(){ t.remove(); }, 2000);
}
</script>'''
        code = code.replace('<script>', mock + '\n<script>', 1)
    return '<iframe class="th-frame" srcdoc="%s" style="width:100%%;border:0;overflow:hidden;"></iframe>' % htmllib.escape(code, quote=True)

# ```html ... ``` → iframe srcdoc
rendered = re.sub(r'```html\n([\s\S]*?)\n```', code_to_iframe, text)

page = '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8">
<title>整楼管线渲染实测</title>
<style>
body{background:#1a1611;padding:16px 10px;max-width:880px;margin:0 auto}
iframe.th-frame{width:100%;border:0;overflow:hidden}
</style>
</head><body>
''' + rendered + '''
<script>
/* iframe 高度自适应（模拟酒馆助手的 ResizeObserver） */
function fit(){
  document.querySelectorAll('iframe.th-frame').forEach(function(f){
    try{ var d=f.contentDocument||f.contentWindow.document; if(d&&d.body) f.style.height=(d.body.scrollHeight+4)+'px'; }catch(e){}
  });
}
setInterval(fit,600); window.addEventListener('load',fit); setTimeout(fit,300); setTimeout(fit,1500);
</script>
</body></html>'''

open(os.path.join(DIR, '_整楼渲染实测.html'), 'w', encoding='utf-8').write(page)
print('已生成 _整楼渲染实测.html，代码块转 iframe 数:', rendered.count('th-frame'))
