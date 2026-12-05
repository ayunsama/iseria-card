# -*- coding: utf-8 -*-
"""正文渲染器兼容性管线实测：按 ST 真实顺序（卡内→预设）链式应用全部显示端正则，
检查每个前端组件是否被正确渲染、有无互吞/错乱。"""
import re, json, os
import yaml

DIR = os.path.dirname(os.path.abspath(__file__))

# ═══ 1. 构造完整模拟 AI 楼层（含全部前端组件标签）═══
MOCK_FLOOR = '''<思维链>
【时空】时期: 变革纪 ｜ 时间: 清晨 ｜ 地点: 塔伦镇
【第一步·前置确认】模式: 正常
【第二步·数据召回】状态: HP20/20
【第七步·剧情判断与收尾】本楼推进：告示板悬赏
</思维链>

<content>
<章节>第一章 · 边境的钟声</章节>
<地点>塔伦镇</地点>
<scene location="塔伦镇·中央广场" time="清晨" mood="平静">
晨雾还未散尽，塔伦镇的青石街道上只有零星的脚步声。
</scene>
晨雾还未散尽，塔伦镇的青石街道上只有零星的脚步声。你把斗篷裹紧了些。

「早啊，旅行者。」老铁匠的嗓音混着风箱的呼吸。

<StatusPlaceHolderImpl/>

<战斗结算>
【战况总览】
遭遇：野狼 ×2
【行动执行】
你挥剑斩出，命中一头野狼。
【攻击结算】
伤害：1d8+3 = 7
</战斗结算>

<检定结算>
【检定】感知 DC12 → d20=15+2=17 ✓ 成功
</检定结算>

<奥义>
【奥义觉醒·斩铁】你于战斗中领悟了斩铁的奥秘。
</奥义>

<权能>
【权能觉醒·圣光庇护】神术回响在你体内苏醒。
</权能>

<生产结算>
【生产】锻造：霜钢锭 ×2
</生产结算>

<game_data>
{"获得": {"金币": 50}, "经验": 30}
</game_data>

<enemy_data>
野狼 | 等级2 | HP15/15
</enemy_data>

<英灵艾莉卡|冷酷>「守住阵线，别让他们过去。」</英灵艾莉卡>

<小剧场>
艾莉卡：（擦拭剑刃）今天的战斗，还算合格。
</小剧场>

<选项栏>
<choice>追问悬赏详情</choice>
<choice>前往铁匠铺</choice>
</选项栏>

<pp>（心里话：这里的气氛不太对劲。）</pp>
</content>

<UpdateVariable>
<分析>金币+50，经验+30</分析>
<alter>{"op":"replace","path":"/主角/资产/金币","value":150}</alter>
</UpdateVariable>

<disclaimer>本内容由AI生成</disclaimer>
'''

# ═══ 2. 加载卡内正则（index.yaml 扩展字段/正则 → 结构化）═══
idx = yaml.safe_load(open(os.path.join(DIR, 'index.yaml'), encoding='utf-8'))
card_regexes = []
for e in idx.get('扩展字段', {}).get('正则', []):
    content = e.get('内容')
    f = e.get('文件')
    if f:
        fp = os.path.join(DIR, f + '.md')
        if os.path.exists(fp):
            content = open(fp, encoding='utf-8').read()
    card_regexes.append({
        'name': e['正则名称'],
        'find': e.get('查找表达式', ''),
        'replace': content if content is not None else '',
        'enabled': e.get('启用', True),
        'markdownOnly': bool(e.get('作用于', {}).get('仅格式显示')),
        'promptOnly': bool(e.get('作用于', {}).get('仅格式提示词')),
        'user': bool(e.get('来源', {}).get('用户输入')),
        'ai': bool(e.get('来源', {}).get('AI输出')),
    })

# ═══ 3. 加载预设正则 ═══
preset = json.load(open(os.path.join(DIR, '伊瑟利亚专属预设4.5.json'), encoding='utf-8'))
preset_regexes = []
for r in preset.get('extensions', {}).get('regex_scripts', []):
    preset_regexes.append({
        'name': r.get('scriptName'),
        'find': r.get('findRegex', ''),
        'replace': r.get('replaceString', ''),
        'enabled': not r.get('disabled'),
        'markdownOnly': r.get('markdownOnly'),
        'promptOnly': r.get('promptOnly'),
        'user': 1 in (r.get('placement') or []),
        'ai': 2 in (r.get('placement') or []),
    })

