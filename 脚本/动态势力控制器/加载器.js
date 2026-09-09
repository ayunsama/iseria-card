// 伊瑟利亚 · 动态势力控制器 — 远程加载器
// 真实代码: github.com/ayunsama/iseria-ui@main/scripts/动态势力控制器.js
// 更新方式: 推送仓库后, 玩家刷新酒馆页面即生效(?t=时间戳绕过CDN缓存)
const _yzMirrors = [
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/动态势力控制器.js',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/动态势力控制器.js',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/动态势力控制器.js',
];
let _yzOk = false, _yzErr;
for (const _yzUrl of _yzMirrors) {
  try {
    const _r = await fetch(_yzUrl + '?t=' + Date.now(), { cache: 'no-store' });
    if (!_r.ok) throw new Error('HTTP ' + _r.status);
    const _code = await _r.text();
    // 双策略：import() 承载 ESM(含顶层await)；失败回退全局 eval 兜底宽松模式脚本
    try {
      await import(_yzUrl + '?t=' + Date.now());
    } catch (_me) {
      console.warn('[伊瑟利亚外链脚本] 模块方式失败, 改用全局执行:', _me);
      (0, eval)(_code);
    }
    _yzOk = true;
    console.info('[伊瑟利亚外链脚本] 动态势力控制器 加载成功');
    break;
  } catch (_e) {
    _yzErr = _e;
    console.warn('[伊瑟利亚外链脚本] 镜像失败:', _yzUrl, _e);
  }
}
if (!_yzOk) toastr.error('动态势力控制器 外链加载失败：' + (_yzErr?.message || _yzErr) + '（三个镜像均不可达，请检查网络）', '伊瑟利亚脚本');
