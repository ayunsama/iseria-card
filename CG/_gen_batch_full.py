# -*- coding: utf-8 -*-
"""P0 全量批次：余下53张（风格A·概念CG，无人硬约束）
输出 → CG/成品/{地点名}.png（文件名即白名单协议名=未来CDN名）
断点续跑：目标已存在(>50KB)则跳过
"""
import json, io, sys, time, urllib.request, urllib.parse, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
BASE = os.path.dirname(os.path.abspath(__file__))
OUTDIR = os.path.join(BASE, '成品')
os.makedirs(OUTDIR, exist_ok=True)

STYLE = ("Mature epic fantasy concept art, hand-painted digital painting, visible confident brushwork, "
         "graphic shapes, detailed believable architecture, atmospheric perspective, volumetric light, "
         "muted earthy palette with warm highlights, 16:9 cinematic composition")
NEG = ("photorealistic, photograph, photo, hyperrealism, 3d render, octane render, "
       "chibi, cartoon, cute, caricature, toy-like, miniature scale, childish, "
       "chinese temple, chinese statue, pagoda, east asian temple architecture, buddha, stone lion, "
       "text, watermark, signature, blurry, lowres, oversaturated, UI elements, "
       "people, person, human figures, characters, crowds, human silhouettes, riders")
NOFIG = "Completely deserted, no people, no figures."

