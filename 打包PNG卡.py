# -*- coding: utf-8 -*-
"""
把 tavern_sync bundle 产出的 伊瑟利亚大陆.json.png（JSON 内容）写入
成品卡 伊瑟利亚大陆3.9.png 的 chara 与 ccv3 两个 tEXt 块（双格式同步替换），
图像数据（IHDR/IDAT/IEND）保持原样不动。

硬性标准：写入前强制执行 `node 校验3.9成品卡.mjs` 全部 6 项门禁校验，
任何一项不通过直接拦截中止，绝不允许坏包覆盖成品卡。

用法（先 bundle 再运行本脚本）:
    node tavern_sync.mjs bundle 伊瑟利亚大陆
    python 打包PNG卡.py
"""
import base64
import gzip
import json
import os
import shutil
import struct
import subprocess
import sys
import zlib

DIR = os.path.dirname(os.path.abspath(__file__))
JSON_PNG = os.path.join(DIR, "伊瑟利亚大陆.json.png")
TARGET = os.path.join(DIR, "伊瑟利亚大陆3.9.png")
DEPLOY_PNG = os.path.join(DIR, "部署物", "伊瑟利亚大陆3.9.png")
DEPLOY_JSON = os.path.join(DIR, "部署物", "伊瑟利亚3.9.json")
VALIDATOR = os.path.join(DIR, "校验3.9成品卡.mjs")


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
    if not os.path.exists(JSON_PNG):
        sys.exit(f"未找到中间产物 {JSON_PNG}，请先执行: node tavern_sync.mjs bundle 伊瑟利亚大陆")

    card_json = open(JSON_PNG, "rb").read()
    card = json.loads(card_json)
    data = card.get("data", card)
    scripts = data.get("extensions", {}).get("tavern_helper", {}).get("scripts", [])
    regexes = data.get("extensions", {}).get("regex_scripts", [])
    print(f"待写入卡数据: {data.get('name')} v{data.get('character_version')} | "
          f"脚本 {len(scripts)} 个 | 正则 {len(regexes)} 条 | 世界书 {len(data.get('character_book', {}).get('entries', []))} 条")

    # 固定配套开局页，保留外链作为旧 WebView 的回退。
    opening_path = os.path.join(DIR, "..", "..", "iseria-ui-clone", "开局.html")
    with open(opening_path, "rb") as source:
        opening = source.read()
    if b"collectCompanionDraft" not in opening:
        sys.exit("开局页缺少伙伴存档支持，请检查 iseria-ui-clone 版本")
    loader = next(r for r in regexes if r["scriptName"] == "开局")
    marker = "__ISERIA_OPENING_GZIP__"
    if loader["replaceString"].count(marker) != 1:
        sys.exit("开局页内嵌标记不匹配")
    encoded = base64.b64encode(gzip.compress(opening, mtime=0)).decode("ascii")
    loader["replaceString"] = loader["replaceString"].replace(marker, encoded)

    # 复用独立面板原件。编码后写入正文，避免嵌套代码围栏及正则捕获组二次替换。
    story = next(r for r in regexes if r["scriptName"].startswith("正文美化·统一"))
    for key, name in [("NPC", "NPC/敌人面板"), ("BATTLE", "战斗结算面板")]:
        panel = next(r["replaceString"] for r in regexes if r["scriptName"] == name)
        html = panel.strip().removeprefix("```html").removesuffix("```").strip()
        token = "__IZ_" + key + "_HTML__"
        assert story["replaceString"].count(token) == 1 and "$1" in html
        story["replaceString"] = story["replaceString"].replace(token, base64.b64encode(html.encode()).decode())

    chunks = read_chunks(TARGET)  # 原位读取成品卡，保留其图像数据
    compact_json = json.dumps(card, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    b64 = base64.b64encode(compact_json)
    replaced = set()
    for chunk in chunks:
        if chunk[0] == b"tEXt":
            kw = chunk[1].split(b"\x00", 1)[0]
            if kw in (b"chara", b"ccv3"):
                chunk[1] = kw + b"\x00" + b64
                replaced.add(kw)
    for kw in (b"chara", b"ccv3"):
        if kw not in replaced:
            chunks.insert(-1, [b"tEXt", kw + b"\x00" + b64])

    tmp = TARGET + ".tmp"
    write_chunks(tmp, chunks)

    # 强制执行 6 项硬性门禁校验 + 与现有成品卡 Diff 对比
    if not os.path.exists(VALIDATOR):
        os.remove(tmp)
        sys.exit(f"[强制门禁中止] 缺少校验脚本: {VALIDATOR}")
    ret = subprocess.run(["node", VALIDATOR, tmp, "--compare", TARGET])
    if ret.returncode != 0:
        os.remove(tmp)
        sys.exit("[强制门禁拦截] 校验未通过，已销毁临时文件，原成品卡未被修改！")

    os.replace(tmp, TARGET)
    os.remove(JSON_PNG)
    print(f"已通过门禁并生成 {TARGET}（{os.path.getsize(TARGET)} 字节），"
          f"已删除中间产物 {os.path.basename(JSON_PNG)}")


if __name__ == "__main__":
    main()
