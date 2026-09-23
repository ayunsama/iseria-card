# -*- coding: utf-8 -*-
"""双层冒烟：模拟真实链路——状态栏iframe内的补丁脚本安装到宿主页面(parent)，点击宿主页面的存档按钮"""
import re, os

DIR = os.path.dirname(os.path.abspath(__file__))
status = open(os.path.join(DIR, '界面/状态栏.md'), encoding='utf-8').read()
idx = status.find('时空存档·读档补丁')
start = status.rfind('/*', 0, idx)
m = re.search(r'\}\)\(\);\s*</script>', status[idx:])
patch_js = status[start:idx + m.end() - len('</script>')]

# 宿主页面 = ST 主页面 mock（存档按钮在这里的 DOM 中，TavernHelper 也在这层）
PARENT = '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>宿主页面(ST模拟)</title></head>
<body>
<div class="mes" mesid="12" id="floor12">
  <div data-iz-savebar style="display:flex;gap:6px;align-items:center;">
    <span>◈ 时空存档</span>
    <button type="button" data-iz-save="1">💾存一</button>
    <button type="button" data-iz-load="1">📖读一</button>
    <span data-iz-info></span>
  </div>
  <div class="content">正文……圣光历1497年3月4日，王都。</div>
</div>
<div id="test-log" style="font-family:monospace;white-space:pre-wrap;background:#111;color:#9f9;padding:10px;"></div>
<script>
window.__mock = { chats: {}, deleted: null, toasts: [], confirms: 0 };
window.TavernHelper = {
  getVariables: function (opt) { return JSON.parse(JSON.stringify(window.__mock.chats)); },
  insertOrAssignVariables: function (vars, opt) { Object.assign(window.__mock.chats, JSON.parse(JSON.stringify(vars))); return {}; },
  getChatMessages: function (floor) { return [{ message: '第' + floor + '楼。圣光历1497年3月4日，王都。' }]; },
  getLastMessageId: function () { return 20; },
  deleteChatMessages: function (ids) { window.__mock.deleted = ids; return Promise.resolve(); },
  toastr: { success: function (m, t) { window.__mock.toasts.push('success:' + m); }, error: function (m, t) { window.__mock.toasts.push('error:' + m); }, info: function (m, t) { window.__mock.toasts.push('info:' + m); } }
};
window.confirm = function () { window.__mock.confirms++; return true; };
</script>
<!-- 模拟酒馆助手渲染的 ```html 代码块 → 状态栏 iframe（内嵌补丁脚本） -->
<iframe id="status-bar-frame" style="width:600px;height:80px" srcdoc="__IFRAME_SRCDOC__"></iframe>
<script>
window.__runTests = function () {
  return new Promise(function (resolve) {
    var out = [];
    setTimeout(function () {
      out.push('T0 补丁已安装到宿主页: ' + (window.__isuriaSavePatch ? 'PASS' : 'FAIL'));
      document.querySelector('[data-iz-save="1"]').click();
      setTimeout(function () {
        var s1 = (window.__mock.chats.isuria_save_slots || {})['1'];
        out.push('T1 存档写入(跨iframe链路): ' + (s1 && s1.floor === 12 && s1.date === '圣光历1497年3月4日' ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(s1));
        out.push('T1 toast: ' + (window.__mock.toasts.some(function (t) { return t.indexOf('已存档：楼12') !== -1; }) ? 'PASS' : 'FAIL'));
        setTimeout(function () {
          var info = document.querySelector('[data-iz-info]').textContent;
          out.push('T2 信息栏刷新: ' + (info.indexOf('存1:楼12') !== -1 ? 'PASS' : 'FAIL') + ' → ' + info);
          document.querySelector('[data-iz-load="1"]').click();
          setTimeout(function () {
            var del = window.__mock.deleted || [];
            out.push('T3 读档删除楼层: ' + (window.__mock.confirms === 1 && del.length === 8 ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(del));
            resolve(out.join('\\n'));
          }, 250);
        }, 1200);
      }, 250);
    }, 1200);
  });
};
</script>
</body></html>'''

iframe_doc = '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><script>' + patch_js + '</script></body></html>'
import html as H
parent_html = PARENT.replace('__IFRAME_SRCDOC__', H.escape(iframe_doc, quote=True))

out_path = os.path.join(DIR, '_存档双层测试.html')
open(out_path, 'w', encoding='utf-8').write(parent_html)
print('双层测试页已生成:', out_path)
