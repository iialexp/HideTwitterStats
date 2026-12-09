/* Veil Bio feed, page side. Runs in the page (MAIN world) because only the page sees X's own
   data. It reads author bios from the timeline data X already downloads (no extra requests)
   and passes { handle: { text, loc } } to content.js. Nothing leaves your browser. */
(function () {
  if (window.__veilBios) return;
  window.__veilBios = true;

  function collect(node, out, depth) {
    if (!node || typeof node !== 'object' || depth > 60) return;
    if (Array.isArray(node)) { for (const n of node) collect(n, out, depth + 1); return; }
    const legacy = node.legacy;
    if (legacy && typeof legacy === 'object' && (node.__typename === 'User' || node.rest_id)) {
      const handle = (node.core && node.core.screen_name) || legacy.screen_name;
      const bio = typeof legacy.description === 'string' ? legacy.description
        : node.profile_bio && typeof node.profile_bio.description === 'string' ? node.profile_bio.description : null;
      if (handle && bio !== null) {
        const name = (node.core && node.core.name) || legacy.name || '';
        const loc = (node.location && typeof node.location.location === 'string' && node.location.location)
          || (typeof legacy.location === 'string' ? legacy.location : '');
        out[handle.toLowerCase()] = { text: name + '\n' + bio, loc }; // bio + display name, and profile location
      }
    }
    for (const k in node) {
      const v = node[k];
      if (v && typeof v === 'object') collect(v, out, depth + 1);
    }
  }

  function handle(url, text) {
    if (!/\/graphql\/|\/i\/api\//.test(url || '') || !text || text[0] !== '{') return;
    let data;
    try { data = JSON.parse(text); } catch (e) { return; }
    const out = {};
    collect(data, out, 0);
    if (Object.keys(out).length) window.postMessage({ source: 'veil-bios', bios: out }, location.origin);
  }

  const origFetch = window.fetch;
  window.fetch = function () {
    const p = origFetch.apply(this, arguments);
    const req = arguments[0];
    const url = typeof req === 'string' ? req : req && req.url;
    p.then((res) => { if (/\/graphql\/|\/i\/api\//.test(url || '')) res.clone().text().then((t) => handle(url, t)).catch(() => {}); }).catch(() => {});
    return p;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__veilUrl = String(url);
    return origOpen.apply(this, arguments);
  };
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', () => {
      if (!/\/graphql\/|\/i\/api\//.test(this.__veilUrl || '')) return;
      try {
        const t = this.responseType === '' || this.responseType === 'text' ? this.responseText
          : this.responseType === 'json' ? JSON.stringify(this.response) : null;
        handle(this.__veilUrl, t);
      } catch (e) { /* not text */ }
    });
    return origSend.apply(this, arguments);
  };
})();
