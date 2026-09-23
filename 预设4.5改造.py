# -*- coding: utf-8 -*-
"""
伊瑟利亚专属预设 4.5 改造脚本（2026-09-17）
基线: 伊瑟利亚专属预设4.3 (2).json（实为 4.4 内容, ST 导出版）
铁律: prompt_order 保持双 character_id (100000+100001) 结构, 只做条目级追加/删除, 绝不重建

改动清单:
  1. 删除尾部「💭 心声与语言隔阂」条目 (prompts + 双 cid order 引用)
  2. 删除 order 中悬空引用 identifier 4ec8a3fd-a64f-475d-a555-f592fcc9e1e7 (指向已删条目)
  3. 修正既有 6 条 NSFW 文风条目的注入字段: (1,无,900) → (relative, depth4, order100) 与主流开关条目一致
  4. 新增 8 条 NSFW 文风条目 (默认关闭): 女性支配/百合/男男/后宫/触手异种/露出/调教/自慰
  5. 思维链改预填充:
     - 新增尾部 assistant 条目「🧠思维链·预填充」content=<思维链>\n【时空】, 双 cid order 末尾启用
     - assistant_prefill 参数清空 (避免支持预填充的后端出现双重开头拼接)
     - 🟠历史记录/规则结束 与 🧠COT 载体要求 各补一句预填充续写说明
输出: 伊瑟利亚专属预设4.5.json (indent=2, ensure_ascii=False, 与原文件格式一致)
"""
import json, uuid, shutil, sys

SRC = '伊瑟利亚专属预设4.3 (2).json'
DST = '伊瑟利亚专属预设4.5.json'
BAK = '伊瑟利亚专属预设4.5改造前备份.json'

shutil.copyfile(SRC, BAK)
with open(SRC, encoding='utf-8') as f:
    p = json.load(f)

prompts = p['prompts']
orders = {b['character_id']: b['order'] for b in p['prompt_order']}
assert set(orders.keys()) == {100000, 100001}, f'prompt_order cid 异常: {list(orders.keys())}'

# ---------- 1+2. 删心声条目 + 悬空引用 ----------
XINSHENG = '438c7065-a5d1-48e0-a347-a0223b30c8f4'  # 从下方自动确认
xinsheng_ids = [pr['identifier'] for pr in prompts if pr.get('name') == '💭 心声与语言隔阂']
assert len(xinsheng_ids) == 1, xinsheng_ids
XINSHENG = xinsheng_ids[0]
ORPHAN = '4ec8a3fd-a64f-475d-a555-f592fcc9e1e7'

prompts[:] = [pr for pr in prompts if pr['identifier'] != XINSHENG]
removed_order = 0
for cid, order in orders.items():
    before = len(order)
    order[:] = [o for o in order if o['identifier'] not in (XINSHENG, ORPHAN)]
    removed_order += before - len(order)
print(f'[1] 删心声 {XINSHENG[:8]} + 悬空引用: order 共移除 {removed_order} 处 (预期 4: 双cid×2)')

# ---------- 3. 修正既有 6 条 NSFW 文风字段 ----------
nsfw_prefix = '🌶 文风·'
fixed = 0
for pr in prompts:
    if pr.get('name', '').startswith(nsfw_prefix):
        pr['injection_position'] = 0
        pr['injection_depth'] = 4
        pr['injection_order'] = 100
        pr['role'] = 'system'
        fixed += 1
print(f'[2] 修正既有 NSFW 文风字段: {fixed} 条 (预期 6)')

