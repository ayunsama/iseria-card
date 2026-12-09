# -*- coding: utf-8 -*-
"""使用纯 K2 底模 + 第一版手绘羊皮纸风格（img2img 低降噪严格对齐）批量生成全套 12 张地图
- 底座原图: CG/maps_old/{key}.jpg
- 成图 PNG: CG/maps_k2/{key}.png
- 复用已有实测通过图: base_d52.png -> base.png, empire_d55.png -> empire.png
- 自动导出 JPG & WebP 至 G:/酒馆/iseria-ui/maps/
"""
import json, io, sys, time, urllib.request, urllib.parse, os, shutil
from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
BASE = os.path.dirname(os.path.abspath(__file__))
OLD_DIR = os.path.join(BASE, 'maps_old')
TEST_DIR = os.path.join(BASE, 'map_test')
OUTDIR = os.path.join(BASE, 'maps_k2')
UI_MAPS = r'G:\酒馆\iseria-ui\maps'
UI_PROCESSED = os.path.join(UI_MAPS, 'processed')
os.makedirs(OUTDIR, exist_ok=True)
os.makedirs(UI_MAPS, exist_ok=True)
os.makedirs(UI_PROCESSED, exist_ok=True)

COMMON_STYLE = (
    "A top-down 2D hand-drawn antique fantasy map drawn on warm aged vintage parchment paper, "
    "classic medieval RPG cartography style with fine sepia ink linework and delicate muted watercolor washes. "
    "Strictly preserve the exact terrain layout, coastlines, water bodies, landmarks, and coordinates of the input map, "
    "while refining all terrains, architecture, roads, forests, and oceans into crisp museum-grade parchment cartography. "
    "Clean flat map surface, strictly no text, no words, no letters, no labels, no watermark."
)

MAPS = [
    ('base', 0.52,
     "World atlas continent view: keep the long northern white ice shelf, snowy northern ridge, "
     "narrow elongated island continent on the far left edge, ochre northwest steppes, lush central river basin, "
     "eastern coastal cliffs, and dark spiky volcanic wasteland island in the bottom-right corner."),
    ('empire', 0.55,
     "Western human empire regional map: keep the central grand walled capital citadel, smoky western industrial foundry "
     "with chimneys and railway tracks, northern snow mountain passes, northeastern star-fortress, farmland fields, and southeastern seaport."),
    ('albion', 0.53,
     "Eastern feudal kingdom regional map: keep the central royal capital citadel with grand cathedral towers on the river highland, "
     "western mountain border fortress wall, rolling hills, scattered stone castles and towns, white chalk cliffs on the northeast coast "
     "with abbey buildings, northern bleak moorland keep, and busy southern seaports and shipyards."),
    ('kallantia', 0.53,
     "Southern free-city confederation coastal map: keep the winding golden coastline and deep harbors, "
     "grand maritime port metropolis in the center bay, western shipbuilding yards, towering arcane clocktower academy city, "
     "vineyard hills, inland ancient labyrinth city in the north, crescent bay resort town, and eastern cape lighthouse."),
    ('dornheim', 0.53,
     "Northern dwarven subterranean mountain kingdom cutaway map: keep the rugged snow-capped alpine peaks across the upper ridge, "
     "surface mountain-pass fortresses and trade towns at the foothills, massive concentric circular underground stone cavern capital "
     "in the center illuminated by a blazing towering Great Forge furnace, brewery caverns, and glowing pale-blue mithril veins in the deepest level."),
    ('urgat', 0.53,
     "Northwestern orcish nomadic steppe map: keep the vast windswept ochre grasslands and dry gullies, "
     "great nomadic khagan encampment ringed with bone-pillar tents on the central hill, sacred black ancestor monolith forest to the north, "
     "giant cyclops-rock sacred mound to the west, cliff-carved eagle dwellings on the east ridge, and southern stone fortress and mountain pass."),
    ('silvantir', 0.53,
     "Northeastern elven ancient forest map: keep the towering luminous Starlight World-Tree with vertical treetop city at the center, "
     "twelve slender barrier-rune spires arranged in a grand circle around the forest, tranquil silver-leaf lake with ancient lakeside temple, "
     "scattered woodland glades, winding singing creeks, and the muted ash-purple cursed outer corruption forest belt along the border."),
    ('aether', 0.53,
     "High-altitude floating sky archipelago map above swirling cloud seas: keep the large central elliptical floating island with sky-council amphitheater "
     "and wind-core sanctuary, surrounding smaller drifting sky-islands including an observatory island and crystalline wind-stone mining islets, "
     "and the sunny highland ground plateau port visible below the clouds."),
    ('nereitin', 0.52,
     "Southeastern sea-folk ocean depth cross-section map: keep the surface canal-island port at the top amid ocean waves, "
     "and below the water surface descending through luminous turquoise coral reef city, deep ocean trench fortress guarding a canyon gate, "
     "abyssal council chamber, and bioluminescent deep-sea queen palace at the dark ocean floor."),
    ('niflheim', 0.53,
     "Far-north eternal winter dragonborn kingdom map: keep the snow-locked glacial canyon basin with the low heavy stone capital "
     "warmed by a blazing central Dragonbreath Furnace, mining and hunting outposts along the southern snow line, "
     "a natural ice bridge spanning blue glaciers, frozen ancestor battleground fields in the deep north, and the solitary northernmost ice peak."),
    ('morgana', 0.53,
     "Southeastern demon-tide wasteland island map: keep the four concentric corruption zones on the shattered jagged island—outer coastal driftwood camps "
     "along calm shores, cracked crimson-rust ruined outer ring with broken monolith gates, dark violet abyssal inner ring with bone nests and mists, "
     "and the jagged black obsidian citadel spire glowing with molten red fissures at the exact center."),
    ('ulkan', 0.53,
     "Far-west elongated New Continent map: keep the stepped ancient lizardfolk stone pyramid cities and red-rock plateau in the west, "
     "dense emerald central jungle with coiled-serpent stone sanctuary and tribal river settlements, "
     "eastern coastal colonial stone forts and harbors, glowing blue crystal hills in the northeast, and flooded mangrove tree-city in the southern swamp."),
]


