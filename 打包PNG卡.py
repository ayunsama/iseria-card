# -*- coding: utf-8 -*-
"""
把 tavern_sync bundle 产出的 伊瑟利亚大陆.json.png（纯 JSON 内容）
嵌入 伊瑟利亚大陆3.4.png 的 chara tEXt 块，生成真正的 PNG 图片卡成品。

用法（先 bundle 再运行本脚本）:
    node tavern_sync.mjs bundle 伊瑟利亚大陆
    python 打包PNG卡.py

行为:
    1. 读取 伊瑟利亚大陆.json.png 的 JSON 作为新卡数据
    2. 复用 伊瑟利亚大陆3.4.png 的原图像数据，仅替换 chara 块
    3. 覆盖写回 伊瑟利亚大陆3.4.png，删除中间产物 伊瑟利亚大陆.json.png
"""
import base64
import json
import os
import struct
import sys
import zlib

DIR = os.path.dirname(os.path.abspath(__file__))
JSON_PNG = os.path.join(DIR, "伊瑟利亚大陆.json.png")
BASE_IMAGE = os.path.join(DIR, "卡面底图.png")   # 复用底图图像数据（原图不动）
TARGET = os.path.join(DIR, "伊瑟利亚大陆3.6.png")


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
    print(f"新卡数据: {data.get('name')} v{data.get('character_version')} | "
          f"脚本 {len(scripts)} 个 | 世界书 {len(data.get('character_book', {}).get('entries', []))} 条")

    chunks = read_chunks(BASE_IMAGE)
    replaced = False
    for chunk in chunks:
        if chunk[0] == b"tEXt" and chunk[1].startswith(b"chara\x00"):
            chunk[1] = b"chara\x00" + base64.b64encode(card_json)
            replaced = True
    if not replaced:
        # 无 chara 块则追加一个（置于 IEND 之前）
        chunks.insert(-1, [b"tEXt", b"chara\x00" + base64.b64encode(card_json)])

    tmp = TARGET + ".tmp"
    write_chunks(tmp, chunks)
    os.replace(tmp, TARGET)
    os.remove(JSON_PNG)
    print(f"已生成 {TARGET}（{os.path.getsize(TARGET)} 字节），已删除中间产物 {os.path.basename(JSON_PNG)}")


if __name__ == "__main__":
    main()
