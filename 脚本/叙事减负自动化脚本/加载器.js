// 伊瑟利亚 · 叙事减负自动化脚本 v2.6 — 远程加载器（版本化缓存 + 四镜像容灾）
// 真实代码: github.com/ayunsama/iseria-ui@845bcab/scripts/叙事减负自动化脚本.js
// v2.6 升级: 全面修复边界别名防误扣血、多段/豁免1-to-1拦截、瞬死防拉起、文本顺位骰池与双通道防重入
const _yzVer = '845bcab';
const _yzKey = 'iseria_cache_叙事减负自动化脚本_' + _yzVer;
const _yzMirrors = [
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
  'https://raw.githubusercontent.com/ayunsama/iseria-ui/' + _yzVer + '/scripts/%E5%8F%99%E4%BA%8B%E5%87%8F%E8%B4%9F%E8%87%AA%E5%8A%A8%E5%8C%96%E8%84%9A%E6%9C%AC.js',
];
// 清理旧版缓存键，确保升级即刻生效
try { localStorage.removeItem('iseria_cache_叙事减负自动化脚本'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_edb8f8c'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_5f0040a'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_44da64c'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_cf5d13e'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_5578fed'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_d23f98d'); localStorage.removeItem('iseria_cache_叙事减负自动化脚本_de229a6'); } catch (_ce) {}
async function _yzRun(_code, _src) {
  try {
    const _burl = URL.createObjectURL(new Blob([_code], { type: 'text/javascript' }));
    await import(_burl);
    return true;
  } catch (_be) {
    console.warn('[伊瑟利亚外链脚本] ' + _src + ' Blob模块失败, 回退全局执行:', _be);
    try { (0, eval)(_code); return true; } catch (_e2) { return false; }
  }
}
let _yzCached = null;
try { _yzCached = localStorage.getItem(_yzKey); } catch (_e) {}
let _yzBooted = false;
if (_yzCached) {
  _yzBooted = await _yzRun(_yzCached, '本地缓存');
  if (_yzBooted) console.info('[伊瑟利亚外链脚本] 叙事减负自动化脚本 v2.6 缓存启动成功');
  else try { localStorage.removeItem(_yzKey); } catch (_e) {}
}
if (!_yzBooted) {
  let _yzErr;
  for (const _yzUrl of _yzMirrors) {
    try {
      const _r = await fetch(_yzUrl + '?t=' + Date.now(), { cache: 'no-store' });
      if (!_r.ok) throw new Error('HTTP ' + _r.status);
      const _code = await _r.text();
      try { localStorage.setItem(_yzKey, _code); } catch (_le) {}
      _yzBooted = await _yzRun(_code, 'CDN');
      if (_yzBooted) { console.info('[伊瑟利亚外链脚本] 叙事减负自动化脚本 v2.6 加载成功'); break; }
    } catch (_e) { _yzErr = _e; console.warn('[伊瑟利亚外链脚本] 镜像失败:', _yzUrl, _e); }
  }
  if (!_yzBooted && typeof toastr !== 'undefined') toastr.error('叙事减负自动化脚本 外链加载失败：' + (_yzErr?.message || _yzErr), '伊瑟利亚脚本');
}