# -*- coding: utf-8 -*-
"""大招演出·流派背景8张：抽象能量图，无人无字，左侧留暗部供大字排版
输出 → CG/ults/{流派}.png → 上传 iseria-avatars@main/ults/
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ults')
os.makedirs(OUTDIR, exist_ok=True)

STYLE = ("Mature epic fantasy concept art, hand-painted digital painting, visible confident brushwork, "
         "graphic shapes, atmospheric perspective, volumetric light, 16:9 cinematic composition")
NEG = ("photorealistic, photograph, photo, hyperrealism, 3d render, octane render, "
       "chibi, cartoon, cute, caricature, toy-like, "
       "people, person, human figures, characters, silhouettes, faces, "
       "text, letters, words, watermark, signature, logo, blurry, lowres, oversaturated, UI elements")
TAIL = ("No people, no creatures, no text, no letters. Abstract pure energy background. "
        "Left third of the frame stays darker and cleaner (for text overlay), "
        "main energy action concentrated center-right.")

SCENES = [
 ('武技', "Abstract martial-arts ultimate energy background: a colossal crimson slash tearing across a dark sky, "
    "shockwave arcs and flying golden sparks, sharp diagonal speed lines, steel-grey clouds parting, "
    "crimson and gilded gold palette. " + TAIL),
 ('元素', "Abstract elemental storm energy background: four intertwined elemental vortexes — flame red, "
    "lightning blue, frost white and rock amber — spiraling into one glowing maelstrom center-right, "
    "dark storm backdrop, scattering embers and ice crystals. " + TAIL),
 ('圣光', "Abstract holy light energy background: golden radiance bursting down from above through parted clouds, "
    "concentric rings of white-gold light, drifting feathers of light, soft god rays, "
    "warm gold and pure white palette on deep amber dusk. " + TAIL),
 ('暗能', "Abstract void-dark energy background: a deep purple-black rift tearing open in space, "
    "whispering violet mists coiling outward, void tendrils and floating dark shards, faint magenta core glow, "
    "ominous and immense. " + TAIL),
 ('死灵', "Abstract necromantic energy background: spectral green soul-flames rising from a dark plane, "
    "wisps of ghostly essence and bone-white embers drifting, a faint green glow circle, "
    "pale green and bone-white palette on charcoal darkness. " + TAIL),
 ('召唤', "Abstract summoning energy background: a vast glowing magic summoning circle inscribed with arcane rings, "
    "chains of starlight and contract seals unfurling, star-silver and pact-red palette, "
    "deep indigo night backdrop with rising light motes. " + TAIL),
 ('符文', "Abstract runic energy background: floating orange-bronze runes igniting one after another across a dark stone void, "
    "glowing carved sigils and molten inscription lines, sparks of copper light, "
    "burnt orange and glowing teal accents. " + TAIL),
 ('塑能', "Abstract evocation energy background: a resonant wave of raw magic expanding in concentric magenta rings, "
    "oscillating sound-like ripples and burst fragments, radiant white core with pink-violet harmonics, "
    "dynamic and explosive. " + TAIL),
]

def workflow(pos, neg, seed):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "4": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
             "lora_name": "Stylized Concept design CG.safetensors", "strength_model": 0.95, "strength_clip": 0.95}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["4", 1]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["4", 1]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1344, "height": 768, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "ults"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed):
    pid = api('/prompt', {'prompt': workflow(pos + '. ' + STYLE, NEG, seed), 'client_id': 'zcode-ult'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(5)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid not in h: continue
        if h[pid].get('status', {}).get('status_str') == 'error': return None
        if h[pid].get('status', {}).get('completed'):
            for nid, o in h[pid]['outputs'].items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    dst = os.path.join(OUTDIR, name + '.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s', flush=True)
                    return dst
            return None
        if time.time() - t0 > 1800: return None

manifest_path = os.path.join(OUTDIR, 'manifest.json')
manifest = json.load(open(manifest_path, encoding='utf-8')) if os.path.exists(manifest_path) else {}
print(f'═══ 流派背景 · {len(SCENES)} 张 ═══', flush=True)
fail = []
for i, (name, en) in enumerate(SCENES, 1):
    seed = 20268000 + i * 29
    dst = os.path.join(OUTDIR, name + '.png')
    if os.path.exists(dst) and os.path.getsize(dst) > 50000:
        print(f'  [{i}/{len(SCENES)}] {name}: 已存在，跳过', flush=True); continue
    print(f'[{time.strftime("%H:%M:%S")}] [{i}/{len(SCENES)}] {name} (seed={seed})', flush=True)
    p = run_one(name, en, seed)
    if p is None: p = run_one(name, en, seed + 1)
    if p: manifest[name] = {'seed': seed, 'time': time.strftime('%m-%d %H:%M')}
    else: fail.append(name)
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'═══ 完成，失败: {fail if fail else "无"} ═══', flush=True)
