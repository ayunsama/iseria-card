# -*- coding: utf-8 -*-
"""魔物化图鉴收尾：转jpg覆盖 → 提交 → （外层推送）→ CDN purge + 验证"""
import io, sys, os, subprocess, time, urllib.request
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from PIL import Image

CG = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\CG'
REPO = r'G:\酒馆\iseria-avatars'
NAMES = ['wolf', 'bear', 'tiger', 'leopard', 'serpent', 'spider', 'goblin', 'ghost', 'lizard']

# 1) 转jpg覆盖
for n in NAMES:
    p = os.path.join(CG, 'beasts', n + '.png')
    im = Image.open(p).convert('RGB')
    im.save(os.path.join(REPO, 'beasts', n + '.jpg'), 'JPEG', quality=88, optimize=True)
print('转jpg覆盖完成: 9/9')

# 2) 提交
r = subprocess.run(['git', 'add', 'beasts/'], cwd=REPO, capture_output=True, text=True)
r = subprocess.run(['git', 'commit', '-m', 'Rework 9 beast avatars into fantasy monsters per worldbook (iron-fur wolf / swollen giant bear / mana tiger / shadow panther / colossal serpent / mana spider / wildland goblin / whispering shade / stone-skin lizard)'],
                   cwd=REPO, capture_output=True, text=True)
print('commit:', (r.stdout or r.stderr).strip().splitlines()[0][:110] if (r.stdout or r.stderr) else '?')

# 3) 全量总览（16张新组合）
from PIL import ImageDraw, ImageFont
ALL = ['wolf','direwolf','bear','tiger','leopard','boar','serpent','centipede','spider','lizard','eagle','goblin','skeleton','undead','ghost','slime']
CN = {'wolf':'铁毛狼','direwolf':'魔狼','bear':'膨胀巨熊','tiger':'魔力幽焰虎','leopard':'影豹','boar':'野猪','serpent':'纯巨蛇','centipede':'蜈蚣','spider':'魔力晶纹蛛','lizard':'岩皮蜥','eagle':'鹰','goblin':'野地域精','skeleton':'骷髅','undead':'亡灵','ghost':'低语影','slime':'史莱姆'}
TW, TH, LBL, pad, COLS = 320, 320, 36, 6, 8
canvas = Image.new('RGB', (TW*COLS+pad*(COLS+1), (TH+LBL)*2+pad*3), (24,24,28))
draw = ImageDraw.Draw(canvas)
try: font = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 20)
except: font = ImageFont.load_default()
for i, n in enumerate(ALL):
    f = os.path.join(CG, 'beasts', n + '.png')
    if not os.path.exists(f): continue
    im = Image.open(f).convert('RGB').resize((TW, TH))
    r2, c2 = divmod(i, COLS)
    x, y = pad+c2*(TW+pad), pad+r2*(TH+LBL+pad)
    draw.text((x+6, y+6), CN[n], fill=(240,220,160), font=font)
    canvas.paste(im, (x, y+LBL))
canvas.save(os.path.join(CG, 'beasts', '图鉴16种总览_魔物化版.png'))
print('→ CG/beasts/图鉴16种总览_魔物化版.png')

# 4) CDN purge（等外层推送完成后由外壳触发；此处先给出提示）
print('待外层推送成功后执行 purge')
