# -*- coding: utf-8 -*-
"""城市风貌返修2张：费里亚（造船城市全貌）/布伦纳（农工业城市全貌）
配方v3：零地名、LoRA 0.95、封死Q版/中式/照片感；核心教训——必须看见城市天际线与街道
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '成品')

STYLE = ("Mature epic fantasy concept art, hand-painted digital painting, visible confident brushwork, "
         "graphic shapes, detailed believable architecture, atmospheric perspective, volumetric light, "
         "muted earthy palette with warm highlights, 16:9 cinematic composition")
NEG = ("photorealistic, photograph, photo, hyperrealism, 3d render, octane render, "
       "chibi, cartoon, cute, caricature, toy-like, miniature scale, childish, "
       "chinese temple, chinese statue, pagoda, east asian temple architecture, buddha, stone lion, "
       "text, watermark, signature, blurry, lowres, oversaturated, UI elements, "
       "people, person, human figures, characters, crowds, human silhouettes")

SCENES = [
 ('费里亚', "A great shipbuilding city on a calm bay, seen as a full city view: along the waterfront run stone quays, "
    "rope-walks, warehouse sheds and tall timber cranes, with one large warship under construction in an open dry dock at the pier; "
    "behind the waterfront the city itself climbs in terraced streets — tiled roofs, merchant houses, shipwright guild halls, a church spire, "
    "city walls and gates — masts of a few anchored ships in the outer harbor, calm sea beyond. "
    "The city skyline is clearly the main subject, shipyards woven into it. Completely deserted, no people, no workers."),
 ('布伦纳', "A government-run agricultural city at the heart of endless flat farmland, seen as a full city view: "
    "a grid-planned town of long stone barns, grain silos and elevators, a rail station with freight sidings and a parked freight train, "
    "paved military-straight streets, administrative blocks and workers' barracks-rows; "
    "all around the city stretch vast golden wheat fields to the horizon, with two colossal rune-driven harvester machines working the middle distance, "
    "harvest dust haze, late afternoon light. The city itself is clearly the main subject, fields as its setting. "
    "Completely deserted, no people."),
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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0city"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed):
    pid = api('/prompt', {'prompt': workflow(pos + '. ' + STYLE, NEG, seed), 'client_id': 'zcode-p0'})['prompt_id']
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

for i, (name, en) in enumerate(SCENES, 1):
    seed = 20267000 + i * 23
    print(f'[{time.strftime("%H:%M:%S")}] 城市风貌返修 {name} (seed={seed})', flush=True)
    p = run_one(name, en, seed)
    if p is None:
        p = run_one(name, en, seed + 1)
    if p: manifest[name] = {'seed': seed, 'fix': '城市风貌版', 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('═══ 城市风貌返修完成 ═══', flush=True)
