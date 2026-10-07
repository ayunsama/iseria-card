# -*- coding: utf-8 -*-
"""P0 抽样批次：12 张（风格A·概念CG），覆盖10势力+迷宫+小世界
断点续跑：目标 png 已存在则跳过。产物 → CG/抽样/，附 manifest.json 与总览拼图
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '抽样')
os.makedirs(OUTDIR, exist_ok=True)

STYLE = ("Stylized concept art, game environment concept design, digital matte painting, "
         "atmospheric perspective, volumetric god rays, muted earthy palette with warm highlights, "
         "loose confident brushwork, ArtStation trending quality, 16:9 cinematic composition")
NEG = "text, watermark, signature, blurry, lowres, oversaturated, photograph, people in foreground, UI elements"

# (序号, 中文文件名, 英文场景主体描述)
SCENES = [
 (1, '艾森格拉德', "Eisengrad, capital of the Aldernan Empire in a dark industrial fantasy world. "
    "A vertically class-divided megacity: the clean upper city on a windward high plateau behind a shimmering monsoon barrier, "
    "dominated by the iron-grey fortress palace 'Iron Crown'; the lower city drowning in smog between forests of exhaust stacks where hundreds of thousands live in slums; "
    "a central magic-train station with steel rails radiating to the horizon, black-yellow magic exhaust rising. Overcast, oppressive grandeur, wide establishing shot."),
 (2, '星辉王廷·艾尔希安', "Elthian, the starlight royal court of the elves, a vertical city built around the trunk of a colossal World Tree. "
    "Tiered palaces, cloisters and hanging bridges carved into the giant trunk and branches, living-wood architecture glowing with soft silver-white radiance, "
    "no artificial lights, ancient primeval forest spreading below the canopy, fireflies of mana drifting. Serene, sacred, dreamlike twilight."),
 (3, '铁心城', "Ironheart City, the dwarven capital inside a gigantic cavern two hundred meters underground. "
    "Concentric city tiers around a central Great Forge whose ever-burning furnace bathes everything in warm orange; "
    "the cavern ceiling inlaid with thousands of rune-light stones like a starry sky; steam pipes, giant gear elevators, smoke and hammer sparks, "
    "stout stone architecture in dwarf proportions. Cozy monumental underground grandeur."),
 (4, '霜牙城', "Frostfang City, capital of the dragonkin in the far north polar night. "
    "A basin city within a glacier canyon, low heavy black-stone buildings reinforced with cold iron, no city walls, "
    "at the center an ever-burning 'Dragon Breath Furnace' glowing warm against the eternal night, aurora curtains across the starry sky, "
    "blizzard wind, drift smoke rising straight. Harsh, stoic, majestic cold palette with one warm heart."),
 (5, '深渊王庭', "The Abyssal Court 'Eye of Nereus', the deep-sea palace of the sea-folk queen at twelve thousand meters depth. "
    "A colossal structure in the form of a slowly blinking eye, uncertain whether architecture or living being, "
    "abyssal indigo-black water, faint bioluminescent veins across organic spires, marine snow drifting down, "
    "crushing pressure and absolute darkness beyond the palace light. Eerie, sacred, unfathomable deep-sea wonder."),
 (6, '梅萨利亚', "Messalia, the greatest port city of the merchant city-states in a Mediterranean fantasy world. "
    "Warm white-stone and terracotta skyline, harbor crowded with over three hundred sailing merchant ships, forest of masts, "
    "upper city of trade-family mansions on terraced hills, bustling lower harbor markets and quays, "
    "the adventurer guild headquarters hall prominent on the main quay. Golden afternoon light, lively, prosperous."),
 (7, '艾瑟尔', "Aethel, the main floating island of the sky-folk confederation, three thousand feet above an endless sea of clouds. "
    "Light white-stone architecture with open-air platforms and cliff plank roads, winged folk landing terraces on every rooftop, "
    "no walls, wind and sunlight, other floating islands drifting in the distance above the glowing cloud sea. Airy, bright, sublime high-altitude serenity."),
 (8, '乌尔加特', "Urgat, the Great Khan's tent capital of the orc horde on the golden steppe. "
    "A colossal royal tent supported by thirty-six giant beast-bone pillars at the center, "
    "concentric rings of clan tents, shaman tents and campfires around it, "
    "a forest of black stone steles carved with fang marks standing to the north, riders patrolling the outer ring at dusk. "
    "Raw, brutal, awe-inspiring nomadic grandeur."),
 (9, '赤岩城', "Crimson Rock City, the sun throne of the lizard kingdom on the red-earth plateau of a newly found continent. "
    "A tiered terraced city carved into rust-red canyon cliffs, a great step-pyramid throne temple crowning the highest terrace, "
    "harsh equatorial sunlight, heat haze, feathered banners, jungle green visible far below the canyon rim. Ancient, fierce, monumental."),
 (10, '裂隙之门', "The Gate of Rift, the largest known precursor ruin entrance embedded in a mountain wall of the corrupted demon-continent. "
    "A colossal metal gate of unknown make, its engraved runes still faintly glowing, bone-strewn approach slope, "
    "ominous dark purple sky with a slowly swirling rift above the peaks, low-angle heroic composition. Menacing, mysterious, epic scale."),
 (11, '无光倒影井', "The Well of Lightless Reflection, a sacrificial abyss at the bottom of a red-rock canyon. "
    "A thirty-foot-wide vertical shaft mouth ringed by ancient bones, dried blood stains and crude totem pillars, "
    "faint blue-glowing bone piles at the rim, absolute pitch-black depth below with something vast barely suggested, "
    "single shaft of pale light from the canyon above. Dread, silence, cosmic horror."),
 (12, '凯坦', "Kaitan, a desert small-world of golden sand sea and bronze river civilization. "
    "Two sacred rivers cutting green oasis bands through endless dunes, a great oasis city of colossal stone and bronze, "
    "sun-temple pyramids and obelisks gleaming bronze under the scorching sun, palm groves, camel caravans on the dune ridge, "
    "heat shimmer. Ancient, majestic, sun-drenched epic."),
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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0sample"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)

def run_one(name, pos, seed, attempt=1):
    pid = api('/prompt', {'prompt': workflow(pos, NEG, seed), 'client_id': 'zcode-p0'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(5)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid not in h: continue
        status = h[pid].get('status', {})
        if status.get('status_str') == 'error':
            print(f'  {name}: ✗ 执行出错', flush=True)
            return None
        if status.get('completed'):
            for nid, o in h[pid]['outputs'].items():
                for img in o.get('images', []):
                    if img.get('type') != 'output': continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder',''), 'type': 'output'})
                    dst = os.path.join(OUTDIR, name + '.png')
                    urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                    print(f'  {name}: ✅ {time.time()-t0:.0f}s', flush=True)
                    return dst
            return None
        if time.time() - t0 > 1800:
            print(f'  {name}: ✗ 超时30min', flush=True); return None

manifest_path = os.path.join(OUTDIR, 'manifest.json')
manifest = {}
if os.path.exists(manifest_path):
    manifest = json.load(open(manifest_path, encoding='utf-8'))

print('═══ P0 抽样批次 · 12 张 · 风格A概念CG ═══', flush=True)
done, fail = [], []
for idx, name, en in SCENES:
    seed = 20261100 + idx * 7
    fname = f'{idx:02d}_{name}'
    dst = os.path.join(OUTDIR, fname + '.png')
    if os.path.exists(dst) and os.path.getsize(dst) > 50000:
        print(f'  {fname}: 已存在，跳过', flush=True); done.append(dst); continue
    print(f'[{time.strftime("%H:%M:%S")}] 开始 {fname} (seed={seed})', flush=True)
    p = run_one(fname, en + '. ' + STYLE, seed)
    if p is None:
        print(f'  {fname}: 重试一次', flush=True)
        p = run_one(fname, en + '. ' + STYLE, seed + 1)
    if p: done.append(p); manifest[fname] = {'seed': seed, 'en': en, 'time': time.strftime('%m-%d %H:%M')}
    else: fail.append(fname)
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# 总览拼图 3×4
try:
    from PIL import Image, ImageDraw, ImageFont
    TW, TH, LBL = 672, 384, 44
    pad = 10
    canvas = Image.new('RGB', (TW*3 + pad*4, (TH+LBL)*4 + pad*5), (24,24,28))
    draw = ImageDraw.Draw(canvas)
    try: font = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 26)
    except: font = ImageFont.load_default()
    for i, (idx, name, en) in enumerate(SCENES):
        f = os.path.join(OUTDIR, f'{idx:02d}_{name}.png')
        if not os.path.exists(f): continue
        im = Image.open(f).resize((TW, TH), Image.LANCZOS)
        r, c = divmod(i, 3)
        x, y = pad + c*(TW+pad), pad + r*(TH+LBL+pad)
        draw.text((x+6, y+6), f'{idx:02d} {name}', fill=(240,220,160), font=font)
        canvas.paste(im, (x, y+LBL))
    canvas.save(os.path.join(OUTDIR, '抽样总览.png'))
    print('总览拼图 → 抽样/抽样总览.png', flush=True)
except ImportError:
    print('(无PIL，跳过拼图)', flush=True)

print(f'═══ 完成 {len(done)}/12，失败: {fail if fail else "无"} ═══', flush=True)
