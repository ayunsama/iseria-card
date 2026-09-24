# -*- coding: utf-8 -*-
"""最近一个月世界书删除审计：文件级删除 + 孤儿文件 + 悬空注册"""
import subprocess, os, re, yaml, datetime

DIR = r'G:\酒馆\编写模板\src\伊瑟利亚大陆'
os.chdir(DIR)

def run(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True).stdout.decode('utf-8', errors='replace')

print('═' * 70)
print('【一】最近一个月删除的世界书文件（git 历史，按提交分组）')
print('═' * 70)
out = run('git log --since="2026-08-24" --diff-filter=D --name-only '
          '--format="C|%h|%ad|%s" --date=format:"%m-%d %H:%M" -- 世界书/')
cur = None
for line in out.split('\n'):
    line = line.strip()
    if not line:
        continue
    if line.startswith('C|'):
        _, h, d, s = line.split('|', 3)
        cur = (h, d, s)
        print('\n■ %s  %s' % (d, s))
    else:
        # git 可能输出转义后的中文路径，尝试解码
        p = line
        if p.startswith('"'):
            p = p.strip('"')
            p = p.encode('utf-8').decode('unicode_escape').encode('latin1').decode('utf-8', errors='replace')
        exists = os.path.exists(p)
        print('   · %s%s' % (p, '   ← 该路径现已不存在' if not exists else '   ← （该路径现已被重新创建）'))

print()
print('═' * 70)
print('【二】孤儿文件：文件在磁盘上、但未挂在 index.yaml（等于没进卡）')
print('═' * 70)
c = open('index.yaml', encoding='utf-8').read()
files_in_index = set(re.findall(r'文件: 世界书/(.+)', c))
orphans = []
for root, dirs, fs in os.walk('世界书'):
    for f in fs:
        rel = os.path.join(root, f).replace('\\', '/').replace('世界书/', '')
        rel_noext = rel[:-5] if rel.endswith('.yaml') else rel
        if rel_noext not in files_in_index and rel not in files_in_index:
            orphans.append(os.path.join(root, f).replace('\\', '/'))
for o in sorted(orphans):
    print('   ·', o)

print()
print('═' * 70)
print('【三】悬空注册：index.yaml 挂了条目、但源文件不存在')
print('═' * 70)
for m in re.finditer(r'- 名称: (.+)\n(?:.+\n)*?        文件: 世界书/(.+)', c):
    name, path = m.group(1), m.group(2)
    if not os.path.exists(os.path.join('世界书', path + '.yaml')):
        print('   ·', name, '→', path + '.yaml (缺失)')
print()
print('审计完成')
