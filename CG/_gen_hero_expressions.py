# -*- coding: utf-8 -*-
"""英灵差分表情 · Qwen 图像编辑工作流（原图作参照，TextEncodeQwenImage21）
9 位英灵 × 5 表情：平静/微笑/愤怒/悲伤/惊讶
—— 等用户重跑索利昂/雷恩后再整体执行（保持基准统一）
输出 → G:\酒馆\iseria-avatars\heroes\{名字}_{表情}.png（随后上传仓库）
"""
import json, io, sys, time, urllib.request, urllib.parse, os, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

HOST = 'http://127.0.0.1:8188'
COMFY_INPUT = r'G:\ComfyUI-aki-v3\ComfyUI\input\iseria_heroes'
COMFY_OUTPUT = r'G:\ComfyUI-aki-v3\ComfyUI\output\iseria_heroes'
DEST = r'G:\酒馆\iseria-avatars\heroes'

HEROES = ['雷恩', '索利昂', '索菲亚', '伊莉丝', '莉耶芙', '阿丝茉德', '莎提拉', '莉莉娅', '第五代英灵']
EXPRESSIONS = {
 '平静': '脸上带着平静淡然的神情，眼神平和',
 '微笑': '露出温柔淡淡的微笑，眼角含笑',
 '愤怒': '眉头紧皱、眼神锐利充满怒意',
 '悲伤': '眼神低垂、神情哀伤，眼眶微微泛红',
 '惊讶': '眼睛微微睁大、神情惊讶，微微张唇',
}

def edit_prompt(exp_desc):
    return ('保持人物的姿势、构图、服装、发型、五官特征、背景与画风完全一致，'
            '仅将表情改为：' + exp_desc + '。不要改变任何其它细节，不要改变画风。')

def build_wf(fname, pos, seed, resolution=1024):
    return {
      '1': {'class_type': 'LoadImage', 'inputs': {'image': 'iseria_heroes/' + fname}},
      '2': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'qwen_image_2.1_int8_convrot.safetensors', 'weight_dtype': 'default'}},
      '3': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen3vl_8b_int8_convrot.safetensors', 'type': 'qwen_image', 'device': 'default'}},
      '4': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'qwen_image_2.1_vae_bf16.safetensors'}},
      '5': {'class_type': 'TextEncodeQwenImage21', 'inputs': {'clip': ['3', 0], 'prompt': pos, 'negative_prompt': '',
              'resolution': resolution, 'vae': ['4', 0], 'images': {'image_1': ['1', 0]}}},
      '6': {'class_type': 'KSampler', 'inputs': {'model': ['2', 0], 'positive': ['5', 0], 'negative': ['5', 1],
              'latent_image': ['5', 2], 'seed': seed, 'steps': 25, 'cfg': 1, 'sampler_name': 'euler',
              'scheduler': 'simple', 'denoise': 1}},
      '7': {'class_type': 'VAEDecode', 'inputs': {'samples': ['6', 0], 'vae': ['4', 0]}},
      '8': {'class_type': 'SaveImage', 'inputs': {'images': ['7', 0], 'filename_prefix': 'iseria_heroes/' + fname.replace('.png', '')}},
    }

def api(path, payload=None, timeout=60):
    if payload is None:
        with urllib.request.urlopen(HOST + path, timeout=timeout) as r: return json.load(r)
    req = urllib.request.Request(HOST + path, data=json.dumps(payload).encode(),
                                 headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r)

def wait_done(pid, timeout=1800):
    t0 = time.time()
    while time.time() - t0 < timeout:
        h = api('/history/' + pid)
        if pid in h:
            e = h[pid]
            if e.get('status', {}).get('status_str') == 'error':
                raise RuntimeError('error: ' + json.dumps(e.get('status', {}))[:300])
            if e.get('outputs'):
                return e['outputs']
        time.sleep(6)
    raise TimeoutError(pid)

def main():
    os.makedirs(COMFY_INPUT, exist_ok=True)
    os.makedirs(DEST, exist_ok=True)
    # 1) 从图床拉取最新英灵头像（CDN main）到 ComfyUI input
    for name in HEROES:
        url = 'https://cdn.jsdelivr.net/gh/ayunsama/iseria-avatars@main/heroes/' + urllib.parse.quote(name) + '.png'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            open(os.path.join(COMFY_INPUT, name + '.png'), 'wb').write(data)
            print(f'基准图就绪: {name}.png ({len(data)//1024}KB)')
        except Exception as ex:
            print(f'✗ {name} 下载失败: {str(ex)[:60]}')
    # 2) 逐人逐表情
    idx = 0
    for name in HEROES:
        fname = name + '.png'
        if not os.path.exists(os.path.join(COMFY_INPUT, fname)):
            print(f'跳过 {name}（无基准图）'); continue
        for exp, desc in EXPRESSIONS.items():
            idx += 1
            out_name = f'{name}_{exp}'
            local = os.path.join(DEST, out_name + '.png')
            if os.path.exists(local) and os.path.getsize(local) > 50000:
                print(f'  {out_name}: 已存在跳过'); continue
            print(f'[{idx}] {out_name} …', flush=True)
            try:
                pid = api('/prompt', {'prompt': build_wf(fname, edit_prompt(desc), 20271000 + idx * 13), 'client_id': 'zcode-hero'})['prompt_id']
                outs = wait_done(pid)
                got = [g for nid in outs.values() for g in nid.get('images', []) if g.get('type') == 'output']
                for g in got[:1]:
                    srcp = os.path.join(COMFY_OUTPUT, g.get('subfolder', ''), g['filename'])
                    if not os.path.exists(srcp):
                        srcp = os.path.join(COMFY_OUTPUT, g['filename'])
                    shutil.copy2(srcp, local)
                    print(f'  ✅ {out_name}')
            except Exception as ex:
                print(f'  ✗ {out_name}: {str(ex)[:80]}')
    print('═══ 差分批量完成，产物在', DEST, '═══')

if __name__ == '__main__':
    main()
