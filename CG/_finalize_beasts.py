# -*- coding: utf-8 -*-
"""图鉴上线：①16头像转jpg传iseria-avatars/beasts/ ②面板词典换正式16条 ③烤卡
（跑在 _gen_beasts.py 完成之后）
"""
import json, io, sys, os, shutil, subprocess, base64, struct, zlib, time
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

CG = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\CG'
REPO = r'G:\酒馆\iseria-avatars'
PANEL = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\界面\NPC·敌人面板.md'
CARD = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆3.7.png'

FINAL_DICT = """        var BEAST_AVATARS = [
            // [文件名, 关键词…]（长关键词优先匹配，命中任一即使用）
            ['direwolf.png', '魔狼', '恐狼', '影狼', '血狼'],
            ['wolf.png', '狼'],
            ['bear.png', '熊'],
            ['tiger.png', '虎'],
            ['leopard.png', '豹'],
            ['boar.png', '野猪', '獠猪', '豕'],
            ['serpent.png', '巨蛇', '大蛇', '蛇'],
            ['centipede.png', '蜈蚣', '百足'],
            ['spider.png', '蜘蛛', '蛛'],
            ['lizard.png', '蜥'],
            ['eagle.png', '鹰', '隼', '鹫'],
            ['goblin.png', '哥布林', '地精'],
            ['skeleton.png', '骷髅', '骸骨', '白骨'],
            ['undead.png', '亡灵', '亡魂', '尸妖'],
            ['ghost.png', '幽灵', '幽魂', '怨灵', '鬼魂'],
            ['slime.png', '史莱姆', '软泥', '粘液怪'],
        ];"""

# ── 1) 转 jpg + 传仓 ──
src = os.path.join(CG, 'beasts')
dstrepo = os.path.join(REPO, 'beasts')
os.makedirs(dstrepo, exist_ok=True)
from PIL import Image
names = ['wolf', 'direwolf', 'bear', 'tiger', 'leopard', 'boar', 'serpent', 'centipede',
         'spider', 'lizard', 'eagle', 'goblin', 'skeleton', 'undead', 'ghost', 'slime']
ok = 0
for n in names:
    p = os.path.join(src, n + '.png')
    if not os.path.exists(p):
        print(f'✗ 缺图: {n}'); continue
    im = Image.open(p).convert('RGB')
    out = os.path.join(dstrepo, n + '.jpg')
    im.save(out, 'JPEG', quality=88, optimize=True)
    ok += 1
print(f'转jpg完成: {ok}/16 → {dstrepo}')

# ── 2) 面板词典换正式条目 ──
t = open(PANEL, encoding='utf-8').read()
old_dict = """        var BEAST_AVATARS = [
            // [文件名, 关键词…]（长关键词优先匹配，命中任一即使用；数值上限见世界书）
            ['wolf_a.png', '灰狼'],
            ['wolf_b.png', '银鬃狼'],
            ['wolf_c.png', '魔狼'],
        ];"""
assert old_dict in t, '词典锚点未找到'
t = t.replace(old_dict, FINAL_DICT)
open(PANEL, 'w', encoding='utf-8', newline='\n').write(t)
print('面板词典已换为正式 16 条')

# ── 3) 图床仓提交 ──
r = subprocess.run(['git', 'add', 'beasts/'], cwd=REPO, capture_output=True, text=True)
r = subprocess.run(['git', 'commit', '-m', 'Add 16 beast bestiary avatars (D&D monster manual style, D1 neutral bg)'],
                   cwd=REPO, capture_output=True, text=True)
print('commit:', (r.stdout or r.stderr).strip()[:120])
print('（推送由外层 shell 处理）')

# ── 4) 烤卡（bundle + 外科补丁）──
r = subprocess.run(['node', 'tavern_sync.mjs', 'bundle', '伊瑟利亚大陆'],
                   cwd=r'G:\酒馆\编写模板', capture_output=True, text=True)
print('bundle:', (r.stdout or r.stderr).strip().splitlines()[-1][:100])
CARD_JSON = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆.json.png'
card_json = open(CARD_JSON, 'rb').read()
card = json.loads(card_json)
d = card.get('data', card)
sc = [x for x in d['extensions']['regex_scripts'] if x.get('scriptName') == 'NPC/敌人面板'][0]['replaceString']
assert 'direwolf.png' in sc and 'slime.png' in sc, '词典未进卡!'
print('卡内词典验证 ✓')
old = subprocess.run(['git', 'cat-file', '-p', f'HEAD:伊瑟利亚大陆3.7.png'],
                     cwd=r'G:\酒馆\编写模板\src\伊瑟利亚大陆', capture_output=True).stdout
chunks, pos = [], 8
while pos < len(old):
    L = struct.unpack('>I', old[pos:pos+4])[0]
    tt = old[pos+4:pos+8]; cdata = old[pos+8:pos+8+L]
    chunks.append([tt, cdata])
    if tt == b'IEND': break
    pos += 12 + L
b64 = base64.b64encode(card_json)
rep = {'chara': 0, 'ccv3': 0}
for ch in chunks:
    if ch[0] == b'tEXt':
        kw = ch[1].split(b'\x00', 1)[0].decode('latin1')
        if kw in ('chara', 'ccv3'):
            ch[1] = kw.encode('latin1') + b'\x00' + b64
            rep[kw] += 1
assert rep == {'chara': 1, 'ccv3': 1}, rep
tmp = CARD + '.tmp'
with open(tmp, 'wb') as f:
    f.write(b'\x89PNG\r\n\x1a\n')
    for tt, cdata in chunks:
        f.write(struct.pack('>I', len(cdata))); f.write(tt); f.write(cdata)
        f.write(struct.pack('>I', zlib.crc32(tt + cdata) & 0xFFFFFFFF))
os.replace(tmp, CARD)
os.remove(CARD_JSON)
print(f'烤卡完成: {os.path.getsize(CARD)} 字节')
shutil.copy2(CARD, r'G:\酒馆\编写模板\src\伊瑟利亚大陆\部署物\伊瑟利亚大陆3.7.png')
print('部署物已更新')
