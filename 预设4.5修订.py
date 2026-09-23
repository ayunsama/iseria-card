# -*- coding: utf-8 -*-
"""
伊瑟利亚专属预设 4.5 修订（2026-09-17 第二轮, 按用户反馈）
铁律: 双 cid 结构只做条目级增删/定点插入, 不重建

1. NSFW 文风 14→7: 删 缠绵/百合/男男/触手异种/露出/调教/自慰,
   保留 女性向/男性支配/足控/激烈/侍奉/女性支配/后宫
2. 文风前移: 保留的 7 条 🌶 从组装区尾部移到 📚文风特化 之后 (与文风族同区)
3. 删 ⭕防截断噪声
4. 删 🧠思维链·预填充 (预填充导致思维链无法渲染), assistant_prefill 保持空
5. 🧠COT: 删预填充括注; 删"禁止将其写入内部思考/推理通道"表述 (AI 会误解为不要思考)
6. 🟠历史记录/规则结束: 删预填充补丁行
7. 删 🧠口语化COT（雌小鬼医生） 与 🧠创作COT
8. 新增 🚪全相视角 (setvar::视角 格式, 默认关, 插在 第三人称视角（叙述者） 之后)
"""
import json, uuid, shutil

SRC = '伊瑟利亚专属预设4.5.json'
BAK = '伊瑟利亚专属预设4.5修订前备份.json'

shutil.copyfile(SRC, BAK)
with open(SRC, encoding='utf-8') as f:
    p = json.load(f)

prompts = p['prompts']
orders = {b['character_id']: b['order'] for b in p['prompt_order']}
assert set(orders) == {100000, 100001}

def find_id(name):
    ids = [pr['identifier'] for pr in prompts if pr.get('name') == name]
    assert len(ids) == 1, (name, ids)
    return ids[0]

# ---------- 1+2. NSFW 删 7 留 7 并前移 ----------
KEEP = ['🌶 文风·女性向（氛围与情绪流）', '🌶 文风·男性支配（强势主导流）', '🌶 文风·足控（腿部与足部特写）',
        '🌶 文风·激烈（本能宣泄流）', '🌶 文风·侍奉（口舌与服务流）', '🌶 文风·女性支配（女王主导流）',
        '🌶 文风·后宫（多人群像流）']
DELETE = ['🌶 文风·缠绵（温柔慢热流）', '🌶 文风·百合（女性相悦流）', '🌶 文风·男男（男性相恋流）',
          '🌶 文风·触手异种（非人侵入流）', '🌶 文风·露出（羞耻暴露流）', '🌶 文风·调教（驯服开发流）',
          '🌶 文风·自慰（独自沉浸流）']
all_nsfw = KEEP + DELETE
keep_ids = [find_id(n) for n in KEEP]
delete_ids = [find_id(n) for n in DELETE]
for pr in prompts[:]:
    if pr['identifier'] in delete_ids:
        prompts.remove(pr)
for cid, order in orders.items():
    order[:] = [o for o in order if o['identifier'] not in delete_ids]
# 前移: 从两棵 order 里摘出保留组, 插到锚点之后
for cid, order in orders.items():
    order[:] = [o for o in order if o['identifier'] not in keep_ids]
    if cid == 100001:
        anchor_idx = next(i for i, o in enumerate(order) if o['identifier'] == find_id('📚文风特化（gemini开））'))
    else:
        anchor_idx = 10  # cid100000 无文风族, 放在主占位块之后
    order[anchor_idx + 1:anchor_idx + 1] = [{'identifier': i, 'enabled': False} for i in keep_ids]
print(f'[1] NSFW 删 {len(delete_ids)} 留 {len(keep_ids)} 并前移至文风区')

# ---------- 3+4+7. 删条目 ----------
for name in ['⭕防截断噪声', '🧠思维链·预填充', '🧠口语化COT（雌小鬼医生）', '🧠创作COT']:
    pid = find_id(name)
    prompts[:] = [pr for pr in prompts if pr['identifier'] != pid]
    for order in orders.values():
        order[:] = [o for o in order if o['identifier'] != pid]
    print(f'[删] {name}')

