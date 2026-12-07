# -*- coding: utf-8 -*-
"""
把 tavern_sync bundle 产出的 伊瑟利亚大陆.json.png（JSON 内容）写入
成品卡 伊瑟利亚大陆3.9.png 的 chara 与 ccv3 两个 tEXt 块（双格式同步替换），
图像数据（IHDR/IDAT/IEND）保持原样不动。

用法（先 bundle 再运行本脚本）:
    node tavern_sync.mjs bundle 伊瑟利亚大陆
    python 打包PNG卡.py
"""
import base64
import json
import os
import struct
import sys
import zlib

DIR = os.path.dirname(os.path.abspath(__file__))
JSON_PNG = os.path.join(DIR, "伊瑟利亚大陆.json.png")
TARGET = os.path.join(DIR, "伊瑟利亚大陆3.9.png")


def read_chunks(path):
    with open(path, "rb") as f:
        data = f.read()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        sys.exit(f"{path} 不是 PNG 文件")
    chunks, pos = [], 8
    while pos < len(data):
        length = struct.unpack(">I", data[pos:pos + 4])[0]
        ctype = data[pos + 4:pos + 8]
        cdata = data[pos + 8:pos + 8 + length]
        chunks.append([ctype, cdata])
        if ctype == b"IEND":
            break
        pos += 12 + length
    return chunks


def write_chunks(path, chunks):
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        for ctype, cdata in chunks:
            f.write(struct.pack(">I", len(cdata)))
            f.write(ctype)
            f.write(cdata)
            f.write(struct.pack(">I", zlib.crc32(ctype + cdata) & 0xFFFFFFFF))


def main():
    card_json = open(JSON_PNG, "rb").read()
    card = json.loads(card_json)
    data = card.get("data", card)
    scripts = data.get("extensions", {}).get("tavern_helper", {}).get("scripts", [])
    regexes = data.get("extensions", {}).get("regex_scripts", [])
    script_names = {s.get("name") for s in scripts}
    regex_names = {r.get("scriptName") for r in regexes}
    # 防回退护栏：禁止陈旧 3.7 底包意外覆盖 3.9 精简架构
    forbidden_scripts = {"桥接脚本", "意图预判注入器"} & script_names
    if forbidden_scripts or "叙事减负自动化脚本" not in script_names or "英灵与魔王对话框·统一" not in regex_names:
        sys.exit(
            f"[防回退护栏拦截] 检测到待打包 JSON 疑似陈旧 3.7 工程产物！"
            f" 禁用脚本={sorted(forbidden_scripts)} | 含叙事减负={'叙事减负自动化脚本' in script_names} | "
            f"含英灵统一对话={'英灵与魔王对话框·统一' in regex_names}。已中止写入以防覆盖 3.9 成品卡！"
        )
    print(f"新卡数据: {data.get('name')} v{data.get('character_version')} | "
          f"脚本 {len(scripts)} 个 | 正则 {len(regexes)} 条 | 世界书 {len(data.get('character_book', {}).get('entries', []))} 条")

    chunks = read_chunks(TARGET)  # 原位读取成品卡，保留其图像数据
    b64 = base64.b64encode(card_json)
    replaced = set()
    for chunk in chunks:
        if chunk[0] == b"tEXt":
            kw = chunk[1].split(b"\x00", 1)[0]
            if kw in (b"chara", b"ccv3"):
                chunk[1] = kw + b"\x00" + b64
                replaced.add(kw)
    for kw in (b"chara", b"ccv3"):
        if kw not in replaced:
            # 缺哪个补哪个（置于 IEND 之前）
            chunks.insert(-1, [b"tEXt", kw + b"\x00" + b64])

    tmp = TARGET + ".tmp"
    write_chunks(tmp, chunks)
    os.replace(tmp, TARGET)
    os.remove(JSON_PNG)
    print(f"已生成 {TARGET}（{os.path.getsize(TARGET)} 字节），"
          f"替换块: {sorted(k.decode() for k in replaced)}，已删除中间产物 {os.path.basename(JSON_PNG)}")


if __name__ == "__main__":
    main()
