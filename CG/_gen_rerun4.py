# -*- coding: utf-8 -*-
"""重跑4张：铁心城/梅萨利亚/艾瑟尔/乌尔加特 —— 无人硬约束 + 降复杂度"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '抽样')
STYLE = ("Stylized concept art, game environment concept design, digital matte painting, "
         "atmospheric perspective, volumetric god rays, muted earthy palette with warm highlights, "
         "loose confident brushwork, ArtStation trending quality, 16:9 cinematic composition")
NEG = ("text, watermark, signature, blurry, lowres, oversaturated, photograph, UI elements, "
       "people, person, human figures, characters, crowds, human silhouettes, riders")

SCENES = [
 (3, '铁心城', "Ironheart City, the dwarven capital inside a gigantic cavern two hundred meters underground. "
    "Concentric terraced city tiers around a central Great Forge whose ever-burning furnace bathes the halls in warm orange light, "
    "the cavern ceiling inlaid with thousands of rune-light stones like a starry sky, "
    "heavy steam pipes and monumental gear machinery along the cavern walls, stout stone architecture in dwarf proportions. "
    "Completely deserted, no people, no figures. Cozy monumental underground grandeur."),
 (6, '梅萨利亚', "Messalia, the greatest port city of the merchant city-states in a Mediterranean fantasy world. "
    "Warm white-stone and terracotta skyline rising on terraced hills above a calm harbor, "
    "a few elegant sailing merchant ships with white sails anchored in clear water, "
    "long stone quays and arched warehouses, the grand adventurer guild hall prominent on the main quay. "
    "Completely deserted, no people, no figures, no crowds. Golden afternoon light, prosperous and serene."),
 (7, '艾瑟尔', "Aethel, the main floating island of the sky-folk confederation, three thousand feet above an endless sea of clouds. "
    "Light white-stone architecture with crisp clean edges, open-air landing platforms and cliff plank roads, no walls, "
    "wind and sunlight, other floating islands drifting in the distance, "
    "sharp detailed cloud sea with sunlit rim lighting. "
    "Completely deserted, no people, no figures. Airy, bright, sublime high-altitude serenity."),
 (8, '乌尔加特', "Urgat, the Great Khan's tent capital of the orc horde on the golden steppe at dusk. "
    "A colossal royal tent supported by thirty-six giant bleached beast-bone pillars at the center, "
    "concentric rings of empty clan tents and unlit fire pits around it, "
    "a forest of black stone steles carved with fang marks standing to the north, "
    "empty grassland stretching to the horizon. "
    "Completely deserted, no people, no figures, no riders. Raw, brutal, awe-inspiring nomadic grandeur."),
]

def workflow(pos, neg, seed):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "4": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
             "lora_name": "Stylized Concept design CG.safetensors", "strength_model": 0.8, "strength_clip": 0.8}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["4", 1]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["4", 1]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1344, "height": 768, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0rerun"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed):
    pid = api('/prompt', {'prompt': workflow(pos, NEG, seed), 'client_id': 'zcode-p0'})['prompt_id']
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

for idx, name, en in SCENES:
    seed = 20262100 + idx * 3
    fname = f'{idx:02d}_{name}'
    print(f'[{time.strftime("%H:%M:%S")}] 重跑 {fname} (seed={seed})', flush=True)
    p = run_one(fname, en + '. ' + STYLE, seed)
    if p is None:
        print(f'  {fname}: 重试', flush=True)
        p = run_one(fname, en + '. ' + STYLE, seed + 1)
    if p: manifest[fname] = {'seed': seed, 'en': en, 'rerun': True, 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# 重新生成总览拼图
try:
    from PIL import Image, ImageDraw, ImageFont
    ALL = [(1,'艾森格拉德'),(2,'星辉王廷·艾尔希安'),(3,'铁心城'),(4,'霜牙城'),(5,'深渊王庭'),(6,'梅萨利亚'),
           (7,'艾瑟尔'),(8,'乌尔加特'),(9,'赤岩城'),(10,'裂隙之门'),(11,'无光倒影井'),(12,'凯坦')]
    TW, TH, LBL, pad = 672, 384, 44, 10
    canvas = Image.new('RGB', (TW*3+pad*4, (TH+LBL)*4+pad*5), (24,24,28))
    draw = ImageDraw.Draw(canvas)
    try: font = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 26)
    except: font = ImageFont.load_default()
    for i, (idx, name) in enumerate(ALL):
        f = os.path.join(OUTDIR, f'{idx:02d}_{name}.png')
        if not os.path.exists(f): continue
        im = Image.open(f).resize((TW, TH), Image.LANCZOS)
        r, c = divmod(i, 3)
        x, y = pad + c*(TW+pad), pad + r*(TH+LBL+pad)
        draw.text((x+6, y+6), f'{idx:02d} {name}', fill=(240,220,160), font=font)
        canvas.paste(im, (x, y+LBL))
    canvas.save(os.path.join(OUTDIR, '抽样总览.png'))
    print('总览拼图已更新', flush=True)
except ImportError:
    pass
print('═══ 重跑完成 ═══', flush=True)
