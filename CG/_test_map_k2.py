# -*- coding: utf-8 -*-
"""使用纯 K2 底模（不挂二次元人物 LoRA）跑奇幻世界地图效果测试
输出目录: CG/map_test/{name}.png
"""
import json, io, sys, time, urllib.request, urllib.parse, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
BASE = os.path.dirname(os.path.abspath(__file__))
OUTDIR = os.path.join(BASE, 'map_test')
os.makedirs(OUTDIR, exist_ok=True)


def build_k2_base_workflow(pos_text, seed, prefix, width=1600, height=896):
    """纯 K2 底模工作流（移除全部二次元人物向 LoRA），沿用 Krea 2 Turbo 原生采样参数"""
    return {
        "2": {"class_type": "VAELoader", "inputs": {"vae_name": "qwen_image_vae.safetensors"}},
        "163": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen3vl_4b_int8_convrot.safetensors", "type": "krea2", "device": "default"}},
        "247": {"class_type": "UNETLoader", "inputs": {"unet_name": "krea2_turbo_int8_convrot.safetensors", "weight_dtype": "default"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": pos_text, "clip": ["163", 0]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["163", 0]}},
        "8": {"class_type": "EmptyLatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "7": {
            "class_type": "KSamplerAdvanced",
            "inputs": {
                "model": ["247", 0],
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
        "71": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": f"Krea2/map_test/{prefix}"}},
    }


TESTS = [
    (
        "01_parchment_handdrawn",
        "A top-down orthogonal 2D fantasy world map drawn on warm aged vintage parchment paper, "
        "classic medieval RPG cartography style with fine sepia ink linework and delicate muted watercolor washes. "
        "The map depicts a grand fantasy continent surrounded by ocean waters with delicate coastal ripple lines: "
        "a frozen glacier mountain range in the far north, vast golden grasslands and winding rivers across the center, "
        "a lush emerald ancient forest in the east, a dark volcanic ash wasteland in the south, and scattered archipelagos across western seas. "
        "Tiny hand-drawn topographic mountain peaks, tree clusters, stone fortresses, harbors, and faint dotted trade routes. "
        "Clean flat map surface, strictly no text, no words, no letters, no place names, no modern UI, no frame border.",
        2026121001,
    ),
    (
        "02_painted_fantasy_atlas",
        "A high-detail top-down 2D illustrated fantasy RPG world atlas map in rich painterly tabletop cartography style, "
        "combining crisp warm parchment coastlines with vivid atmospheric terrain colors. "
        "From north to south: snow-covered alpine ridges and ice fjords in the north, fertile rolling hills, golden steppes and grand river basins in the heartland, "
        "glowing emerald elven woodlands in the southeast, floating sky archipelago clusters off the coast, a deep sapphire ocean with subtle compass lines, "
        "and a scorched crimson-obsidian volcanic peninsula in the southwest. "
        "Tiny illustrated medieval walled cities, castles, stone bridges, ports, and forests seen from a top-down cartographic perspective. "
        "Strictly clean blank map without any text, without labels, without letters, without characters, no watermark.",
        2026121002,
    ),
]


def api(path, data=None):
    if data is None:
        with urllib.request.urlopen(HOST + path, timeout=60) as r:
            return json.load(r)
    req = urllib.request.Request(
        HOST + path,
        data=json.dumps(data).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def wait_server(max_wait=240):
    t0 = time.time()
    while time.time() - t0 < max_wait:
        try:
            api('/system_stats')
            print(f'✅ ComfyUI 已就绪 ({time.time()-t0:.1f}s)', flush=True)
            return True
        except Exception:
            time.sleep(3)
    return False


if __name__ == '__main__':
    if not wait_server():
        print('✗ ComfyUI 未能在规定时间内就绪，退出', flush=True)
        sys.exit(1)
    for name, prompt, seed in TESTS:
        dst = os.path.join(OUTDIR, f'{name}.png')
        print(f'[{time.strftime("%H:%M:%S")}] 生成 {name} (1600x896, 纯 K2 底模)...', flush=True)
        wf = build_k2_base_workflow(prompt, seed, name, width=1600, height=896)
        pid = api('/prompt', {'prompt': wf, 'client_id': 'iseria-map-test'})['prompt_id']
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
                sys.exit(2)
            if st.get('completed'):
                for _, o in h[pid].get('outputs', {}).items():
                    for img in o.get('images', []):
                        if img.get('type') != 'output':
                            continue
                        q = urllib.parse.urlencode({
                            'filename': img['filename'],
                            'subfolder': img.get('subfolder', ''),
                            'type': 'output',
                        })
                        urllib.request.urlretrieve(HOST + '/view?' + q, dst)
                        print(f'  {name}: ✅ {time.time()-t0:.1f}s -> {dst} ({os.path.getsize(dst)//1024}KB)', flush=True)
                break
            if time.time() - t0 > 600:
                print(f'  {name}: ✗ 超时', flush=True)
                sys.exit(3)
    print('🎉 纯 K2 底模地图样本全部生成完毕', flush=True)