# ---------- 5. 🧠COT 清理 ----------
cot_id = find_id('🧠COT')
cot = next(pr for pr in prompts if pr['identifier'] == cot_id)
c = cot['content']
c = c.replace('（当前回复开头已由预填充给出 `<思维链>` 与【时空】行头，直接续写即可，禁止重复输出已预置文本）', '')
c = c.replace('禁止将其写入内部思考/推理通道，禁止省略', '禁止省略')
while '\n\n\n' in c:
    c = c.replace('\n\n\n', '\n\n')
cot['content'] = c
assert '预填充' not in c and '内部思考' not in c
print('[5] 🧠COT 已清理 (预填充括注 + 内部思考表述)')

# ---------- 6. 历史记录/规则结束 清理 ----------
anchor = next(pr for pr in prompts if pr.get('name') == '🟠历史记录/规则结束')
a = anchor['content']
import re
a = re.sub(r'\n*\*\*预填充已生效：[^*]*\*\*', '', a)
anchor['content'] = a.rstrip() + '\n'
assert '预填充' not in a
print('[6] 🟠历史记录/规则结束 已清理')

# ---------- 8. 新增 🚪全相视角 ----------
QUANXIANG = (
    '{{setvar::视角::\n'
    '  - 全知视角：叙述者如俯瞰世界的观察者，可同时知晓场景内外所有人的言行、内心与环境的细微变化\n'
    '  - 使用第三人称视角，可在任意角色的感知与内心之间自由切换，不受单一视野限制\n'
    '  - 可直接写出任意角色此刻的真实内心（包括未说出口的想法），也可描写不在场角色同时刻的动向\n'
    '  - 允许用一两句短交代同一时间其他地点正在发生的关键事件，服务主线即可，不展开成支线正文\n'
    '  - 禁止借全知之便剧透未来、替角色总结命运或代替角色行动；信息差仍是剧情引擎，角色只按其所知行动\n'
    '  - 读者感受到的是"整个世界同时在运转"，而非锁定在某一个人身上\n'
    '}}\n'
    '\n'
    '{{trim}}'
)
qx_id = str(uuid.uuid4())
prompts.append({
    'identifier': qx_id,
    'name': '🚪全相视角',
    'system_prompt': False,
    'role': 'system',
    'content': QUANXIANG,
    'injection_position': 0,
    'injection_depth': 4,
    'injection_order': 100,
    'forbid_overrides': False,
    'marker': False,
})
for cid, order in orders.items():
    if cid == 100001:
        idx = next(i for i, o in enumerate(order) if o['identifier'] == find_id('🚪第三人称视角（叙述者）'))
        order.insert(idx + 1, {'identifier': qx_id, 'enabled': False})
    else:
        order.insert(11, {'identifier': qx_id, 'enabled': False})
print('[8] 🚪全相视角 已新增 (默认关, 视角族内)')

# ---------- 校验 ----------
names = {pr['identifier']: pr.get('name', '') for pr in prompts}
assert len(names) == len(prompts)
for cid, order in orders.items():
    dangling = [o['identifier'] for o in order if o['identifier'] not in names]
    assert not dangling, (cid, dangling)
# 尾部不应再有 NSFW/预填充/防截断
tail_names = [names[o['identifier']] for o in orders[100001][-3:]]
assert not any('🌶' in n or '预填充' in n or '防截断' in n for n in tail_names), tail_names
assert '🧠思维链·预填充' not in names.values()
assert p['assistant_prefill'] == ''
nsfw = [n for n in names.values() if n.startswith('🌶')]
assert len(nsfw) == 7, nsfw
idx_nsfw = [i for i, o in enumerate(orders[100001]) if names[o['identifier']].startswith('🌶')]
print(f'[校验] prompts={len(prompts)}, cid100000={len(orders[100000])}条, cid100001={len(orders[100001])}条')
print(f'[校验] NSFW 7条位于组装区位置 {idx_nsfw} (紧跟文风族之后)')
print(f'[校验] 组装区尾部3条: {tail_names}')
print(f'[校验] 全相视角位置: {[i for i,o in enumerate(orders[100001]) if o["identifier"]==qx_id]}')

with open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(p, f, ensure_ascii=False, indent=2)
print(f'[完成] 已写回 {SRC} (备份: {BAK})')
