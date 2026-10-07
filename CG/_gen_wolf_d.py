# -*- coding: utf-8 -*-
"""狼头像 D 系：DND 图鉴写实风三变体
D1 中性浅灰渐变底（怪物图鉴标准） / D2 森林雾气虚化底 / D3 油画暖调无框
输出 → CG/wolf/狼_D1.png 等
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wolf')
os.makedirs(OUTDIR, exist_ok=True)

SUBJ = ("a grey wolf, head and shoulders portrait facing the viewer, "
        "detailed realistic fur texture, piercing amber eyes, alert intelligent expression, "
        "powerful build visible at the shoulders")

NEG = ("text, watermark, signature, frame, border, parchment, scroll edges, torn paper, "
       "cartoon, chibi, cute, flat cel shading, anime, 3d render, plastic, "
       "blurry, lowres, jpeg artifacts, oversaturated, underexposed, very dark, "
       "multiple animals, extra limbs, deformed")

STYLES = {
 'D1_图鉴中性底': ("Dungeons & Dragons monster manual style illustration: " + SUBJ + ", "
    "semi-realistic painted style by a professional fantasy RPG illustrator, "
    "soft neutral grey studio gradient background with subtle warm light, "
    "subject clearly separated from the background with a crisp readable silhouette, "
    "balanced lighting, high detail, monster bestiary product art, square composition"),
 'D2_自然环境底': ("Dungeons & Dragons bestiary style painted portrait: " + SUBJ + ", "
    "semi-realistic painterly rendering, subject in crisp focus against a softly blurred misty pine forest "
    "at dawn with gentle warm light shafts, shallow depth of field, "
    "fantasy RPG monster manual product illustration, balanced cinematic lighting, square composition"),
 'D3_油画暖调': ("Classic fantasy book illustration: " + SUBJ + ", "
    "painterly realistic style with visible confident brushstrokes, rich warm fur tones, "
    "warm neutral tan background with soft vignette, traditional fantasy illustrator painted look, "
    "balanced museum-quality lighting, no frame, square composition"),
}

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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "wolfD"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed):
    pid = api('/prompt', {'prompt': workflow(pos, NEG, seed), 'client_id': 'zcode-wolf'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(5)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid not in h: continue
        if h[pid].get('status', {}).get('status_str') == 'error':
            print(f'  {name}: ✗'); return None
        if h[pid].get('status', {}).get('completed'):
            for nid, o in h[pid]['outputs'].items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    dst = os.path.join(OUTDIR, '狼_' + name + '.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s'); return dst
            return None
        if time.time() - t0 > 1800: return None

print('═══ 狼头像 D 系 · DND 图鉴写实风 ═══')
for i, (name, pos) in enumerate(STYLES.items(), 1):
    run_one(name, pos, 20269500 + i * 37)
print('完成')
