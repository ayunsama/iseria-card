# -*- coding: utf-8 -*-
"""英灵差分表情 · 最终管线（img2img d0.45 + 裁水印 + 瞳色保护）
7 位英灵 × 5 表情（索利昂/雷恩等用户重跑图到位后单独补跑）
输出 → G:\酒馆\iseria-avatars\heroes\{名字}_{表情}.png
"""
import json, io, sys, time, urllib.request, urllib.parse, os, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from PIL import Image

HOST = 'http://127.0.0.1:8188'
REPO = r'G:\酒馆\iseria-avatars\heroes'
COMFY_INPUT = r'G:\ComfyUI-aki-v3\ComfyUI\input\iseria_heroes'
COMFY_OUTPUT = r'G:\ComfyUI-aki-v3\ComfyUI\output\iseria_heroes'

HEROES = sys.argv[1:] if len(sys.argv) > 1 else ['索菲亚', '伊莉丝', '莉耶芙', '阿丝茉德', '莎提拉', '莉莉娅']
# 索利昂/雷恩：等待用户重跑基准图后补跑
EXPRESSIONS = {
 '平静': '神情平静淡然，眼神平和沉静',
 '微笑': '温柔淡淡的微笑，略带羞涩，眼睛含笑',
 '愤怒': '眉头微皱、眼神锐利带着怒意，嘴角微微下压',
 '悲伤': '眼神低垂哀伤，眼眶微微泛红，神情黯然',
 '惊讶': '眼睛微微睁大，神情惊讶，微微张唇',
}
NEG = ('瞳色变化,眼睛变色,发色变化,五官改变,变形,扭曲,崩坏,模糊,低质量,画风改变,多余人物,'
       '换人,另一个角色,不同的脸')

def prompt_of(exp_desc):
    return ('角色头像，' + exp_desc + '。保持原图角色面容、发型、发色、瞳色与眼睛颜色完全一致，'
            '保持原图服装、构图与画风完全不变，仅改变表情。')

def wf_of(crop_name, exp_desc, seed):
    return {
      '1': {'class_type': 'LoadImage', 'inputs': {'image': 'iseria_heroes/' + crop_name}},
      '2': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'qwen_image_2.1_int8_convrot.safetensors', 'weight_dtype': 'default'}},
      '3': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen3vl_8b_int8_convrot.safetensors', 'type': 'qwen_image', 'device': 'default'}},
      '4': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'qwen_image_2.1_vae_bf16.safetensors'}},
      '11': {'class_type': 'VAEEncode', 'inputs': {'pixels': ['1', 0], 'vae': ['4', 0]}},
      '5': {'class_type': 'CLIPTextEncode', 'inputs': {'text': prompt_of(exp_desc), 'clip': ['3', 0]}},
      '6': {'class_type': 'CLIPTextEncode', 'inputs': {'text': NEG, 'clip': ['3', 0]}},
      '7': {'class_type': 'KSampler', 'inputs': {'model': ['2', 0], 'positive': ['5', 0], 'negative': ['6', 0],
              'latent_image': ['11', 0], 'seed': seed, 'steps': 25, 'cfg': 4.0, 'sampler_name': 'euler',
              'scheduler': 'simple', 'denoise': 0.45}},
      '8': {'class_type': 'VAEDecode', 'inputs': {'samples': ['7', 0], 'vae': ['4', 0]}},
      '9': {'class_type': 'SaveImage', 'inputs': {'images': ['8', 0], 'filename_prefix': 'iseria_heroes/diff_' + str(seed)}},
    }

def api(path, payload=None, timeout=60):
    if payload is None:
        with urllib.request.urlopen(HOST + path, timeout=timeout) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(payload).encode(),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r)

def prep_crop(name):
    src_path = os.path.join(REPO, name + '.png')
    im = Image.open(src_path).convert('RGB')
    w, h = im.size
    if w > 1200:  # 大图才裁水印+缩放；小图仅裁水印
        crop = im.crop((0, 0, int(w * 0.98), int(h * 0.955))).resize((1024, 1024), Image.LANCZOS)
    else:
        crop = im.crop((0, 0, int(w * 0.98), int(h * 0.955)))
    crop_name = name + '_crop.png'
    crop.save(os.path.join(COMFY_INPUT, crop_name))
    return crop_name

def run_one(name, exp, seed):
    out_local = os.path.join(REPO, f'{name}_{exp}.png')
    if os.path.exists(out_local) and os.path.getsize(out_local) > 50000:
        print(f'  {name}_{exp}: 已存在跳过', flush=True); return True
    crop_name = prep_crop(name)
    pid = api('/prompt', {'prompt': wf_of(crop_name, EXPRESSIONS[exp], seed), 'client_id': 'zcode-heroexp'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(6)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error':
                print(f'  {name}_{exp}: ✗ 出错', flush=True); return False
            if st.get('completed'):
                got = [g for nid in h[pid]['outputs'].values() for g in nid.get('images', [])]
                for g in got[:1]:
                    srcp = os.path.join(COMFY_OUTPUT, g.get('subfolder', ''), g['filename'])
                    if not os.path.exists(srcp): srcp = os.path.join(COMFY_OUTPUT, g['filename'])
                    shutil.copy2(srcp, out_local)
                print(f'  {name}_{exp}: ✅ {time.time()-t0:.0f}s', flush=True); return True
        if time.time() - t0 > 1200:
            print(f'  {name}_{exp}: 超时', flush=True); return False

print('═══ 英灵差分表情 × 7位 × 5表情（img2img d0.45）═══', flush=True)
idx = 0
fail = []
for name in HEROES:
    if not os.path.exists(os.path.join(REPO, name + '.png')):
        print(f'跳过 {name}（无基准图）'); continue
    for exp in EXPRESSIONS:
        idx += 1
        print(f'[{time.strftime("%H:%M:%S")}] [{idx}/35] {name}_{exp}', flush=True)
        ok = run_one(name, exp, 20275000 + idx * 17)
        if not ok: fail.append(f'{name}_{exp}')
print(f'═══ 完成33+，失败: {fail if fail else "无"} ═══', flush=True)
