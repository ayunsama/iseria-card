# -*- coding: utf-8 -*-
"""使用 ComfyUI k2工作流（Krea 2 Turbo + 5 LoRA）批量重跑全部 35 张原有怪物/BOSS 图 + 首次生成 6 只新增 BOSS 图（共 41 张）
- 原图输出: CG/beasts_k2/{name}.png
- 同步转 JPG 覆盖至图床仓: G:/酒馆/iseria-avatars/beasts/{name}.jpg
- 支持断点续跑（跳过 CG/beasts_k2/ 中已生成的 >50KB 文件）
"""
import json, io, sys, time, urllib.request, urllib.parse, os
from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
BASE = os.path.dirname(os.path.abspath(__file__))
OUTDIR = os.path.join(BASE, 'beasts_k2')
REPO_BEASTS = r'G:\酒馆\iseria-avatars\beasts'
os.makedirs(OUTDIR, exist_ok=True)
os.makedirs(REPO_BEASTS, exist_ok=True)

TRIGGERS = "masterpiece,very aesthetic,Kani2reR,NijiSIS,4x0style"

def build_prompt(subject):
    return (
        f"{TRIGGERS}\n\n"
        f"A highly detailed dark fantasy RPG bestiary illustration of {subject}. "
        f"Dramatic painterly brushwork, rich material textures, atmospheric moody lighting with rim highlights, "
        f"centered imposing portrait framing, crisp readable silhouette against a subtle dark atmospheric studio backdrop, "
        f"epic fantasy monster manual art, no text, no watermark, no frame, no UI."
    )

