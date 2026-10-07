# -*- coding: utf-8 -*-
"""修复重跑：雷恩 5 表情（提高重绘度+强化表情）+ 索利昂_悲伤（去泛红）
雷恩：基准是大笑脸，低重绘度压不住 → 按表情分级 0.52-0.58
索利昂_悲伤：去掉"眼眶泛红"（导致眼睛变红），改垂目哀伤；负向封死红眼
"""
import json, io, sys, time, urllib.request, os, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
from PIL import Image

HOST = 'http://127.0.0.1:8188'
REPO = r'G:\酒馆\iseria-avatars\heroes'
COMFY_INPUT = r'G:\ComfyUI-aki-v3\ComfyUI\input\iseria_heroes'
COMFY_OUTPUT = r'G:\ComfyUI-aki-v3\ComfyUI\output\iseria_heroes'

NEG = ('瞳色变化,眼睛变色,眼睛变红,红眼,红血丝,发色变化,五官改变,变形,扭曲,崩坏,模糊,低质量,画风改变,'
       '多余人物,换人,另一个角色,不同的脸')

# (英雄, 表情, 重绘度, 表情描述)
TASKS = [
 ('雷恩', '平静', 0.52, '收起笑容，神情平静放松，嘴唇自然闭合，面无表情'),
 ('雷恩', '微笑', 0.48, '嘴角上扬露出轻松愉快的微笑，眼神温和'),
 ('雷恩', '愤怒', 0.58, '浓眉紧锁，怒目圆睁，咬牙切齿，满脸怒意与杀气'),
 ('雷恩', '悲伤', 0.55, '嘴角下垂，眉头微蹙，眼神黯淡落寞，低着头'),
 ('雷恩', '惊讶', 0.56, '双眼睁大，眉毛高高扬起，嘴巴微张，一副吃惊的样子'),
 ('索利昂', '悲伤', 0.50, '神情哀伤低落，嘴角微微下压，眉间微蹙，垂下眼帘，不改变眼睛颜色'),
]

def prompt_of(exp_desc):
    return ('角色头像，' + exp_desc + '。保持原图角色面容、发型、发色、瞳色与眼睛颜色完全一致，'
            '保持原图服装、构图与画风完全不变，仅改变表情。')

def wf_of(crop_name, exp_desc, seed, denoise):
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
              'scheduler': 'simple', 'denoise': denoise}},
      '8': {'class_type': 'VAEDecode', 'inputs': {'samples': ['7', 0], 'vae': ['4', 0]}},
      '9': {'class_type': 'SaveImage', 'inputs': {'images': ['8', 0], 'filename_prefix': 'iseria_heroes/fix_' + str(seed)}},
    }

def api(path, payload=None, timeout=60):
    if payload is None:
        with urllib.request.urlopen(HOST + path, timeout=timeout) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(payload).encode(),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r)

def prep_crop(name):
    src = os.path.join(REPO, name + '.png')
    im = Image.open(src).convert('RGB')
    w, h = im.size
    crop = im.crop((0, 0, int(w*0.98), int(h*0.955)))
    if w > 1200:
        crop = crop.resize((1024, 1024), Image.LANCZOS)
    cn = name + '_crop.png'
    crop.save(os.path.join(COMFY_INPUT, cn))
    return cn

def run_one(name, exp, denoise, seed):
    cn = prep_crop(name)
    pid = api('/prompt', {'prompt': wf_of(cn, next(d for h, e, dn, d in TASKS if h == name and e == exp), seed, denoise),
                          'client_id': 'zcode-fix'})['prompt_id']
    t0 = time.time()
    while True:
        time.sleep(6)
        try: h = api('/history/' + pid)
        except Exception: continue
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error': print(f'  {name}_{exp}: ✗'); return False
            if st.get('completed'):
                got = [g for nid in h[pid]['outputs'].values() for g in nid.get('images', [])]
                for g in got[:1]:
                    srcp = os.path.join(COMFY_OUTPUT, g.get('subfolder', ''), g['filename'])
                    if not os.path.exists(srcp): srcp = os.path.join(COMFY_OUTPUT, g['filename'])
                    shutil.copy2(srcp, os.path.join(REPO, f'{name}_{exp}.png'))
                print(f'  {name}_{exp}(d{denoise}): ✅ {time.time()-t0:.0f}s', flush=True); return True
        if time.time() - t0 > 1200: print(f'  {name}_{exp}: 超时'); return False

print('═══ 修复重跑：雷恩×5 + 索利昂_悲伤 ═══', flush=True)
for i, (name, exp, denoise, _) in enumerate(TASKS, 1):
    print(f'[{time.strftime("%H:%M:%S")}] [{i}/6] {name}_{exp} d{denoise}', flush=True)
    run_one(name, exp, denoise, 20278000 + i * 53)
print('完成', flush=True)
