# -*- coding: utf-8 -*-
"""三风格样图测试：坎特伯里（概念CG / 写实直出 / 动漫插画）→ 拼接对比图"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
SEED = 20261007
OUTDIR = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(OUTDIR, '样图'), exist_ok=True)

# ── 场景：坎特伯里（阿尔比恩王都，取自世界书与开局3描述） ──
SUBJECT = ("Canterbury, the holy capital of the Albion Kingdom in a medieval fantasy world. "
           "A grand cathedral with a soaring gothic spire crowns the top of a hill, "
           "white-grey stone buildings and aristocratic manors cascade down the hillside in tiers, "
           "cobblestone main streets with wrought-iron oil lamp posts, "
           "the crowded lower town with leaning half-timbered houses and open gutters at the bottom, "
           "morning mist, soft golden light, wide establishing shot from below the hill")

POS = {
 'A_概念CG': SUBJECT + ". Stylized concept art, game environment concept design, digital matte painting, "
                      "atmospheric perspective, volumetric god rays, muted earthy palette with warm highlights, "
                      "loose confident brushwork, ArtStation trending quality, 16:9 cinematic composition",
 'B_写实油画': SUBJECT + ". Epic cinematic oil painting, dramatic overcast sky with breaking light, "
                       "rich painterly detail in the style of Lord of the Rings production art, "
                       "old master chiaroscuro, textured brushstrokes, monumental scale, museum quality",
 'C_动漫插画': ("no humans, scenery, outdoors, cityscape, cathedral, gothic spire, medieval, fantasy, "
              "stone buildings, cobblestone street, wrought iron lamp posts, hillside town, "
              "morning mist, sunbeam, wide shot, extremely detailed background, beautiful detailed scenery, "
              "anime style illustration, vibrant colors, masterpiece, best quality"),
}
NEG = {
 'A_概念CG': "text, watermark, signature, blurry, lowres, oversaturated, photograph, people in foreground, UI elements",
 'B_写实油画': "text, watermark, signature, blurry, lowres, anime, cartoon, flat colors, oversaturated",
 'C_动漫插画': "lowres, bad anatomy, text, error, worst quality, low quality, jpeg artifacts, signature, watermark, blurry, ugly",
}

def qwen_workflow(pos, neg, use_lora):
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
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1344, "height": 768, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": model_src, "positive": ["5", 0], "negative": ["6", 0],
              "latent_image": ["7", 0], "seed": SEED, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
              "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "cgtest"}},
    }
    if use_lora:
        wf["4"] = {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
                   "lora_name": "Stylized Concept design CG.safetensors", "strength_model": 0.8, "strength_clip": 0.8}}
    return wf

def animagine_workflow(pos, neg):
    return {
      "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "animagine-xl-4.0.safetensors"}},
      "2": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["1", 1]}},
      "3": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["1", 1]}},
      "4": {"class_type": "EmptyLatentImage", "inputs": {"width": 1024, "height": 576, "batch_size": 1}},
      "5": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0],
              "latent_image": ["4", 0], "seed": SEED, "steps": 28, "cfg": 3.5, "sampler_name": "euler_ancestral",
              "scheduler": "normal", "denoise": 1.0}},
      "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
      "7": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": "cgtest"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run(tag, wf):
    pid = api('/prompt', {'prompt': wf, 'client_id': 'zcode-cgtest'})['prompt_id']
    print(f'  {tag}: 已入队 {pid[:8]}…', flush=True)
    t0 = time.time()
    while True:
        time.sleep(4)
        h = api('/history/' + pid)
        if pid not in h: continue
        status = h[pid].get('status', {})
        if status.get('status_str') == 'error':
            print(f'  {tag}: ✗ 执行出错'); return None
        if status.get('completed'):
            outs = h[pid]['outputs']
            for nid, o in outs.items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    dst = os.path.join(OUTDIR, '样图', tag + '.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {tag}: ✅ {time.time()-t0:.0f}s → {dst}')
                    return dst
            return None

print('═══ 三风格样图 · 坎特伯里 · seed=%d ═══' % SEED)
results = {}
for tag in ['A_概念CG', 'B_写实油画']:
    results[tag] = run(tag, qwen_workflow(POS[tag], NEG[tag], use_lora=(tag=='A_概念CG')))
results['C_动漫插画'] = run('C_动漫插画', animagine_workflow(POS['C_动漫插画'], NEG['C_动漫插画']))

# 拼接对比图
try:
    from PIL import Image, ImageDraw, ImageFont
    imgs = [(t, Image.open(p)) for t, p in results.items() if p]
    if imgs:
        W = 1344; pad = 12; label_h = 56
        scaled = []
        for t, im in imgs:
            r = W / im.width
            scaled.append((t, im.resize((W, int(im.height * r)), Image.LANCZOS)))
        H = sum(im.height + label_h for _, im in scaled) + pad * (len(scaled) + 1)
        canvas = Image.new('RGB', (W + pad * 2, H), (24, 24, 28))
        y = pad
        draw = ImageDraw.Draw(canvas)
        try: font = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 36)
        except: font = ImageFont.load_default()
        for t, im in scaled:
            draw.text((pad + 10, y + 8), '风格 ' + t, fill=(240, 220, 160), font=font)
            y += label_h
            canvas.paste(im, (pad, y)); y += im.height + pad
        cmp_path = os.path.join(OUTDIR, '样图', '风格对比_坎特伯里.png')
        canvas.save(cmp_path)
        print('\n拼接对比图 →', cmp_path)
except ImportError:
    print('\n(无PIL，跳过拼接，单独查看三张样图)')

ok = [t for t, p in results.items() if p]
print('完成:', ok if len(ok)==3 else f'{ok}（缺失: {[t for t in results if not results[t]]}）')
