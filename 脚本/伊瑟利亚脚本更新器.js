// 独立于远程脚本启动。即使缓存损坏导致工作台无法打开，也能使用酒馆助手按钮。
(() => {
  const title = '伊瑟利亚脚本更新器';
  const button = '🔄 清缓存并同步更新';
  const names = ['变量结构脚本', '战斗轮脚本', '变量注入脚本', '动态势力控制器',
    '三合一悬浮窗', '交互地图', '紧张度', '世界状态', '产业结算脚本'];
  const repo = 'ayunsama/iseria-ui';
  let busy = false;

  async function request(url) {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response;
  }

  async function download(name, manifest) {
    const path = 'scripts/' + name + '.js';
    const entry = manifest.tree.find(item => item.path === path && item.type === 'blob');
    if (!entry?.size) throw new Error('仓库缺少 ' + path);
    const urls = [
      'https://cdn.jsdelivr.net/gh/' + repo + '@' + manifest.sha + '/' + path,
      'https://raw.githubusercontent.com/' + repo + '/' + manifest.sha + '/' + path,
      'https://fastly.jsdelivr.net/gh/' + repo + '@' + manifest.sha + '/' + path,
    ];
    for (const url of urls) {
      try {
        const bytes = new Uint8Array(await (await request(url)).arrayBuffer());
        if (bytes.length !== entry.size) continue;
        // Git blob 校验。通过局域网 HTTP 使用手机时可能没有 Web Crypto。
        if (globalThis.crypto?.subtle) {
          const header = new TextEncoder().encode('blob ' + bytes.length + '\0');
          const blob = new Uint8Array(header.length + bytes.length);
          blob.set(header);
          blob.set(bytes, header.length);
          const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', blob));
          if (Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== entry.sha) continue;
        }
        const code = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (code.trim() && !/^\s*</.test(code)) return code;
      } catch (error) { console.warn(title, name, error); }
    }
    throw new Error(name + ' 下载或校验失败');
  }

  function replaceCaches(next) {
    const previous = new Map(Array.from(next.keys(), key => [key, localStorage.getItem(key)]));
    const changed = [];
    try {
      for (const [key, code] of next) {
        if (previous.get(key) === code) continue;
        if (code === null) localStorage.removeItem(key);
        else localStorage.setItem(key, code);
        changed.push(key);
      }
    } catch (error) {
      for (const key of changed.reverse()) {
        const old = previous.get(key);
        if (old === null) localStorage.removeItem(key);
        else localStorage.setItem(key, old);
      }
      throw error;
    }
  }

  eventOn(getButtonEvent(button), async () => {
    if (busy) return toastr.info('正在同步，请稍候', title);
    busy = true;
    try {
      toastr.info('正在下载并校验脚本和演武台图鉴…', title);
      const manifest = await (await request('https://api.github.com/repos/' + repo + '/git/trees/main?recursive=1')).json();
      if (!/^[0-9a-f]{40}$/.test(manifest.sha) || !Array.isArray(manifest.tree)) throw new Error('无法读取仓库版本');
      const targets = new Map(names.map(name => ['iseria_cache_' + name + (name === '三合一悬浮窗' ? '_main_v1' : ''), name]));
      targets.set('iseria_pve_db_v3_9', 'pve_roster_db');
      if (localStorage.getItem('iseria_pve_arena_share_code_v1') !== null) {
        targets.set('iseria_pve_arena_share_code_v1', 'PVE竞技场');
        targets.set('iseria_pve_db_v3_6', 'pve_roster_db');
      }
      const files = [...new Set(targets.values())];
      const results = await Promise.allSettled(files.map(name => download(name, manifest)));
      const failure = results.find(r => r.status === 'rejected');
      if (failure) throw failure.reason;
      const next = new Map();
      for (const key of Object.keys(localStorage)) {
        if (/^iseria_cache_(?:自动升级脚本|叙事减负自动化脚本(?:_[a-f0-9]+)?|三合一悬浮窗(?:_main_v\d+)?)$/.test(key)) next.set(key, null);
      }
      for (const [key, name] of targets) next.set(key, results[files.indexOf(name)].value);
      replaceCaches(next);
      toastr.success('已同步至 ' + manifest.sha.slice(0, 7) + '。请保存当前输入并刷新酒馆页面使更新生效。', title, { timeOut: 12000 });
    } catch (error) {
      toastr.error('同步未完成，请检查网络和浏览器存储空间。' + error.message, title);
    } finally { busy = false; }
  });
})();