def upload_image(filepath, remote_name):
    boundary = '----IseriaBatchMapBoundary8821'
    with open(filepath, 'rb') as f:
        raw = f.read()
    body = (
        f'--{boundary}\r\n'
        f'Content-Disposition: form-data; name="image"; filename="{remote_name}"\r\n'
        f'Content-Type: image/jpeg\r\n\r\n'
    ).encode('utf-8') + raw + f'\r\n--{boundary}--\r\n'.encode('utf-8')
    req = urllib.request.Request(
        HOST + '/upload/image',
        data=body,
        headers={'Content-Type': f'multipart/form-data; boundary={boundary}'},
    )
    return json.load(urllib.request.urlopen(req, timeout=60))['name']


def sync_to_ui(key, png_path):
    im = Image.open(png_path).convert('RGB')
    jpg_dst = os.path.join(UI_MAPS, f'{key}.jpg')
    im.save(jpg_dst, 'JPEG', quality=90, optimize=True)
    webp_name = 'world.webp' if key == 'base' else f'{key}.webp'
    webp_dst = os.path.join(UI_PROCESSED, webp_name)
    im.save(webp_dst, 'WEBP', quality=88)
    return os.path.getsize(jpg_dst) // 1024


def build_img2img_wf(img_name, prompt, denoise, seed, key):
    return {
        "2": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
        "163": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "krea2", "device": "default"}},
        "247": {"class_type": "UNETLoader", "inputs": {"unet_name": "krea2_turbo_int8_convrot.safetensors", "weight_dtype": "default"}},
        "10": {"class_type": "LoadImage", "inputs": {"image": img_name}},
        "11": {"class_type": "VAEEncode", "inputs": {"pixels": ["10", 0], "vae": ["2", 0]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["163", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["163", 0]}},
        "7": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["247", 0], "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["11", 0],
                "seed": seed, "steps": 10, "cfg": 1.0, "sampler_name": "er_sde", "scheduler": "simple", "denoise": denoise
            }
        },
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["2", 0]}},
        "71": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": f"Krea2/maps_final/{key}"}},
    }


def main():
    force = '--force' in sys.argv
    # 复用已经实测满意的 base_d52 和 empire_d55
    precomputed = {
        'base': os.path.join(TEST_DIR, 'base_d52.png'),
        'empire': os.path.join(TEST_DIR, 'empire_d55.png'),
    }
    for k, src in precomputed.items():
        dst = os.path.join(OUTDIR, f'{k}.png')
        if (not os.path.exists(dst)) and os.path.exists(src):
            shutil.copy2(src, dst)
            kb = sync_to_ui(k, dst)
            print(f'♻ 复用实测成图 {k} -> {kb}KB JPG', flush=True)

    urllib.request.urlopen(HOST + '/system_stats', timeout=10)
    print(f'═══ 纯 K2 底模 · 12 张对齐地图批量生成 ═══', flush=True)

    for idx, (key, denoise, specific) in enumerate(MAPS, 1):
        png_dst = os.path.join(OUTDIR, f'{key}.png')
        if (not force) and os.path.exists(png_dst) and os.path.getsize(png_dst) > 100000:
            kb = sync_to_ui(key, png_dst)
            print(f'[{idx:02d}/12] {key}: 已存在，已同步 UI ({kb}KB)', flush=True)
            continue

        old_path = os.path.join(OLD_DIR, f'{key}.jpg')
        in_name = upload_image(old_path, f'iseria_src_{key}.jpg')
        prompt = f'{COMMON_STYLE}\n\n{specific}'
        seed = 2026121050 + idx * 101
        wf = build_img2img_wf(in_name, prompt, denoise, seed, key)
        print(f'[{time.strftime("%H:%M:%S")}] [{idx:02d}/12] 生成 {key} (denoise={denoise})...', flush=True)
        pid = json.load(urllib.request.urlopen(urllib.request.Request(
            HOST + '/prompt',
            data=json.dumps({'prompt': wf, 'client_id': 'iseria-maps-all'}).encode('utf-8'),
            headers={'Content-Type': 'application/json'}
        ), timeout=60))['prompt_id']

        t0 = time.time()
        while True:
            time.sleep(2)
            try:
                h = json.load(urllib.request.urlopen(HOST + '/history/' + pid, timeout=60))
            except Exception:
                continue
            if pid not in h:
                continue
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error':
                print(f'  ✗ {key} 报错: {st.get("messages")}', flush=True)
                sys.exit(2)
            if st.get('completed'):
                for _, o in h[pid].get('outputs', {}).items():
                    for img in o.get('images', []):
                        if img.get('type') != 'output':
                            continue
                        q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder', ''), 'type': 'output'})
                        urllib.request.urlretrieve(HOST + '/view?' + q, png_dst)
                        kb = sync_to_ui(key, png_dst)
                        print(f'  ✅ {key} ({time.time()-t0:.1f}s) -> {kb}KB JPG', flush=True)
                        break
                break
            if time.time() - t0 > 600:
                print(f'  ✗ {key} 超时', flush=True)
                sys.exit(3)

    print('🎉 全部 12 张严格对齐手绘羊皮纸地图生成并同步完毕！', flush=True)


if __name__ == '__main__':
    main()