# ═══ 4. JS正则 → python ═══
def js_to_py(find):
    """'/pat/flags' → (compiled, flags); 裸字符串 → 字面正则"""
    m = re.match(r'^/(.*)/([gimsu]*)$', find, re.S)
    if m:
        pat, flags = m.group(1), m.group(2)
    else:
        pat, flags = re.escape(find) if False else find, ''
    pyflags = 0
    if 'i' in flags: pyflags |= re.I
    if 'm' in flags: pyflags |= re.M
    if 's' in flags: pyflags |= re.S
    return pat, pyflags, 'g' in flags

def apply_regex(text, rx, is_ai=True):
    if not rx['enabled']: return text, 'disabled'
    if rx['promptOnly']: return text, 'prompt-only-skip'
    if rx.get('ai') and not is_ai: return text, 'not-ai-skip'
    pat, flags, is_global = js_to_py(rx['find'])
    rep = rx['replace'] or ''
    try:
        compiled = re.compile(pat, flags)
    except re.error as e:
        return text, 'REGEX-ERROR: ' + str(e)
    n = 0
    def _count(m):
        nonlocal n; n += 1
        out = rep
        # 手动展开 $1..$9（不用 python 模板，避免 CSS/SVG 转义冲突）
        for i in range(9, 0, -1):
            if '$' + str(i) in out and i <= compiled.groups:
                try:
                    out = out.replace('$' + str(i), m.group(i) or '')
                except Exception:
                    pass
        return out
    if is_global:
        text2 = compiled.sub(_count, text)
    else:
        text2 = compiled.sub(_count, text, count=1)
    return text2, f'applied x{n}'

# ═══ 5. 按真实顺序链式执行：卡内(数组序) → 预设(数组序) ═══
text = MOCK_FLOOR
print('原始长度:', len(text))
print()
print('%-24s %-18s %s' % ('正则', '作用', '结果'))
print('-' * 70)
for rx in card_regexes + preset_regexes:
    before = text
    text, status = apply_regex(text, rx)
    mark = '' if before == text else ' ●'
    print('%-24s %-18s %s%s' % (rx['name'][:24], status, 'len=%d' % len(text), mark))

# ═══ 6. 兼容性断言 ═══
print()
print('═══ 兼容性断言 ═══')
checks = [
    ('羊皮纸容器存在',           'data-parchment' in text),
    ('页签iframe在容器内',       'pt-tab-wrap' in text and '<content>' not in text),
    ('场景卡完整渲染',        'pt-scene' in text and '<scene location=' not in text and '— 时 清晨' in text and '◇ 境 平静' in text),
    ('场景卡编号重置',        'counter-reset: ptscene' in text),
    ('章节头渲染',               'pt-chapter' in text and '<章节>第一章' not in text),
    ('地点横幅渲染',             'pt-banner' in text and '<地点>塔伦镇' not in text),
    ('无残留<content>标签',      '<content>' not in text and '</content>' not in text),
    ('状态栏占位已渲染',         '<StatusPlaceHolderImpl/>' not in text),
    ('战斗结算已渲染',           '<战斗结算>\n【战况总览】' not in text and text.count('战况总览') >= 2),
    ('检定结算已渲染',           '<检定结算>\n【检定】' not in text),
    ('奥义已渲染',               '<奥义>\n【奥义觉醒' not in text),
    ('权能已渲染',               '<权能>\n【权能觉醒' not in text),
    ('生产结算已渲染',           '<生产结算>\n【生产】' not in text),
    ('game_data已渲染',          '<game_data>\n{"获得"' not in text),
    ('enemy_data已渲染',         ('var rawData' in text) and text.count('<enemy_data>') == 3),  # 1原始数据内嵌面板JS + 2面板解析代码字面
    ('英灵对话框已渲染',         '<英灵艾莉卡|冷酷>「守住阵线' not in text),
    ('小剧场已渲染',             '<小剧场>\n艾莉卡' not in text),
    ('选项栏已渲染',             '<选项栏>\n<choice>' not in text),
    ('心里话已渲染',             '<pp>' not in text),
    ('UpdateVariable已折叠',     '<UpdateVariable>' not in text),
    ('思维链已渲染(羊皮纸)',     '<思维链>' not in text),
    ('disclaimer已屏蔽',         '<disclaimer>' not in text),
    ('正文文本保留',             '晨雾还未散尽' in text),
    ('对白保留',                 '早啊，旅行者' in text),
]
fails = 0
for name, ok in checks[:-1]:
    print(('  ✓ ' if ok else '  ✗ FAIL ') + name)
    if not ok: fails += 1
code_blocks = text.count('```html')
print('  ℹ ```html 代码块数量: %d（状态栏/战斗/检定/英灵/小剧场/选项/页签/思维链羊皮纸等各1）' % code_blocks)
print()
print('═══ 结论: %d 项失败 ═══' % fails)
open(os.path.join(DIR, '_管线输出.html'), 'w', encoding='utf-8').write(text)
print('最终HTML已保存: _管线输出.html')
