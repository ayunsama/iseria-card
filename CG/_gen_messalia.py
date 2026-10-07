# -*- coding: utf-8 -*-
"""梅萨利亚 v3：俯瞰视角，规避船群复杂度陷阱"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '抽样')
STYLE = ("Stylized concept art, game environment concept design, digital matte painting, "
         "atmospheric perspective, volumetric god rays, muted earthy palette with warm highlights, "
         "loose confident brushwork, ArtStation trending quality, 16:9 cinematic composition")
NEG = ("text, watermark, signature, blurry, lowres, oversaturated, photograph, UI elements, "
       "people, person, human figures, characters, crowds, human silhouettes, riders, ships in foreground")

POS = ("Messalia, the greatest port city of the merchant city-states, seen from a high terrace viewpoint above the harbor. "
       "Warm white-stone and terracotta rooftops cascading down terraced hillsides, elegant arched merchant palazzos, "
       "bell tower and domes, flowering balconies and cypress trees, grand stone stairways, "
       "in the far distance below the calm sea with only two or three tiny distant sail silhouettes on the horizon, "
       "completely deserted, no people, no figures, no crowds, no ships in foreground. Golden afternoon light.")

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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "messalia"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(seed):
    pid = api('/prompt', {'prompt': workflow(POS, NEG, seed), 'client_id': 'zcode-p0'})['prompt_id']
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
                    dst = os.path.join(OUTDIR, '06_梅萨利亚.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    return dst
            return None
        if time.time() - t0 > 1800: return None

seed = 20262206
print(f'[{time.strftime("%H:%M:%S")}] 梅萨利亚 v3 俯瞰版 (seed={seed})', flush=True)
p = run_one(seed)
print('✅ 完成' if p else '✗ 失败', flush=True)

manifest_path = os.path.join(OUTDIR, 'manifest.json')
manifest = json.load(open(manifest_path, encoding='utf-8')) if os.path.exists(manifest_path) else {}
if p:
    manifest['06_梅萨利亚'] = {'seed': seed, 'rerun': 3, 'view': 'high-terrace overlook', 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
# 更新总览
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
    print('总览已更新', flush=True)
except ImportError: pass
