# -*- coding: utf-8 -*-
import json, base64
data = open(r"G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆3.7.png", "rb").read()
pos, card = 8, None
while pos < len(data):
    ln = int.from_bytes(data[pos:pos+4], "big")
    ctype = data[pos+4:pos+8]
    chunk = data[pos+8:pos+8+ln]
    if ctype == b"tEXt" and chunk[:6] == b"chara\x00":
        card = json.loads(base64.b64decode(chunk[6:]).decode("utf-8"))
        break
    if ctype == b"IEND":
        break
    pos += 12 + ln
d = card.get("data", card)
entries = (d.get("character_book") or {}).get("entries", [])
e = next(x for x in entries if "NPC·大将军" in (x.get("comment") or x.get("name") or ""))
c = e.get("content", "")
checks = [
    ("条目存在，长度", str(len(c))),
    ("等阶 史诗", "史诗" in c),
    ("奥义·裂颚灭阵", "奥义·裂颚灭阵" in c),
    ("每场限 1 次", "每场限 1 次" in c),
    ("史诗战技", "史诗战技" in c),
    ("等级 15", "'史诗', 15" in c),
    ("坐骑 裂颚", "裂颚" in c),
]
for k, v in checks:
    print(k, ":", ("✓ " + str(v)) if v is True else v)
