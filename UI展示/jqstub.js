// 演示环境：jQuery 极简桩（供展示页的模板脚本使用）
(function () {
  function wrap(nodes) {
    var o = {
      length: nodes.length,
      each: function (fn) { nodes.forEach(function (n, i) { fn.call(n, i, n); }); return o; },
      addClass: function (c) { nodes.forEach(function (n) { n.classList.add(c); }); return o; },
      removeClass: function (c) { nodes.forEach(function (n) { n.classList.remove(c); }); return o; },
      toggleClass: function (c) { nodes.forEach(function (n) { n.classList.toggle(c); }); return o; },
      text: function (v) { if (v === undefined) return nodes[0] ? nodes[0].innerText : ''; nodes.forEach(function (n) { n.innerText = v; }); return o; },
      html: function (v) { if (v === undefined) return nodes[0] ? nodes[0].innerHTML : ''; nodes.forEach(function (n) { n.innerHTML = v; }); return o; },
      val: function (v) { if (v === undefined) return nodes[0] ? nodes[0].value : ''; nodes.forEach(function (n) { n.value = v; }); return o; },
      attr: function (k, v) { if (v === undefined) return nodes[0] ? nodes[0].getAttribute(k) : null; nodes.forEach(function (n) { n.setAttribute(k, v); }); return o; },
      removeAttr: function (k) { nodes.forEach(function (n) { n.removeAttribute(k); }); return o; },
      css: function () { return o; },
      prop: function (k, v) { if (v === undefined) return nodes[0] ? nodes[0][k] : undefined; nodes.forEach(function (n) { n[k] = v; }); return o; },
      is: function () { return false; }, hasClass: function () { return false; },
      find: function (s) { var r = []; nodes.forEach(function (n) { r = r.concat([].slice.call(n.querySelectorAll(s))); }); return wrap(r); },
      parent: function () { var r = []; nodes.forEach(function (n) { if (n.parentElement) r.push(n.parentElement); }); return wrap(r); },
      closest: function (s) { var r = []; nodes.forEach(function (n) { var h = n.closest(s); if (h) r.push(h); }); return wrap(r); },
      on: function (ev, fn) { nodes.forEach(function (n) { ev.split(' ').forEach(function (e) { n.addEventListener(e, fn); }); }); return o; },
      off: function () { return o; },
      append: function (h) { nodes.forEach(function (n) { if (typeof h === 'string') n.insertAdjacentHTML('beforeend', h); else n.appendChild(h); }); return o; },
      prepend: function (h) { nodes.forEach(function (n) { if (typeof h === 'string') n.insertAdjacentHTML('afterbegin', h); else n.insertBefore(h, n.firstChild); }); return o; },
      empty: function () { nodes.forEach(function (n) { n.innerHTML = ''; }); return o; },
      trigger: function (ev) { nodes.forEach(function (n) { n.dispatchEvent(new Event(ev)); }); return o; },
      ready: function (fn) { fn(); return o; },
      get: function (i) { return nodes[i]; },
      fadeIn: function () { return o; }, fadeOut: function () { return o; },
      show: function () { return o; }, hide: function () { return o; },
      slideDown: function () { return o; }, slideUp: function () { return o; }
    };
    return o;
  }
  var _$ = function (sel) {
    if (typeof sel === 'function') { try { sel(_$(document)); } catch (e) { console.error('[demo $]', e); } return wrap([]); }
    if (sel === document || sel === window) return wrap([sel]);
    if (typeof sel === 'string') return wrap([].slice.call(document.querySelectorAll(sel)));
    if (sel && sel.nodeType) return wrap([sel]);
    return wrap([]);
  };
  _$.ajax = function () { return { done: function () { return this; }, fail: function () { return this; }, always: function () { return this; } }; };
  _$.each = function (o, fn) { if (Array.isArray(o)) o.forEach(function (v, i) { fn(i, v); }); else Object.keys(o || {}).forEach(function (k) { fn(k, o[k]); }); return o; };
  _$.extend = function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; for (var k in s) t[k] = s[k]; } return t; };
  _$.isArray = Array.isArray;
  window.$ = _$;
  window.jQuery = _$;
})();