# ---------- 4. 新增 8 条 NSFW 文风 ----------
NEW_STYLES = [
    ('女性支配（女王主导流）',
     '【🌶 文风·女性支配】亲密场景由女性掌握主导权，节奏、姿势、语言皆由她发起与支配：\n'
     '- 权力结构：她俯视、他承接——骑乘、按头、束缚、命令式语句贯穿全程；被支配方以被使用、被玩弄的姿态呈现，禁止反客为主。\n'
     '- 特写镜头化：她居高临下的眼神、指尖挑起下巴、缓缓解开的纽扣、跨坐时裙摆垂落的阴影——支配感由细节堆出。\n'
     '- 语言：女王式调笑与命令（"跪好""不许动"），带轻蔑与掌控欲交织的怜悯，羞辱与奖励交替使用。\n'
     '- 节奏：以"她定速、对方跟随"为铁律，高潮由她单方面决定，被支配方允许先被榨到失态。'),
    ('百合（女性相悦流）',
     '【🌶 文风·百合】亲密场景发生在女性之间，以柔软、对等、镜像般的相互探索为基调：\n'
     '- 身体书写：关注同质身体间的共鸣——相同的肌肤触感、体温叠加、发丝交缠、互为镜子的表情。\n'
     '- 互动方式：以爱抚、亲吻、手指与唇舌的探索为主，强调"懂得彼此身体"的默契，无插入式框架时也要写出完整的高潮层次。\n'
     '- 语言：低语、呢喃、羞涩与大胆交替，称呼亲昵（名字、姐姐、小坏蛋等私语化称呼）。\n'
     '- 节奏：慢热铺垫，情绪与情欲同步升温，情感浓度不低于肉体浓度。'),
    ('男男（男性相恋流）',
     '【🌶 文风·男男】亲密场景发生在男性之间，以力量感与张力的拉锯为核心：\n'
     '- 身体书写：肌肉的碰撞与汗水的滑腻、骨架与力气的差距、喉结与脊背的线条特写。\n'
     '- 互动方式：攻守位置须与角色性格一致，前戏充分（松弛的过程写实展开），疼痛与快感交织的过渡要有层次。\n'
     '- 语言：克制寡言型的压抑喘息或放荡型的浪语皆可，但须贴合人设，禁止刻板的腔调模板。\n'
     '- 节奏：对抗与臣服的张力贯穿全程，肢体角力本身就是前戏。'),
    ('后宫（多人群像流）',
     '【🌶 文风·后宫】亲密场景涉及三人及以上，以群像调度与不冷落任何一人为核心：\n'
     '- 视角调度：镜头在参与者之间轮切，每人至少一次独立特写（表情/反应/声音），禁止把次要参与者写成背景板。\n'
     '- 互动网络：交织描写——同时进行的多组接触、互相观看引发的羞耻与兴奋、被冷落者主动加入的嫉妒与争宠。\n'
     '- 语言：多人声轨叠加（此起彼伏的娇喘、互相的对话与吃醋），以对话区分声线。\n'
     '- 节奏：如指挥乐队般轮流推高，总高潮前每人至少各有一次小高潮，收尾照顾全员。'),
    ('触手异种（非人侵入流）',
     '【🌶 文风·触手异种】亲密场景涉及非人生物（触手、魔物、异形等），以异物感与失控为核心：\n'
     '- 异物书写：滑腻的表皮、缠绕的束缚感、违反人体工学的侵入方式、体温差异（过冷或过热）——"这不是人类"的陌生感贯穿始终。\n'
     '- 互动方式：多肢同时刺激（束缚、撑开、多点同时侵犯）、黏液的分泌与灌注、腹部隆起等夸张化描写。\n'
     '- 语言：以承受者视角的心理活动与失语般的喘息为主，语言系统可以逐渐崩坏。\n'
     '- 节奏：挣扎→力竭→沉沦三段推进，允许极限状态（失神、持续高潮、意识模糊）。'),
    ('露出（羞耻暴露流）',
     '【🌶 文风·露出】亲密场景以"可能被看见"的羞耻感为核心引擎：\n'
     '- 环境张力：公共场所、有路人经过、隔着一道门、能被远处望见的窗边——环境暴露度要在描写中持续提醒。\n'
     '- 内心书写：羞耻与快感成正比——"被看见"的恐惧如何转化为更强烈的刺激，脸红、夹腿、遮掩动作与身体的自然反应之间的拉扯。\n'
     '- 互动方式：隔衣的爱抚、低声的命令（"别出声""把手放开"）、事后穿着凌乱地面对他人。\n'
     '- 节奏：遮掩与暴露交替升级，可以真的被发现作为最高潮点。'),
    ('调教（驯服开发流）',
     '【🌶 文风·调教】亲密场景以系统性驯服与身体开发为主线，是一场跨越多轮的"课程"：\n'
     '- 契约感：安全词、奖惩规则、进度标记（今天教会了什么）——调教是有计划的，不是临时起意。\n'
     '- 身体开发：从抗拒到敏感化的过程写实展开（曾经无感的部位被训练成弱点），道具（项圈、震动棒、冰块等）的使用要有教学步骤。\n'
     '- 语言：指令简短、要求复诵（"说谢谢"）、羞耻的问答，被调教者的自尊逐步瓦解。\n'
     '- 节奏：每次推进一小步，留下的"后遗症"（走路时的异物感、条件反射式的脸红）要延续到日常场景。'),
    ('自慰（独自沉浸流）',
     '【🌶 文风·自慰】亲密场景为角色独自完成的私密演出，以内心活动与想象为核心：\n'
     '- 视角锁定：全程聚焦一人，环境（深夜、浴室、被窝）的私密感与安全感先行铺垫。\n'
     '- 心理书写：幻想的对象与情节、自我羞耻与快感的拉锯、事后的空虚或满足——内心戏占比高于动作。\n'
     '- 动作书写：手指、衣物摩擦、器具、水流的触感细节化，节奏由缓到急再到失序。\n'
     '- 衔接：自慰后的状态（潮红、腿软、心虚）要影响其与下一个场景对象的互动。'),
]

