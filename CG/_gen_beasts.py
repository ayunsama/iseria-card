# -*- coding: utf-8 -*-
"""图鉴头像批量 · 16 种 · D1 中性图鉴底（DND 怪物手册写实风）
输出 → CG/beasts/{pinyin}.png
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'beasts')
os.makedirs(OUTDIR, exist_ok=True)

NEG = ("text, watermark, signature, frame, border, parchment, scroll edges, "
       "cartoon, chibi, cute, flat cel shading, anime, 3d render, plastic, "
       "blurry, lowres, jpeg artifacts, oversaturated, underexposed, very dark, "
       "multiple creatures, extra limbs, deformed, human body, full body")

def d1(subject):
    return ("Dungeons & Dragons monster manual style illustration: " + subject + ", "
            "head and shoulders portrait facing the viewer, "
            "semi-realistic painted style by a professional fantasy RPG illustrator, "
            "soft neutral grey studio gradient background with subtle warm light, "
            "subject clearly separated from the background with a crisp readable silhouette, "
            "balanced lighting, high detail, monster bestiary product art, square composition")

BEASTS = [
 ('wolf',      "a grey wolf, detailed realistic fur texture, piercing amber eyes, alert intelligent expression, powerful build visible at the shoulders"),
 ('direwolf',  "a massive dire wolf, larger and more savage than a common wolf, dark charcoal fur with old scars, burning amber eyes, heavy shoulders, snarling with visible fangs"),
 ('bear',      "a huge brown bear, thick shaggy fur, small deep-set eyes, heavy powerful shoulders, calm yet dangerous expression"),
 ('tiger',     "a bengal tiger, vivid orange fur with black stripes, fierce golden eyes, powerful neck, whiskers, calm predatory gaze"),
 ('leopard',   "a leopard, golden fur covered in dark rosettes, intense green-yellow eyes, sleek powerful build"),
 ('boar',      "a wild boar, bristly dark fur, thick hide, curved white tusks, small angry eyes, muscular snout"),
 ('serpent',   "a giant serpent, dark green scaled head rearing up, hooded neck, forked tongue, cold vertical pupils, long fangs"),
 ('centipede', "a giant centipede head, glossy segmented armor plates in amber and black, long antennae, sharp venomous mandibles, many legs visible below"),
 ('spider',    "a giant spider, bulbous dark abdomen, eight glistening black eyes arranged on the face, hairy armored legs drawn up, visible chelicerae and fangs"),
 ('lizard',    "a giant monitor lizard, rough scaled hide in grey-green, blunt reptilian head, long jaw, slit pupils, thick neck"),
 ('eagle',     "a majestic giant eagle, golden-brown plumage, hooked sharp beak, piercing yellow eyes, proud neck feathers"),
 ('goblin',    "a goblin, green skin with warts and scars, long pointed ears, hooked nose, wide cruel grin with small sharp teeth, ragged leather hood"),
 ('skeleton',  "a skeleton warrior, bare skull with hollow dark eye sockets faintly glowing, weathered bone, rusted iron collar and shoulder armor remnants"),
 ('undead',    "an undead wight, decaying grey skin, sunken face, faint blue ghost-light in the eye sockets, tattered dark burial wrappings, wisps of cold mist"),
 ('ghost',     "a ghost, translucent pale spectre face emerging from flowing ectoplasm, hollow sorrowful eyes, drifting wisps of white mist, faded noble garments"),
 ('slime',     "a giant slime creature, translucent blue-green gelatinous blob, a dark glowing core suspended inside, reflective wet surface, small debris and bones half-sunk within"),
]

def workflow(pos, neg, seed, steps=28, cfg=4.0):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["2", 0]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["2", 0]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": steps, "cfg": cfg, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "beast"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed):
    dst = os.path.join(OUTDIR, name + '.png')
    if os.path.exists(dst) and os.path.getsize(dst) > 100000:
        print(f'  {name}: 已存在，跳过'); return dst
    pid = api('/prompt', {'prompt': workflow(pos, NEG, seed), 'client_id': 'zcode-beast'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(5)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid not in h: continue
        if h[pid].get('status', {}).get('status_str') == 'error':
            print(f'  {name}: ✗ 执行出错'); return None
        if h[pid].get('status', {}).get('completed'):
            for nid, o in h[pid]['outputs'].items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s', flush=True); return dst
            return None
        if time.time() - t0 > 2400: return None

print(f'═══ 图鉴头像批量 · {len(BEASTS)} 种 · D1 风格 ═══')
fail = []
for i, (name, subj) in enumerate(BEASTS, 1):
    seed = 20270000 + i * 41
    print(f'[{time.strftime("%H:%M:%S")}] [{i}/{len(BEASTS)}] {name}', flush=True)
    p = run_one(name, d1(subj), seed)
    if p is None:
        p = run_one(name, d1(subj), seed + 1)
    if p is None: fail.append(name)
print(f'═══ 完成，失败: {fail if fail else "无"} ═══', flush=True)