# 全量 41 张怪物与 BOSS 清单：(文件名不含后缀, 英文视觉描述)
MONSTERS = [
    # ── 1) 新增 6 只 BOSS（优先生成） ──
    ('hei_jing_sheng_mu',
     "the Black-Crystal Madonna, a towering three-meter living obsidian statue formed by fused crystalized cultists in a ruined abbey, "
     "faceless smooth black-crystal Madonna silhouette with clasped praying hands, glowing eerie grey-green liquid mana seeping from chest fissures, "
     "jagged black obsidian crystal shards sprouting from tattered nun robes, ominous sacred horror atmosphere"),
    ('cang_bai_jiao_xing_jia',
     "the Pale Gallows, a colossal haunted wooden-and-iron construct giant assembled from charred oak gallows beams, rusted hanging chains, "
     "hanging iron cage and pale ash wisps, spectral dark energy glowing inside its hollow rib-like timber frame, smoldering embers along blackened wood"),
    ('chen_yuan_ju_chi',
     "the Abyssal Sawtooth Leviathan juvenile, a monstrous deep-sea leviathan beast covered in dark blue-black armored bone plates, "
     "massive tri-split jaws lined with rows of serrated fangs, bioluminescent cyan eyes piercing murky ocean depths, churning foaming whirlpool spray"),
    ('cang_qiong_lei_hui',
     "the Sky-Thunder Beak storm roc, a gigantic ancient tempest eagle-vulture with bronze-like hooked beak and talons, "
     "dark storm-cloud plumage crackling with bright cyan-white lightning arcs along the feather tips, fierce glowing electric eyes, high-altitude thunderclouds"),
    ('shuang_yun_bao_jun',
     "the Frostfall Tyrant, a hulking wingless ancient ice-drake beast of the frozen polar waste, "
     "massive hunched shoulders armored in three overlapping layers of jagged translucent glacial crystal plates, frost-rimmed jaws, freezing blue mist pouring from nostrils"),
    ('rong_lu_can_shen',
     "the Furnace Remnant God, an eight-meter ancient precursor war-golem forged from dark scorched black steel and cracked crystal conduits, "
     "an exposed blazing golden-crimson ancient divine core pulsing with trapped primordial godhood inside its open furnace chest, vents glowing with molten divine fire"),

    # ── 2) 原有 16 种通用杂兵重跑 ──
    ('wolf',
     "an iron-fur wolf monster, a fierce grey wilderness wolf whose fur has hardened into bristling metallic iron-wire needles, "
     "dark steel-grey pelt with faint rust tips, bared fangs, piercing amber eyes"),
    ('direwolf',
     "a massive scarred dire wolf monster, much larger and more savage than an ordinary wolf, dark charcoal fur with old battle scars, "
     "burning amber eyes, heavy muscular shoulders, snarling with wicked fangs"),
    ('bear',
     "a mana-swollen giant bear monster, monstrously enlarged muscles bulging beneath cracked plate-like hardened hide, "
     "patches of moss and stony growths on its broad shoulders, small burning amber eyes"),
    ('tiger',
     "a mana-touched fantasy tiger monster, great muscular beast with ghostly cyan flame markings flickering along dark stripes, "
     "extra saber fangs, heterochromatic glowing amber and pale green eyes"),
    ('leopard',
     "a shadow panther monster, sleek pitch-black predatory panther whose edges dissolve into dark smoky shadow wisps, "
     "glowing pale icy-blue eyes, faint violet shadow aura"),
    ('boar',
     "a savage iron-tusk wild boar monster, bristly dark armored hide, massive curved ivory tusks scarred from combat, "
     "small furious red eyes, heavy muscular snout"),
    ('serpent',
     "a colossal giant dark-scaled serpent monster, massive rearing head and thick coiled neck covered in dark emerald-black iron-like scales, "
     "forked tongue, cold ancient golden vertical pupils, venomous fangs"),
    ('centipede',
     "a giant armored centipede monster, glossy segmented chitin plates in dark amber and obsidian black, "
     "long twitching antennae, curved venomous mandibles dripping green toxin"),
    ('spider',
     "a giant mana-crystal spider monster, massive dark chitin carapace threaded with glowing violet mana-crystal veins, "
     "eight luminous eyes, sharp crystal-tipped legs and silvery webbing"),
    ('lizard',
     "a stone-skin giant lizard monster, heavy reptilian hide mineralized into overlapping grey-ochre stone-slab rock plates flecked with small crystals, "
     "blunt armored head, slit yellow eyes"),
    ('eagle',
     "a majestic giant golden-brown fantasy roc-eagle, sharp hooked bronze-tinted beak, piercing golden eyes, "
     "layered wind-swept noble neck plumage, commanding aerial predator"),
    ('goblin',
     "a feral wildland goblin warrior, mottled dark-green skin with ochre tribal war-paint stripes and scars, "
     "long pointed ears, hooked nose, cruel snarl with crooked sharp teeth, ragged fur hood and bone trophies"),
    ('skeleton',
     "an undead skeleton warrior, weathered ancient bare skull with faint eerie pale-blue soul fire inside hollow eye sockets, "
     "rusted medieval iron gorget and tattered dark shoulder armor"),
    ('undead',
     "a frost-touched undead wight, decaying ash-grey sunken face, faint pale ghost-light in hollow eyes, "
     "tattered dark burial wrappings, tendrils of cold grey graveyard mist"),
    ('ghost',
     "a whispering shade spirit, eerie translucent pale specter face emerging from swirling dark tattered ectoplasm and cold mist, "
     "hollow sorrowful glowing eyes, haunting ethereal presence"),
    ('slime',
     "a giant translucent blue-green gelatinous slime monster, wet reflective glossy blob with a glowing dark arcane core suspended inside, "
     "small rusted dagger and ancient bones half-dissolved within"),
]

