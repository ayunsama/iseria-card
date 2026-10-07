# -*- coding: utf-8 -*-
"""返修4张：费里亚(船骨熔毁)/克洛恩港(甲板人影+船比例)/格伦茨堡(环形熔连)/沉钟回廊(巨钟失衡)
共同策略：降复杂度、单一主体、数量明确、无人加严
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '成品')
STYLE = ("Highly stylized hand-painted concept art, game environment concept design, digital painting, "
         "visible confident brushwork, graphic shapes, simplified clean detail, atmospheric perspective, "
         "volumetric god rays, muted earthy palette with warm highlights, ArtStation trending quality, 16:9 cinematic composition")
NEG = ("photorealistic, photograph, photo, hyperrealism, 3d render, octane render, "
       "text, watermark, signature, blurry, lowres, oversaturated, UI elements, "
       "people, person, human figures, characters, crowds, workers, dockworkers, sailors, crew, "
       "human silhouettes, riders, ships in foreground")

SCENES = [
 ('费里亚', "The shipbuilding capital of the city-states, focused on a single master shipwright's dry dock: "
    "one great wooden sailing ship hull under construction in the foreground dock, its keel straight and true, "
    "orderly symmetric ribs and scaffolding around it, towering timber cranes on both sides, "
    "two more empty dry docks receding in the background, timber yards and rope walks along the shore. "
    "Completely deserted, no people, no workers, no ships floating. Clean orderly engineering grandeur."),
 ('克洛恩港', "The empire's southern naval harbor, seen from the fortified quay: exactly two iron-grey warships "
    "moored in line along the waterfront at correct believable scale relative to the cranes and walls, "
    "anti-spy rune light grids glowing over the still water, heavy crane towers, an ore pumping station pipeline along the quay, "
    "empty militarized docks, no crew on decks, no workers anywhere. "
    "Completely deserted. Strict orderly imperial atmosphere."),
 ('格伦茨堡', "The empire's eastern border fortress: three clean concentric ring walls of dressed stone "
    "with simple strong battlements, a few massive magic cannon turrets mounted at wide intervals on the middle wall, "
    "steam pipes running along the wall bases, an armored military train parked at the terminus station outside the outer wall, "
    "flat eastern plain beyond. Completely deserted, no people, no soldiers. Monumental military geometry."),
 ('沉钟回廊', "The sunken bell corridors beneath the labyrinth city: an ancient drowned harbor street underground, "
    "a great bronze bell tower tilted and half-sunk into the flooded street, its main bell still hanging firm in the belfry "
    "at believable scale with the surrounding drowned stone buildings, eerie blue-green water light, still black water mirroring the ruins. "
    "Completely deserted. Quiet drowned-city melancholy."),
]

def workflow(pos, neg, seed):
    return {
      "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "qwen_image_2.1_int8_convrot.safetensors", "weight_dtype": "default"}},
      "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_8b_int8_convrot.safetensors", "type": "qwen_image"}},
      "3": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_2.1_vae_bf16.safetensors"}},
      "4": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["2", 0],
             "lora_name": "Stylized Concept design CG.safetensors", "strength_model": 1.15, "strength_clip": 1.15}},
      "5": {"class_type": "CLIPTextEncode", "inputs": {"text": pos, "clip": ["4", 1]}},
      "6": {"class_type": "CLIPTextEncode", "inputs": {"text": neg, "clip": ["4", 1]}},
      "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1344, "height": 768, "batch_size": 1}},
      "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0],
             "latent_image": ["7", 0], "seed": seed, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
             "scheduler": "simple", "denoise": 1.0}},
      "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0fix4"}},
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

for i, (name, en) in enumerate(SCENES, 1):
    seed = 20265000 + i * 17
    print(f'[{time.strftime("%H:%M:%S")}] 返修 {name} (seed={seed})', flush=True)
    p = run_one(name, en + '. ' + STYLE, seed)
    if p is None:
        p = run_one(name, en + '. ' + STYLE, seed + 1)
    if p: manifest[name] = {'seed': seed, 'fix': '返修v3', 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('═══ 返修完成 ═══', flush=True)
