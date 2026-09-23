# -*- coding: utf-8 -*-
"""用真实渲染器源码生成预览页（mock 酒馆助手 API），供浏览器查看效果"""
import re, os

DIR = os.path.dirname(os.path.abspath(__file__))

# ── 1. 正文渲染器（真实源码，$1 换成模拟正文）──
beautify = open(os.path.join(DIR, '界面/正文美化（暗色）.md'), encoding='utf-8').read()

MOCK_BODY_1 = '''<div class="pt-chapter"><span class="orn">✦</span><span class="nm">第一章 · 边境的钟声</span><span class="orn">✦</span></div>
<div class="pt-banner"><div class="nm">塔伦镇</div></div>
<div class="pt-scene"><div class="no"></div><div class="bd"><div class="loc">塔伦镇·中央广场</div><div class="meta"><span>— 时 清晨</span><span>◇ 境 平静</span></div><div class="ex">晨雾还未散尽，塔伦镇的青石街道上只有零星的脚步声。</div></div></div>
晨雾还未散尽，塔伦镇的青石街道上只有零星的脚步声。你把斗篷裹紧了些，沿着通往广场的缓坡向上走去。

铁匠铺的炉火已经点燃，锤击声规律地回响在清晨的冷空气里。老铁匠看见你，停下手里的活计，用钳子夹起一块烧红的铁坯朝你扬了扬。

「早啊，旅行者。」他的嗓音混着风箱的呼吸，「昨天你托我问的那批霜钢，南边商队说还要等上五天。」

广场中央的告示板前围了几个冒险者。一张新的悬赏令贴在最显眼的位置——墨迹未干，盖着公会的火漆印。你挤近了些，看清了上面的内容。'''

MOCK_BODY_2 = '''<div class="pt-banner"><div class="nm">坎特伯里 · 王都</div></div>
三天后的王都，与你记忆中的模样截然不同。

街道上满是披甲的士兵，粮车的辙印碾过石板路，一直延伸向城堡的山坡。四王储的王选僵局像一张拉满的弓，把整座城市绷得喘不过气。

你在枢密院外的长廊里停住脚步。廊柱的阴影里，一名穿着副相制服的男人正在低声吩咐侍从——他的目光扫过你，停顿了半秒，又若无其事地移开。

那双眼睛让你想起深井里的水：表面平静，深不见底。'''

html1 = beautify.replace('$1', MOCK_BODY_1)
html2 = beautify.replace('$1', MOCK_BODY_2)

# ── 2. 页签导航（真实源码 + mock API 注入）──
tab = open(os.path.join(DIR, '界面/正文页签导航.md'), encoding='utf-8').read()
tab_html = re.search(r'```html\n([\s\S]*?)\n```', tab).group(1)
MOCK = '''<script>
/* ═══ 本地预览 mock：模拟酒馆助手 API ═══ */
var __SEGS = [
  { floor: 2,  place: '塔伦镇',     date: '圣光历1497年1月' },
  { floor: 18, place: '西境官道',   date: '圣光历1497年3月' },
  { floor: 26, place: '坎特伯里',   date: '圣光历1497年5月' },
  { floor: 44, place: '格伦茨堡',   date: '圣光历1497年9月' },
  { floor: 61, place: '钢铁要塞',   date: '圣光历1500年9月' }
];
function getCurrentMessageId(){ return 71; }
function getLastMessageId(){ return 71; }
function getVariables(opt){
  var f = typeof opt.message_id === 'number' ? opt.message_id : 71;
  var place = '', date = '';
  for (var i = 0; i < __SEGS.length; i++) {
    if (f >= __SEGS[i].floor) { place = __SEGS[i].place; date = __SEGS[i].date; }
  }
  return { stat_data: { 世界: { 当前地点: place, 日期: date } } };
}
function triggerSlash(cmd){
  var t = document.getElementById('pt-tab-tip-mock') || document.createElement('div');
  t.id = 'pt-tab-tip-mock';
  t.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#2a2016;color:#f0d48a;border:1px solid #d4b478;padding:6px 16px;border-radius:16px;font-size:12px;z-index:99;font-family:serif;letter-spacing:1px';
  t.textContent = '⟫ ' + cmd + '（预览演示：实际将跳转至该楼层）';
  document.body.appendChild(t);
  setTimeout(function(){ t.remove(); }, 2200);
}
</script>'''
tab_html = tab_html.replace('<script>', MOCK + '\n<script>', 1)

page = f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>伊瑟利亚 · 正文渲染器效果预览</title>
<style>
body {{ background:#12100c; padding:20px 12px 60px; }}
.demo-head {{ text-align:center; color:#8a7a5a; font-size:13px; letter-spacing:4px; margin:8px 0 22px; font-family:serif; }}
.demo-note {{ max-width:760px;margin:0 auto 10px;color:#6a5f48;font-size:11.5px;letter-spacing:1px;line-height:1.8;text-align:center }}
.demo-floor {{ max-width:780px; margin:0 auto; }}
.demo-floor-label {{ color:#6a5f48; font-size:11px; letter-spacing:3px; margin:0 0 6px 6px; font-family:sans-serif; }}
</style>
</head>
<body>
<div class="demo-head">◈ 伊瑟利亚 · 正文渲染器 效果预览 ◈</div>
<div class="demo-note">以下为真实渲染器源码的渲染效果（数据为演示模拟）｜AI 输出 &lt;章节&gt;/&lt;地点&gt; 标签 → 章节头/地点横幅；「☰ 行程页签」点击展开可跳转楼层</div>

<div class="demo-floor">
<div class="demo-floor-label">— 第 61 楼（最新楼）—</div>
{html1}
{tab_html}
</div>

<div class="demo-floor">
<div class="demo-floor-label">— 假想的下一楼（地点切换效果）—</div>
{html2}
</div>
</body>
</html>'''

out = os.path.join(DIR, '_渲染器预览.html')
open(out, 'w', encoding='utf-8').write(page)
print('预览页已生成:', out)
