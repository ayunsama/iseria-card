# -*- coding: utf-8 -*-
"""存档功能动态冒烟测试页：提取修复后的补丁 + mock 酒馆助手 API"""
import re, os

DIR = os.path.dirname(os.path.abspath(__file__))
status = open(os.path.join(DIR, '界面/状态栏.md'), encoding='utf-8').read()

# 提取时空存档补丁 script 内容（含完整注释块：向前找 /* 起点，向后到该 script 块结束）
idx = status.find('时空存档·读档补丁')
assert idx > 0, '未找到补丁段'
start = status.rfind('/*', 0, idx)
m = re.search(r'\}\)\(\);\s*</script>', status[idx:])
assert m, '未找到补丁结尾'
patch_js = status[start:idx + m.end() - len('</script>')]

TEST_HTML = '''<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>存档补丁冒烟测试</title></head>
<body>
<!-- mock 酒馆楼层 DOM：第 12 楼 -->
<div class="mes" mesid="12" id="floor12">
  <div data-iz-savebar style="display:flex;gap:6px;align-items:center;">
    <span>◈ 时空存档</span>
    <button type="button" data-iz-save="1">💾存一</button>
    <button type="button" data-iz-load="1">📖读一</button>
    <button type="button" data-iz-save="2">💾存二</button>
    <button type="button" data-iz-load="2">📖读二</button>
    <span data-iz-info></span>
  </div>
  <div class="content">正文……圣光历1497年3月4日，塔伦镇的清晨。</div>
</div>
<div id="test-log" style="font-family:monospace;white-space:pre-wrap;background:#111;color:#9f9;padding:10px;"></div>
<script>
/* ═══ mock：酒馆助手 API（形状严格对齐 4.9.5：同步 variables/数组 getChatMessages/Promise delete）═══ */
window.__mock = { chats: {}, deleted: null, toasts: [], confirms: 0 };
window.TavernHelper = {
  getVariables: function (opt) { return JSON.parse(JSON.stringify(window.__mock.chats)); },
  insertOrAssignVariables: function (vars, opt) { Object.assign(window.__mock.chats, JSON.parse(JSON.stringify(vars))); return {}; },
  getChatMessages: function (floor) {
    return [{ message: '第' + floor + '楼正文。圣光历1497年3月4日，塔伦镇的清晨。', mes: '旧字段' }];
  },
  getLastMessageId: function () { return 20; },
  deleteChatMessages: function (ids) {
    window.__mock.deleted = ids;
    return Promise.resolve();
  },
  toastr: { success: function (m, t) { window.__mock.toasts.push('success:' + t + ':' + m); }, error: function (m, t) { window.__mock.toasts.push('error:' + t + ':' + m); }, info: function (m, t) { window.__mock.toasts.push('info:' + t + ':' + m); } }
};
window.confirm = function (msg) { window.__mock.confirms++; window.__mock.confirmMsg = String(msg); return true; };
function log(msg) { var d = document.getElementById('test-log'); d.textContent += msg + '\\n'; }
window.__runTests = function () {
  return new Promise(function (resolve) {
    var out = [];
    // 测试1：点击存一
    document.querySelector('[data-iz-save="1"]').click();
    setTimeout(function () {
      var slots = window.__mock.chats.isuria_save_slots || {};
      var s1 = slots['1'];
      out.push('T1 存档写入: ' + (s1 && s1.floor === 12 ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(s1));
      out.push('T1 日期提取: ' + (s1 && s1.date === '圣光历1497年3月4日' ? 'PASS' : 'FAIL') + ' → ' + (s1 && s1.date));
      out.push('T1 toast: ' + (window.__mock.toasts.some(function (t) { return t.indexOf('已存档：楼12') !== -1; }) ? 'PASS' : 'FAIL'));
      // 测试2：info 栏刷新（refreshInfo 800ms 后首刷 + 2s 轮询，主动等一拍）
      setTimeout(function () {
        var info = document.querySelector('[data-iz-info]').textContent;
        out.push('T2 信息栏: ' + (info.indexOf('存1:楼12') !== -1 && info.indexOf('圣光历1497年3月4日') !== -1 ? 'PASS' : 'FAIL') + ' → ' + info);
        // 测试3：点击读一（当前最新20楼 > 存档12楼 → 应触发确认+删除13..20）
        document.querySelector('[data-iz-load="1"]').click();
        setTimeout(function () {
          out.push('T3 确认弹窗: ' + (window.__mock.confirms === 1 ? 'PASS' : 'FAIL'));
          var del = window.__mock.deleted || [];
          var okDel = del.length === 8 && del[0] === 13 && del[del.length - 1] === 20;
          out.push('T3 删除后续楼层: ' + (okDel ? 'PASS' : 'FAIL') + ' → ' + JSON.stringify(del));
          out.push('T3 读档toast: ' + (window.__mock.toasts.some(function (t) { return t.indexOf('已回溯到 第12楼') !== -1; }) ? 'PASS' : 'FAIL'));
          // 测试4：读空槽提示
          document.querySelector('[data-iz-load="2"]').click();
          setTimeout(function () {
            out.push('T4 空槽提示: ' + (window.__mock.toasts.some(function (t) { return t.indexOf('该存档槽为空') !== -1; }) ? 'PASS' : 'FAIL'));
            resolve(out.join('\\n'));
          }, 150);
        }, 200);
      }, 1200);
    }, 200);
  });
};
</script>
<script>
__PATCH_PLACEHOLDER__
</script>
</body>
</html>'''

test_html = TEST_HTML.replace('__PATCH_PLACEHOLDER__', patch_js)
out = os.path.join(DIR, '_存档冒烟测试.html')
open(out, 'w', encoding='utf-8').write(test_html)
print('测试页已生成:', out)
