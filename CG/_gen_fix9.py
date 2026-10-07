# -*- coding: utf-8 -*-
"""配方v3返修9张（用户验收三类问题：内容跑偏/Q版过头/不符世界书）
规则：提示词零地名零专有名词，纯事物描述；LoRA 0.95；封死Q版+中式造像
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
 ('帝国堡', "A heavy stone military fortress of a colonial empire on a tropical coastline: angular bastions mounted with rune-lantern floodlights, "
    "tall dark war banners hanging still on the walls, a closed iron gate, a small bazaar of canvas stalls and parked wagons outside the gate, "
    "dense jungle beyond the cleared ground, humid coastal light. Completely deserted, no people."),
 ('沉钟回廊', "An underground drowned district of an ancient sunken port city inside a vast cavern: colonnaded streets and arched corridors half-sunk in still black water, "
    "tilted stone buildings overgrown with pale growth, eerie blue-green light glowing up from the water, "
    "reflections of broken colonnades in the black mirror surface, darkness receding into distance. "
    "No bell, no clock anywhere. Completely deserted."),
 ('猎火镇', "A hunting rally camp at the edge of a frozen polar plain: a loose irregular scatter of fur-hide tents in varied sizes and states, "
    "one large stacked-stone central hearth burning, a few smaller and different fire pits scattered unevenly — some burning, some long cold, "
    "drying racks with hides, sledges parked at angles, thin drift smoke rising straight in still air, low winter light. "
    "Varied organic layout, nothing repeated. Completely deserted, no people."),
 ('费里亚', "A great shipbuilding port city viewed from a harbor wall: in the foreground one dry dock with a wooden warship under construction — "
    "straight true keel, orderly symmetric ribs, timber scaffolding around the hull — a second dock standing empty beside it, "
    "beyond them the shipyard town of stone sheds, timber stacks and long ropewalks stretching along the coast, "
    "a few anchored masts in the far harbor. Clear readable composition. Completely deserted, no workers."),
 ('布伦纳', "An industrialized grain region on endless flat plains: vast golden wheat fields divided by dead-straight military grid roads, "
    "two colossal rune-driven harvesting machines crawling in the middle distance leaving cut swaths, "
    "towering granary silos and long barn sheds at a rail siding, harvest dust haze, late afternoon light. "
    "Completely deserted, no people."),
 ('白崖修道院', "A grand white cathedral monastery standing on white chalk cliffs above a steel-grey sea: "
    "a pale limestone gothic cathedral with soaring lancet windows and a modest bell tower, cloister wings around a green courtyard, "
    "wind-combed cliff-top grass, breaking waves far below, gulls riding the wind, twilight with one last beam of light across the facade. "
    "Consistent hand-painted epic fantasy concept art style. Completely deserted."),
 ('阿尔卡纳', "An autonomous tower city ruled by astronomers: a single slender great tower rising from a hill crown, "
    "its summit ringed with slowly turning brass orrery rings, armillary spheres and other astronomical instruments, "
    "the whole city climbing around the tower in terraced rings of pale stone, plazas inlaid with star-chart mosaics, "
    "afternoon light. No clock face, no clock hands. Completely deserted, no people."),
 ('库图拉神殿·独眼丘', "A shamanic shrine of a nomadic steppe people on a lone winter hill: at the hilltop a colossal natural rock formation "
    "shaped like a closed giant eye of a great wolf — weathered grey stone, primal and wild, no architecture — "
    "rings of hide-and-bone totem poles and drum circles below it, a few shaman tents, "
    "winter night with green aurora across the stars. Primitive nomadic style, no temple buildings, no eastern architecture. "
    "Completely deserted, no people."),
 ('帝国铁血', "Underground vaulted battlefield ruins beneath an iron imperial palace: a great brick-vaulted hall where broken pikes, "
    "shields and siege fragments lie fused into the floor, torn faded war banners hanging from the vaults, "
    "a colossal collapsed stone statue of an armored medieval knight-king fallen from its plinth into the rubble, "
    "iron-grey and dried-blood palette, cold shaft of light from a fissure. European medieval style, no eastern architecture. "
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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0fix9"}},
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
    seed = 20266000 + i * 19
    print(f'[{time.strftime("%H:%M:%S")}] v3返修 [{i}/{len(SCENES)}] {name} (seed={seed})', flush=True)
    p = run_one(name, en, seed)
    if p is None:
        p = run_one(name, en, seed + 1)
    if p: manifest[name] = {'seed': seed, 'fix': 'v3零地名', 'time': time.strftime('%m-%d %H:%M')}
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('═══ v3返修完成 ═══', flush=True)
