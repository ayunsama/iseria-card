# -*- coding: utf-8 -*-
"""外科补丁：把「魔王·奥姆尼斯」条目补进用户卡（3.5/3.42），其余内容与底图不动"""
import struct, json, base64, zlib, os, shutil, datetime

SRC_JSON = r'G:\酒馆\编写模板\src\伊瑟利亚大陆\伊瑟利亚大陆.json.png'
CARDS = [
    r'G:\酒馆\SillyTavern\data\default-user\characters\伊瑟利亚大陆3.5.png',
    r'G:\酒馆\SillyTavern\data\default-user\characters\伊瑟利亚大陆3.42.png',
]

# ── 1. 从我们构建的卡里取出该条目（character_book 格式）──
bundle = json.loads(open(SRC_JSON, 'rb').read())
bd = bundle.get('data', bundle)
entries_src = bd.get('character_book', {}).get('entries', [])
target = None
for e in entries_src:
    if (e.get('comment') or e.get('name') or '') == '魔王·奥姆尼斯' or '魔王_omnis' in str(e.get('content', ''))[:200]:
        target = e
        break
assert target, '源卡中未找到魔王·奥姆尼斯条目'
print('源条目: id=', target.get('id'), '| keys=', target.get('keys'), '| content长度=', len(target.get('content', '')))
new_id = max([e.get('id', 0) for e in entries_src] + [0])
print('源卡 max entry id:', new_id)

def read_png_chunks(path):
    data = open(path, 'rb').read()
    assert data[:8] == b'\x89PNG\r\n\x1a\n', path
    chunks, pos = [], 8
    while pos < len(data):
        ln = struct.unpack('>I', data[pos:pos+4])[0]
        ctype = data[pos+4:pos+8]
        cdata = data[pos+8:pos+8+ln]
        chunks.append([ctype, cdata])
        if ctype == b'IEND':
            break
        pos += 12 + ln
    return chunks

def write_png(path, chunks):
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        for ctype, cdata in chunks:
            f.write(struct.pack('>I', len(cdata)))
            f.write(ctype)
            f.write(cdata)
            f.write(struct.pack('>I', zlib.crc32(ctype + cdata) & 0xFFFFFFFF))

for card_path in CARDS:
    print()
    print('═══', os.path.basename(card_path), '═══')
    chunks = read_png_chunks(card_path)
    for ch in chunks:
        if ch[0] != b'tEXt' or not ch[1].startswith(b'chara\0'):
            continue
        card = json.loads(base64.b64decode(ch[1][6:]))
        d = card.setdefault('data', card)
        book = d.setdefault('character_book', {})
        ents = book.setdefault('entries', [])
        # 已有检查
        exist = [e for e in ents if (e.get('comment') or e.get('name') or '') == '魔王·奥姆尼斯']
        if exist:
            print('已存在，跳过（', len(exist), '条）')
            break
        # uid 冲突检查
        used_ids = set(e.get('id') for e in ents)
        e_new = json.loads(json.dumps(target))  # deep copy
        if e_new.get('id') in used_ids:
            e_new['id'] = max(used_ids) + 1
            print('uid 24 被占用，改用', e_new['id'])
        ents.append(e_new)
        # 重新编码
        new_json = json.dumps(card, ensure_ascii=False).encode('utf-8')
        ch[1] = b'chara\0' + base64.b64encode(new_json)
        # 备份后写回
        bak = card_path + '.bak-' + datetime.datetime.now().strftime('%m%d%H%M%S')
        shutil.copy2(card_path, bak)
        write_png(card_path, chunks)
        print('已插入条目 id=', e_new.get('id'), '| 条目总数:', len(ents), '| 备份:', os.path.basename(bak))
        print('新文件大小:', os.path.getsize(card_path))
        break

# ── 验证 ──
print()
for card_path in CARDS:
    chunks = read_png_chunks(card_path)
    for ch in chunks:
        if ch[0] == b'tEXt' and ch[1].startswith(b'chara\0'):
            card = json.loads(base64.b64decode(ch[1][6:]))
            d = card.get('data', card)
            ents = d.get('character_book', {}).get('entries', [])
            hit = [e for e in ents if (e.get('comment') or e.get('name') or '') == '魔王·奥姆尼斯']
            print(os.path.basename(card_path), '| 条目总数:', len(ents), '| 奥姆尼斯条目:', len(hit), '| enabled:', hit[0].get('enabled') if hit else '-', '| keys:', hit[0].get('keys') if hit else '-')
            break
