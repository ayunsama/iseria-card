// 伊瑟利亚 · 三合一悬浮窗 — 远程加载器（仓库外链 + 本地缓存秒开 + 一键检查更新）
// 真实代码: https://github.com/ayunsama/iseria-ui/blob/main/scripts/三合一悬浮窗.js
const _yzKey = 'iseria_cache_三合一悬浮窗_main_v1';
try {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith('iseria_cache_三合一悬浮窗') && k !== _yzKey) localStorage.removeItem(k);
  }
} catch (_ce) {}
const _yzMirrors = [
  'https://cdn.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/三合一悬浮窗.js',
  'https://fastly.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/三合一悬浮窗.js',
  'https://testingcf.jsdelivr.net/gh/ayunsama/iseria-ui@main/scripts/三合一悬浮窗.js',
  'https://raw.githubusercontent.com/ayunsama/iseria-ui/main/scripts/三合一悬浮窗.js',
];

async function _yzFetchLatest() {
  for (const _yzUrl of _yzMirrors) {
    try {
      const _r = await fetch(_yzUrl + '?t=' + Date.now(), { cache: 'no-store' });
      if (!_r.ok) continue;
      const _code = await _r.text();
      if (_code && _code.includes('__HUB_VER')) return _code;
    } catch (_e) {}
  }
  return null;
}

async function _yzRun(_code, _src) {
  try {
    (0, eval)(_code);
    return true;
  } catch (_e2) {
    console.warn('[伊瑟利亚外链脚本] ' + _src + ' eval失败, 尝试Blob模块:', _e2);
    try {
      const _burl = URL.createObjectURL(new Blob([_code], { type: 'text/javascript' }));
      await import(_burl);
      return true;
    } catch (_be) { return false; }
  }
}

// 供演武台顶栏「🔄 检查更新」按钮手动触发强制更新
const _yzCheckUpdate = async () => {
  let _old = null;
  try { _old = localStorage.getItem(_yzKey); } catch (_e) {}
  const _code = await _yzFetchLatest();
  if (!_code) return 'offline';
  if (_old && _code === _old) return 'latest';
  try {
    if (localStorage.getItem(_yzKey) !== _old) return 'latest';
    localStorage.setItem(_yzKey, _code);
  } catch (_le) { return 'offline'; }
  return 'updated';
};
try {
  window.__ISERIA_PVE_CHECK_UPDATE__ = _yzCheckUpdate;
  if (window.parent && window.parent !== window) window.parent.__ISERIA_PVE_CHECK_UPDATE__ = _yzCheckUpdate;
} catch (_e) {}

let _yzCached = null;
try { _yzCached = localStorage.getItem(_yzKey); } catch (_e) {}
let _yzBooted = false;
if (_yzCached) {
  _yzBooted = await _yzRun(_yzCached, '本地缓存');
  if (!_yzBooted) try { if (localStorage.getItem(_yzKey) === _yzCached) localStorage.removeItem(_yzKey); _yzCached = null; } catch (_e) {}
}
if (!_yzBooted) {
  const _code = await _yzFetchLatest();
  if (_code) {
    try { if (localStorage.getItem(_yzKey) === _yzCached) localStorage.setItem(_yzKey, _code); } catch (_le) {}
    _yzBooted = await _yzRun(_code, 'CDN');
  }
  if (!_yzBooted && typeof toastr !== 'undefined') {
    toastr.error('三合一悬浮窗 外链加载失败，请检查网络或镜像连通性', '伊瑟利亚脚本');
  }
} else {
  setTimeout(async () => {
    const _code = await _yzFetchLatest();
    if (_code && _code !== _yzCached) {
      try {
        if (localStorage.getItem(_yzKey) !== _yzCached) return;
        localStorage.setItem(_yzKey, _code);
      } catch (_le) { return; }
      if (typeof toastr !== 'undefined') toastr.info('工作台与演武台有新版本，刷新页面后生效', '伊瑟利亚脚本');
    }
  }, 1500);
}
