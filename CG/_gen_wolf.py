# -*- coding: utf-8 -*-
"""狼头像 3 风格样图（用于 NPC/敌人面板内置头像字典）
A 白底赛璐璐（与现有头像集同款） / B 羊皮纸图鉴插图（与面板UI同材质） / C 暗色概念CG（与场景CG同体系）
输出 → CG/wolf/狼_A_赛璐璐.png 等
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wolf')
os.makedirs(OUTDIR, exist_ok=True)

SUBJ = ("A single grey wolf portrait, head and shoulders, facing the viewer, "
        "piercing amber eyes, sharp ears, thick silver-grey fur with dark markings, "
        "calm predatory gaze, centered composition")

STYLES = {
 'A_赛璐璐': {
  'pos': ("White background, pure flat white backdrop, anime cel-shading style creature portrait. " + SUBJ +
          ". Flat colors, clean crisp lineart, two-tone hard-edge shading, sharp silhouette, "
          "simple clean design, vivid colors, high quality anime key visual, no background elements"),
  'neg': ("photorealistic, photograph, 3d render, blurry, lowres, jpeg artifacts, text, watermark, signature, "
          "background scenery, gradient background, painterly, thick paint, soft blending, oversaturated"),
  'lora': False,
 },
 'B_羊皮纸图鉴': {
  'pos': ("Antique bestiary illustration on aged parchment. " + SUBJ +
          ". Drawn in dark sepia ink with subtle watercolor washes, old manuscript illumination style, "
          "frayed parchment texture and aged stains, medieval codex beast illustration, "
          "muted earth tones, hand-drawn engraved texture, vignette"),
  'neg': ("photorealistic, photograph, 3d render, anime, cartoon, cel shading, neon colors, "
          "text, watermark, signature, modern, blurry, lowres, clean white background"),
  'lora': False,
 },
 'C_概念CG': {
  'pos': ("Fierce grey wolf head portrait in the dark, mature epic fantasy concept art, hand-painted digital painting, "
          "dramatic rim light, glowing amber eyes, atmospheric fog, cinematic composition, "
          "visible confident brushwork, muted earthy palette with warm highlights, 1:1 composition"),
  'neg': ("photorealistic, photograph, 3d render, chibi, cartoon, cute, anime, flat colors, "
          "text, watermark, signature, blurry, lowres, UI elements, white background"),
  'lora': True,
 },
}

def workflow(pos, neg, use_lora, seed, lora_strength=0.95):
    clip_src = ["2", 0]
    model_src = ["1", 0]
    if use_lora:
        model_src = ["4", 0]; clip_src = ["4", 1]
    wf = {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": clip_src}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": clip_src}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": model_src, "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 25, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "wolf"}},
    }
    if use_lora:
        wf["4"] = {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
                   "lora_name": "Stylized Concept design CG.safetensors", "strength_model": lora_strength, "strength_clip": lora_strength}}
    return wf

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, cfg, seed):
    pid = api('/prompt', {'prompt': workflow(cfg['pos'], cfg['neg'], cfg['lora'], seed), 'client_id': 'zcode-wolf'})['prompt_id']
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
                    dst = os.path.join(OUTDIR, '狼_' + name + '.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s')
                    return dst
            return None
        if time.time() - t0 > 1800: return None

print('═══ 狼头像 · 三风格样图 ═══')
for i, (name, cfg) in enumerate(STYLES.items(), 1):
    seed = 20269000 + i * 31
    run_one(name, cfg, seed)

# 拼接
try:
    from PIL import Image, ImageDraw, ImageFont
    names = ['A_赛璐璐', 'B_羊皮纸图鉴', 'C_概念CG']
    TW, TH, LBL, pad = 512, 512, 44, 10
    canvas = Image.new('RGB', (TW*3+pad*4, TH+LBL+pad*2), (24,24,28))
    draw = ImageDraw.Draw(canvas)
    try: font = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 26)
    except: font = ImageFont.load_default()
    for i, n in enumerate(names):
        f = os.path.join(OUTDIR, f'狼_{n}.png')
        if not os.path.exists(f): continue
        im = Image.open(f).resize((TW, TH), Image.LANCZOS)
        x = pad + i*(TW+pad)
        draw.text((x+6, 8), 'A' if 'A' in n else ('B' if 'B' in n else 'C'), fill=(240,220,160), font=font)
        canvas.paste(im, (x, LBL))
    canvas.save(os.path.join(OUTDIR, '狼_三风格对比.png'))
    print('→ CG/wolf/狼_三风格对比.png')
except ImportError:
    print('(无PIL跳过拼接)')
print('完成')