existing_names = {pr.get('name') for pr in prompts}
new_ids = []
for suffix, content in NEW_STYLES:
    name = f'🌶 文风·{suffix}'
    assert name not in existing_names, f'已存在: {name}'
    pid = str(uuid.uuid4())
    new_ids.append(pid)
    prompts.append({
        'identifier': pid,
        'name': name,
        'system_prompt': False,
        'role': 'system',
        'content': content,
        'injection_position': 0,
        'injection_depth': 4,
        'injection_order': 100,
        'forbid_overrides': False,
        'marker': False,
    })
# 追加到双 cid order 末尾, 默认关闭 (追加在预填充之前)
for cid, order in orders.items():
    for pid in new_ids:
        order.append({'identifier': pid, 'enabled': False})
print(f'[3] 新增 NSFW 文风 {len(new_ids)} 条, 已追加至双 cid order')

# ---------- 5. 思维链预填充 ----------
PREFILL_ID = str(uuid.uuid4())
PREFILL_CONTENT = '<思维链>\n【时空】'
prompts.append({
    'identifier': PREFILL_ID,
    'name': '🧠思维链·预填充',
    'system_prompt': False,
    'role': 'assistant',
    'content': PREFILL_CONTENT,
    'injection_position': 0,
    'injection_depth': 4,
    'injection_order': 100,
    'forbid_overrides': False,
    'marker': False,
})
for cid, order in orders.items():
    order.append({'identifier': PREFILL_ID, 'enabled': True})
p['assistant_prefill'] = ''
print(f'[4] 预填充条目 {PREFILL_ID[:8]} 已追加至双 cid order 末尾并启用; assistant_prefill 已清空')

# ---------- 6. 锚点条目补预填充说明 ----------
ANCHOR = 'a63d3407-2715-4a5d'  # 🟠历史记录/规则结束
for pr in prompts:
    if pr['identifier'].startswith('a63d3407') and pr.get('name') == '🟠历史记录/规则结束':
        add = ('\n\n**预填充已生效：本轮回复的开头已预置 `<思维链>` 与【时空】行头，请直接从其后续写'
               '（先补全 时期/时间/地点），禁止重复输出已预置的文本**')
        if '预填充已生效' not in pr['content']:
            pr['content'] += add
        print('[5] 🟠历史记录/规则结束 已补预填充续写说明')
        break
else:
    sys.exit('未找到 🟠历史记录/规则结束')

COT_ANCHOR = '【输出载体硬性要求】思维链必须以 <思维链>...</思维链> 标签写在回复文本的最开头'
for pr in prompts:
    if pr.get('name') == '🧠COT' and COT_ANCHOR in pr.get('content', ''):
        add = '（当前回复开头已由预填充给出 `<思维链>` 与【时空】行头，直接续写即可，禁止重复输出已预置文本）'
        if '预填充' not in pr['content']:
            pr['content'] = pr['content'].replace(
                COT_ANCHOR,
                COT_ANCHOR + add,
            )
        print('[6] 🧠COT 载体要求 已补预填充续写说明')
        break
else:
    sys.exit('未找到 🧠COT 载体要求锚点')

# ---------- 校验 ----------
def check():
    ids_prompt = {pr['identifier'] for pr in prompts}
    assert len(ids_prompt) == len(prompts), 'prompts 有重复 identifier'
    for cid, order in orders.items():
        oid = [o['identifier'] for o in order]
        dangling = [i for i in oid if i not in ids_prompt]
        assert not dangling, f'cid{cid} 仍有悬空引用: {dangling}'
        assert oid[-1] == PREFILL_ID, f'cid{cid} 最后一条不是预填充'
    assert p['assistant_prefill'] == ''
    names = {pr['identifier']: pr.get('name', '') for pr in prompts}
    nsfw_en = sum(1 for pr in prompts if pr.get('name', '').startswith(nsfw_prefix))
    print(f'[校验] prompts={len(prompts)}, order: cid100000={len(orders[100000])}, '
          f'cid100001={len(orders[100001])}, NSFW文风共{nsfw_en}条, 尾条={names[orders[100001][-1]["identifier"]]}')

check()

with open(DST, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(p, f, ensure_ascii=False, indent=2)
print(f'[完成] 已写出 {DST}, 备份在 {BAK}')
