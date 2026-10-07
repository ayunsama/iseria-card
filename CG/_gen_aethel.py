# -*- coding: utf-8 -*-
"""艾瑟尔 v4：超远景全景视角 + 简化建筑体块，规避结构压力"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '抽样')
STYLE = ("Highly stylized hand-painted concept art, game environment concept design, digital painting, "
         "visible confident brushwork, graphic shapes, simplified clean detail, atmospheric perspective, "
         "volumetric god rays, muted earthy palette with warm highlights, ArtStation trending quality, 16:9 cinematic composition")
POS = ("The Aethel floating archipelago of the sky-folk seen from a great distance: a wide panoramic establishing shot, "
       "the main island as an elegant silhouette three thousand feet above an endless sea of clouds, "
       "only a few simple clean white-stone towers and terraces crown its top, "
       "several smaller floating islands drift nearby at varying distances, "
       "birds circling far below, vast glowing cloud sea with rim light at sunset, immense sense of scale and serenity. "
       "Completely deserted, no people, no figures.")
NEG = ("photorealistic, photograph, photo, hyperrealism, 3d render, octane render, "
       "text, watermark, signature, blurry, lowres, oversaturated, UI elements, "
       "people, person, human figures, characters, crowds, human silhouettes, riders, "
       "warped buildings, twisted architecture, bent walls, melting structures, crooked geometry, dense cluttered architecture")

def workflow(seed):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "4": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
             "lora_name": "Stylized Concept design CG.safetensors", "strength_model": 1.15, "strength_clip": 1.15}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": POS + '. ' + STYLE, "clip": ["4", 1]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": NEG, "clip": ["4", 1]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1344, "height": 768, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "aethel"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(seed):
    pid = api('/prompt', {'prompt': workflow(seed), 'client_id': 'zcode-p0'})['prompt_id']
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
                    dst = os.path.join(OUTDIR, '07_艾瑟尔.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    return dst
            return None
        if time.time() - time.time() > 0: pass

seed = 20264507
print(f'[{time.strftime("%H:%M:%S")}] 艾瑟尔 v4 超远景 (seed={seed})', flush=True)
p = run_one(seed)
print('✅' if p else '✗', flush=True)
if p:
    manifest_path = os.path.join(OUTDIR, 'manifest.json')
    manifest = json.load(open(manifest_path, encoding='utf-8'))
    manifest['07_艾瑟尔'] = {'seed': seed, 'fix': 'v4超远景', 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