# (地点名[=白名单协议名], 英文主体描述)
SCENES = [
 # ── 莫尔加纳 6 ──
 ('铁锚营', "An adventurer outpost camp on ashen tidal flats of the corrupted demon continent, built from shipwreck hulls and stacked stone, "
    "reinforced palisade, watch scaffold tower, equipment tents and supply crates, ominous purple magic-tide fog rolling in from the horizon, grey dead sea. " + NOFIG),
 ('外缘·潮息带', "The outer rim of the corrupted demon continent: an ashen-grey tidal flats shoreline, "
    "the tide glowing faint poisonous purple, forests of twisted dead trees, half-buried ruins of an old monitoring station, perpetual dusk gloom. " + NOFIG),
 ('蚀骨域', "The bone-corroded mid-layer plains of the demon continent: barren land calcified white like exposed bone, "
    "cracked earth veins, scattered colossal ancient bones, a dark purple slowly swirling sky pressing low, distant jagged peaks. " + NOFIG),
 ('深层·黯渊', "The lightless deep layer of the demon continent: bottom of a vast abyss canyon in near total darkness, "
    "the only light from veins of purple mana crystals in the canyon walls, colossal ancient beast bone silhouettes looming in the black. " + NOFIG),
 ('朽龙巢', "The decayed dragon's lair deep in the abyss: miles of ground covered in grey-white dragon bone fragments like a bone shingle beach, "
    "ribcage arcs towering like cathedral ruins, the distant hunched silhouette of an immense decayed dragon, absolute dead silence. " + NOFIG),
 ('魔王巢穴', "The demon lord's core nest: a colossal organic structure like a mountain-sized black heart, "
    "pulsing abyss-blood colored light veins across membrane walls, twisted biome growths, a throne of fused bone and crystal at its base. " + NOFIG),
 # ── 乌尔坎 6 ──
 ('新梅萨利亚', "A young colonial port town on the east coast of a newly found continent: wooden palisade being replaced by stone walls mid-construction, "
    "scaffolding, anchored sailing ships, dirt main street with inns and company offices, dense alien jungle pressing in from the background hills. " + NOFIG),
 ('蓝光谷', "A highland valley at night on the new continent: exposed magic ore veins glowing vivid blue along the rock faces, "
    "the glow reflecting in a stream, a small prospectors' camp with lanterns at the valley mouth, alien jungle silhouettes under starlight. " + NOFIG),
 ('泥心城', "A mud-brick city at the confluence of two jungle rivers on the new continent: terraced mud walls and thatch, "
    "a great step-pyramid temple of the earth father at the center, causeways over the river, encircling dense green jungle, humid golden light. " + NOFIG),
 ('沉木城', "A hidden swamp settlement on the roots of half-submerged ancient giant trees at the edge of great marsh and woodlands: "
    "wooden houses perched on sprawling root platforms connected by rope bridges, hanging vines, thick green mist, dark still water below. " + NOFIG),
 ('希索拉之巢', "The highest sacred site of the lizard folk deep in inland jungle: a colossal coiled serpent form built of ancient stone, "
    "natural hot spring steam rising around it, moss and vines, shafts of green light through the canopy, offerings of shed scales at its base. " + NOFIG),
 ('帝国堡', "A stone military fortress of the empire on the southeast coast of the new continent: angular bastions, imperial banners, "
    "rune-lamp floodlights, a spontaneous bazaar of stalls and wagons clustered outside the closed gate, jungle beyond. " + NOFIG),
 # ── 帝国 4 ──
 ('瓦尔海姆', "The empire's greatest magic-industrial city: skyline buried under thousands of chimneys, "
    "permanent blue-grey crystal dust haze in the air, a single bright purification array light column rising from the research institute core district, "
    "workers' quarter silhouettes below, day-as-night gloom. " + NOFIG),
 ('格伦茨堡', "The empire's eastern triple-wall fortress city on the border: three concentric ring walls, "
    "arrays of mounted magic cannons between the rings, giant pressure engine pipes and steam, military rail terminus with armored trains unloading. " + NOFIG),
 ('克洛恩港', "The empire's southern naval harbor: several iron-grey warships moored in a neat line along fortified quays, "
    "anti-spy rune light grids over the water, crane towers and an ore pumping station pipeline, strictly militarized waterfront. " + NOFIG),
 ('布伦纳', "The empire's industrialized grain belt: gigantic state farm complexes on flat plains, "
    "rune-driven half-automated harvest machinery lines in endless fields, barracks-like barns and grain elevators, military grid roads. " + NOFIG),
 # ── 希尔凡蒂尔 2 ──
 ('祈祷林', "The prayer grove of the elves: a perfect ring of one hundred ancient silver firs enclosing a natural circular altar clearing, "
    "soft ceremonial glow hovering in the air, pristine primeval forest around, fireflies of mana. " + NOFIG),
 ('星辉书库', "The great elven library west of the World Tree: ancient knowledge halls grown inside and around colossal living tree roots, "
    "space-folded endless shelves of scrolls, silver-white radiance, floating ladder platforms. " + NOFIG),
 # ── 多尔海姆 2 ──
 ('大锻炉', "The Great Forge heart of the dwarven capital: a sixty-meter tall single forge hall, "
    "an eternal furnace blazing at its base, a council hall on iron buttresses above the flames, chains and colossal bellows, sparks rising like inverse rain. " + NOFIG),
 ('铁门镇', "The dwarven mountain-pass gate town at the largest southern pass: heavy stone trade gate in the mountain wall, "
    "a dividing wall between outer foreign quarter and inner kin quarter, parked trade wagons and stacked goods, watch towers on the cliffs above. " + NOFIG),
 # ── 尼弗海姆 3 ──
 ('寒铁镇', "A cold-iron mining town at the southern rim of the eternal frozen waste: mine entrance timbered into a black ore vein, "
    "crude forge chimneys smoking, sled tracks in deep snow, low heavy stone buildings half buried in drifts, aurora above. " + NOFIG),
 ('猎火镇', "A hunting rally town at the southern edge of the ice plain: rings of hearth fire pits, fur-hide tents in rows, "
    "drying racks with hides and meat, sleds and hunting gear, drift smoke rising straight in still polar air. " + NOFIG),
 ('祖灵冰原', "The ancestral spirit ice plain, holiest site of the dragonkin in the deep north: "
    "colossal ancient dragon bone interments standing in rows across the endless ice like ivory spires, "
    "green aurora curtains across the starry polar night, absolute silence. " + NOFIG),
 # ── 涅瑞廷 2 ──
 ('珊瑚市', "The coral city of the sea-folk at three hundred meters underwater: architecture grown from living coral in warm colors, "
    "bioluminescent street lighting, streams of bubbles, a grand market plaza of shell and pearl, sunbeams filtering down from far above. " + NOFIG),
 ('潮汐岛·莫尔纳斯', "A low flat islet of the sea-folk in a calm near sea at night: half-submerged coral-stone buildings where streets double as canals, "
    "a raised dry central terrace with merchant houses, the surrounding water glowing with bioluminescent plankton rings under moonlight. " + NOFIG),
 # ── 阿尔比恩 3 ──
 ('格洛斯特', "The ducal fortress city of the west march: a powerful castle above a rain-soaked medieval town in misty hills and valleys, "
    "border banners on the walls, arrow-straight pass roads climbing toward the eastern frontier, wet slate roofs, moody drizzle. " + NOFIG),
 ('白崖修道院', "A monastery atop white chalk cliffs above a steel-grey sea: pale stone cloisters and a modest bell tower, "
    "grass cliff-top, breaking waves far below, gulls, twilight with a last beam of light. " + NOFIG),
 # ── 卡兰蒂亚 5 ──
 ('阿尔卡纳', "The autonomous tower city of the Clock Tower: a colossal brass-and-stone clock tower at the center, "
    "the whole city spiraling up around it in rings, exposed gears and astronomical rings on the tower, plaza of orreries. " + NOFIG),
 ('费里亚', "The shipbuilding capital of the city-states: dry docks stretching in rows along the coast for miles, "
    "wooden keels and ribs of half-built sailing ships in scaffold frames, towering cranes, timber yards, rope walks. " + NOFIG),
 ('诺瓦港', "The westernmost port facing the newly found continent: a boom town harbor, "
    "two or three ocean-going caravels moored at the far quay, colonial company offices with flags and banners, "
    "recruitment stalls and supply depots, adventurous golden light. " + NOFIG),
 ('奥里安', "The financial capital of the city-states: a great domed banking hall as the skyline's crown, "
    "elegant arcaded commercial streets, counting-house towers, fountains and merchant squares, refined afternoon prosperity. " + NOFIG),
 ('拉庞', "The labyrinth city built over a sunken predecessor: a medieval hill town whose heart is a great bell tower, "
    "sealed ancient dungeon gates in the lowest street levels, rope-and-marker survey stations, quiet ominous undertone beneath ordinary life. " + NOFIG),
 # ── 艾瑟尔邦联 2 ──
 ('星风岛', "The observatory island of the sky-folk: astronomy domes and great brass telescopes on a floating island's crown, "
    "star-chart garden instruments, a meteorological spire, brilliant starry night with the milky way, other islands as dark silhouettes. " + NOFIG),
 ('风港镇', "The ground relay town beneath the floating islands: a lift terrace with cranes and mooring masts climbing toward the islands overhead, "
    "a cloud-base market town of stone and canvas at the foot of cliffs, floating islands drifting above in evening light. " + NOFIG),
 # ── 乌尔加特 3 ──
 ('风牙镇', "The greatest trade town of the orc steppe at a route junction: an open-air trading plaza with a horse auction ring, "
    "stone-and-timber trading houses (the only fixed buildings), caravan wagons and horse pens, the slave market's closed northern quarter, dust and steppe wind. " + NOFIG),
 ('库图拉神殿·独眼丘', "The highest shrine of the orc wolf father on a lone hill: a colossal natural rock formation shaped like a closed giant eye at the hilltop, "
    "rings of shaman tent circles below, bone totems and drum fires, winter night with aurora like a wolf's breath. " + NOFIG),
 ('鹰巢镇', "A vertical town on a three-hundred-foot cliff: watchtower and beacon fire on the clifftop, "
    "cave dwellings and rope-ladder balconies honeycombing the cliff face, beast pens and turf roofs at the cliff base, high windy light. " + NOFIG),
 # ── 通用 1 ──
 ('冒险者公会', "The great hall of the adventurer guild headquarters: a vast timber-and-stone hall, "
    "a towering notice board covered with bounty papers, a long reception counter, hearth fire, weapon racks, map tables with candles, warm welcoming interior. " + NOFIG),
 # ── 迷宫 7 ──
 ('沉钟回廊', "The sunken bell corridors beneath the labyrinth city: an entire ancient harbor city drowned beneath the earth, "
    "its colossal bell tower tilted into bedrock, eerie blue-green water light in drowned streets, still black water mirroring. " + NOFIG),
 ('钢核地脉', "Abandoned magic-tech proving grounds beneath the industrial city: a colossal rune pressure engine melted through bedrock, "
    "orange molten mana veins in fissures, warped steel galleries, hazard seals glowing. " + NOFIG),
 ('渊冰深井', "A deep well at the bottom of a polar glacier crevasse: precursor ruins sealed in blue ice, "
    "carved monoliths half absorbed by the glacier, cold blue cathedral ice caverns, falling snow. " + NOFIG),
 ('渊蚀根冠', "The corrupted root crown beneath the World Tree: a vast underground network of colossal silver-white roots, "
    "one front of the roots darkened and twisted by creeping purple-black corruption, the boundary glowing where silver meets void. " + NOFIG),
 ('银叶古殿', "The precursor hall of woven forest light in deep ancient woodland: a stone hall overgrown yet perfect, "
    "silver-leaf motifs carved across every surface, light shafts through the canopy striking the altar, moss and quiet. " + NOFIG),
 ('风骸迷窟', "A labyrinth of fallen sky on the northwest wasteland: wreckage of a crashed floating island in shards and arcs across the plain, "
    "wind-eroded white stone ribs, perpetual wind and dust, half-buried plaza of the dead island. " + NOFIG),
 ('圣辉陵窟', "The royal catacomb entrance beneath the holy capital: a gothic stone stair descending to the holy radiance gate, "
    "sealed bronze doors glowing dim gold, knight effigies along the walls, candle vigil lights. " + NOFIG),
 # ── 秘境 6 ──
 ('神龙陨落', "The reef where the last true dragon fell: scattered islets at a strait, ancient land-bridge ruin stumps in the sea, "
    "a colossal dragon skeleton arched out of the water in the mist, slow grey waves, mournful grandeur. " + NOFIG),
 ('圣女的终祷', "The sealed prayer room beneath the cliff monastery: a small vaulted stone chamber, "
    "an empty kneeling cushion before a simple altar, one ray of first grace light falling from a high slit window, vigil candles. No person present. " + NOFIG),
 ('帝国铁血', "The old battlefield vaulted ruins beneath the imperial palace: broken pikes and shields fused into the floor, "
    "torn banners of the founding war, a colossal collapsed statue of the first emperor, iron-grey and dried-blood palette. " + NOFIG),
 ('圣光之初', "The crypt where holy light first answered: a humble abandoned chapel's underground vault, "
    "cracked stone altar, the first faint beam of golden light entering absolute darkness through a fissure, dust motes. " + NOFIG),
 ('该死的命运', "A rain-night back alley in the port lower town: a sewer grate at the alley's end, wet cobblestones, "
    "a single guttering lantern, crooked half-timbered houses closing in, reflections in puddles, lonely and defiant mood. " + NOFIG),
 ('裂痕之战', "The scorched black earth at the corruption's edge: a perfect circle of burnt barren ground where nothing grows, "
    "the fourth hero's shattered shield fragments scattered and half buried, drifting ash, a colorless dead sky. " + NOFIG),
 # ── 小世界 1 ──
 ('埃雷松', "The knightly small-world of Ember: a proper medieval stone castle on a green plain with tournament field, "
    "black forest edge and distant snow mountains, torch-and-candle era with no industry, crisp clear daylight. " + NOFIG),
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
      "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "p0full"}},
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

print(f'═══ P0 全量批次 · {len(SCENES)} 张 ═══', flush=True)
done, fail = [], []
for i, (name, en) in enumerate(SCENES, 1):
    seed = 20263000 + i * 11
    dst = os.path.join(OUTDIR, name + '.png')
    if os.path.exists(dst) and os.path.getsize(dst) > 50000:
        print(f'  [{i}/{len(SCENES)}] {name}: 已存在，跳过', flush=True); done.append(dst); continue
    print(f'[{time.strftime("%H:%M:%S")}] [{i}/{len(SCENES)}] 开始 {name} (seed={seed})', flush=True)
    p = run_one(name, en + '. ' + STYLE, seed)
    if p is None:
        print(f'  {name}: 重试', flush=True)
        p = run_one(name, en + '. ' + STYLE, seed + 1)
    if p: done.append(p); manifest[name] = {'seed': seed, 'en': en, 'time': time.strftime('%m-%d %H:%M')}
    else: fail.append(name)
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

print(f'═══ 完成 {len(done)}/{len(SCENES)}，失败: {fail if fail else "无"} ═══', flush=True)
