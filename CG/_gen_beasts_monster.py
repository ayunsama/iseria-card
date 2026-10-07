# -*- coding: utf-8 -*-
"""图鉴魔物化重跑 · 9 张（依据《体系·魔兽》条目 + 半拟真商业美术校准）
狼→铁毛狼 / 熊→膨胀巨熊 / 虎→魔力幽焰虎 / 豹→影豹 / 巨蛇→纯巨蛇 / 蜘蛛→魔力晶纹巨蛛
哥布林→野外地精 / 幽灵→低语影 / 蜥蜴→岩皮蜥
输出覆盖 → CG/beasts/{name}.png
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'beasts')
os.makedirs(OUTDIR, exist_ok=True)

BASE_NEG = ("text, watermark, signature, frame, border, parchment, cartoon, chibi, cute, "
            "flat cel shading, anime, 3d render, plastic, blurry, lowres, jpeg artifacts, oversaturated, "
            "underexposed, very dark, multiple creatures, extra limbs, deformed, human body, full body, "
            "realistic wildlife photograph, nature documentary photo, stock photo, plain ordinary animal, "
            "photorealistic animal portrait, zoo photo")

def d1m(subject):
    """D1 构图 + 魔物化 + 半拟真商业美术锚定（对齐骷髅/魔狼/蜈蚣的好评基准）"""
    return ("Dungeons & Dragons monster manual style illustration: " + subject + ". "
            "Semi-realistic stylized fantasy game art, hand-painted commercial illustration with visible brushwork, "
            "between painterly and realistic, an original fantasy monster — NOT a real animal. "
            "Head and shoulders portrait facing the viewer, soft neutral grey studio gradient background with subtle warm light, "
            "subject clearly separated with a crisp readable silhouette, balanced lighting, high detail, "
            "monster bestiary product art, square composition")

BEASTS = [
 ('wolf', "an iron-fur wolf monster: a grey wolf whose fur has hardened into bristling metallic iron-wire strands, "
          "dark silver-steel pelt with sharp spine-like bristles and faint rust at the tips, bared teeth, "
          "lean ferocious predator of a high-mana wilderness"),
 ('bear', "a mana-swollen giant bear monster: an overgrown bear with grotesquely enlarged muscle mass bulging under "
          "cracked plate-like hardened hide, patches of moss and stony growths on its shoulders and back, "
          "heavy scarred fur, small burning amber eyes, terrifying overwhelming mass"),
 ('tiger', "a mana-touched tiger monster: a great fantasy tiger with ghostly cyan flame-like markings flickering along its stripes, "
           "an extra pair of saber fangs, heterochromatic glowing eyes, one amber and one pale green, "
           "muscular beast radiating wild magic"),
 ('leopard', "a shadow panther monster: a black panther that can turn invisible, its body half-dissolving into smoky shadow "
             "at the edges, glowing pale blue eyes, faint purple shadow wisps coiling around its sleek body, "
             "deadly low predatory stance"),
 ('serpent', "a colossal giant serpent monster: an impossibly massive serpent head and thick coiled neck, "
             "dark green-black scales like overlapping iron shields, its enormous head looming high above broken rocks and "
             "uprooted trees shown tiny for scale, forked tongue, cold ancient vertical pupils, no wings, no arms, pure giant serpent"),
 ('spider', "a giant mana spider monster: a massive armored fantasy spider, dark chitin carapace threaded with glowing violet "
            "mana-crystal veins, eight luminous eyes, crystal-tipped legs, strands of faint silvery webbing, "
            "menacing bestial presence"),
 ('goblin', "a feral wildland goblin: a wild tribal goblin of wilderness packs, mottled green skin with ochre war-paint stripes "
            "and ritual scars, bone and fang trophies, ragged fur and hide scraps, matted hair, wild bristling posture, "
            "snarling with sharp crooked teeth, primitive and mean"),
 ('ghost', "a whispering shade: a formless fear-eating spirit, a tattered wisp of darkness and cold mist instead of a solid body, "
           "only a faint pale face with a hollow whispering mouth emerging from the vapor, drifting shadow fragments, "
           "soft ghost-light, haunting and otherworldly"),
 ('lizard', "a stone-skin lizard monster: a giant lizard whose hide has mineralized into overlapping stone-slab scales like "
            "layered rock plates, grey-ochre rock texture flecked with tiny crystals, blunt armored head, "
            "heavy low defensive stance, an earth-attribute monster"),
]

def workflow(pos, neg, seed):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["2", 0]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["2", 0]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 28, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "beastm"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, subj, seed):
    dst = os.path.join(OUTDIR, name + '.png')
    pid = api('/prompt', {'prompt': workflow(d1m(subj), BASE_NEG, seed), 'client_id': 'zcode-beastm'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(6)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid not in h: continue
        if h[pid].get('status', {}).get('status_str') == 'error':
            print(f'  {name}: ✗', flush=True); return False
        if h[pid].get('status', {}).get('completed'):
            for nid, o in h[pid]['outputs'].items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s', flush=True); return True
            return False
        if time.time() - t0 > 1800: return False

print(f'═══ 魔物化重跑 · {len(BEASTS)} 张 ═══', flush=True)
fail = []
for i, (name, subj) in enumerate(BEASTS, 1):
    print(f'[{time.strftime("%H:%M:%S")}] [{i}/{len(BEASTS)}] {name}', flush=True)
    ok = run_one(name, subj, 20277000 + i * 43)
    if not ok:
        ok = run_one(name, subj, 20277000 + i * 43 + 1)
    if not ok: fail.append(name)
print(f'═══ 完成，失败: {fail if fail else "无"} ═══', flush=True)