def build_k2_api_workflow(pos_text, seed, prefix):
    """严格对齐 G:/ComfyUI-aki-v3/ComfyUI/user/default/workflows/k2工作流.json"""
    return {
        "2": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
        "163": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "krea2", "device": "default"}},
        "247": {"class_type": "UNETLoader", "inputs": {"unet_name": "krea2_turbo_int8_convrot.safetensors", "weight_dtype": "default"}},
        "241": {"class_type": "LoraLoader", "inputs": {"model": ["247", 0], "clip": ["163", 0], "lora_name": "Krea_2_in_real_krea2_3320272_epoch_20.safetensors", "strength_model": 0.6, "strength_clip": 1.0}},
        "242": {"class_type": "LoraLoader", "inputs": {"model": ["241", 0], "clip": ["241", 1], "lora_name": "NIJISIS_krea2_V_2.safetensors", "strength_model": 0.6, "strength_clip": 1.0}},
        "257": {"class_type": "LoraLoader", "inputs": {"model": ["242", 0], "clip": ["242", 1], "lora_name": "krea2-masterpieces-v51.safetensors", "strength_model": 0.6, "strength_clip": 1.0}},
        "262": {"class_type": "LoraLoader", "inputs": {"model": ["257", 0], "clip": ["257", 1], "lora_name": "kazutake-hazano_k2_v1.safetensors", "strength_model": 0.85, "strength_clip": 1.0}},
        "165": {"class_type": "LoraLoader", "inputs": {"model": ["262", 0], "clip": ["262", 1], "lora_name": "krea2-masterpieces-v51.safetensors", "strength_model": 0.7, "strength_clip": 1.0}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": pos_text, "clip": ["165", 1]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["165", 1]}},
        "8": {"class_type": "EmptyLatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "7": {
            "class_type": "KSamplerAdvanced",
            "inputs": {
                "model": ["165", 0],
                "positive": ["4", 0],
                "negative": ["5", 0],
                "latent_image": ["8", 0],
                "add_noise": "enable",
                "noise_seed": seed,
                "steps": 10,
                "cfg": 1.0,
                "sampler_name": "er_sde",
                "scheduler": "simple",
                "start_at_step": 0,
                "end_at_step": 10000,
                "return_with_leftover_noise": "disable"
            }
        },
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["2", 0]}},
        "71": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": f"Krea2/beasts/{prefix}"}},
    }

def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r:
            return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(data).encode('utf-8'),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)

def wait_server(max_wait=180):
    t0 = time.time()
    while time.time() - t0 < max_wait:
        try:
            api('/system_stats')
            print(f'✅ ComfyUI 已就绪 ({time.time()-t0:.1f}s)', flush=True)
            return True
        except Exception:
            time.sleep(2)
    return False

def run_one(name, subj, seed, force=False):
    png_dst = os.path.join(OUTDIR, name + '.png')
    jpg_dst = os.path.join(REPO_BEASTS, name + '.jpg')
    if (not force) and os.path.exists(png_dst) and os.path.getsize(png_dst) > 50000:
        if not os.path.exists(jpg_dst):
            Image.open(png_dst).convert('RGB').save(jpg_dst, 'JPEG', quality=88, optimize=True)
        print(f'  {name}: 已存在，跳过', flush=True)
        return True

    wf = build_k2_api_workflow(build_prompt(subj), seed, name)
    pid = api('/prompt', {'prompt': wf, 'client_id': 'iseria-k2-beasts'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(2)
        try:
            h = api('/history/' + pid)
        except Exception:
            continue
        if pid not in h:
            continue
        st = h[pid].get('status', {})
        if st.get('status_str') == 'error':
            print(f'  {name}: ✗ ComfyUI 执行报错: {st.get("messages", "")}', flush=True)
            return False
        if st.get('completed'):
            for nid, o in h[pid].get('outputs', {}).items():
                for img in o.get('images', []):
                    if img.get('type') != 'output':
                        continue
                    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img.get('subfolder', ''), 'type': 'output'})
                    urllib.request.urlretrieve(HOST + '/view?' + q, png_dst)
                    Image.open(png_dst).convert('RGB').save(jpg_dst, 'JPEG', quality=88, optimize=True)
                    print(f'  {name}: ✅ {time.time()-t0:.1f}s -> {os.path.getsize(jpg_dst)//1024}KB', flush=True)
                    return True
            return False
        if time.time() - t0 > 600:
            print(f'  {name}: ✗ 超时', flush=True)
            return False

if __name__ == '__main__':
    force = '--force' in sys.argv
    if not wait_server():
        print('✗ ComfyUI 未能在规定时间内就绪，退出', flush=True)
        sys.exit(1)
    print(f'═══ K2 工作流跑图 · 共 {len(MONSTERS)} 张（6 新 BOSS + 16 通用杂兵重跑） ═══', flush=True)
    fail = []
    for i, (name, subj) in enumerate(MONSTERS, 1):
        seed = 2026120400 + i * 137
        print(f'[{time.strftime("%H:%M:%S")}] [{i}/{len(MONSTERS)}] {name}', flush=True)
        ok = run_one(name, subj, seed, force=force)
        if not ok:
            ok = run_one(name, subj, seed + 1, force=force)
        if not ok:
            fail.append(name)
    print(f'═══ 全部完成 ({len(MONSTERS)-len(fail)}/{len(MONSTERS)})，失败: {fail if fail else "无"} ═══', flush=True)
    if fail:
        sys.exit(2)
