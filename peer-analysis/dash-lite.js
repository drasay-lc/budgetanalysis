/* A small stand-in for the Claude dashboard runtime, so the degree dashboards run as plain pages.
   Each page sets window.DASH = { datasets: { id: 'file.csv' }, params: {...} } before loading this file. */
(function () {
  const cfg = window.DASH || {}, files = cfg.datasets || {};
  const loaded = {}, calcs = {}, draws = {}, listeners = [];
  let params = Object.assign({}, cfg.params || {}), pending = 0, timer = null;
  try { const h = decodeURIComponent(location.hash.slice(1)); if (h.startsWith('{')) Object.assign(params, JSON.parse(h)); } catch (e) { /* ignore a bad hash */ }
  const dash = window.dash = {
    colors: ['var(--dc0)', 'var(--dc1)', 'var(--dc2)', 'var(--dc3)', 'var(--dc4)', 'var(--dc5)', 'var(--dc6)'],
    data(id) {
      if (id in files) return loaded[id] || { status: 'loading', data: [] };
      const c = calcs[id];
      if (!c) return { status: 'error', data: [], error: 'unknown source ' + id };
      if (c.cache) return c.cache;
      const ins = c.inputs.map((i) => dash.data(i));
      if (ins.some((d) => d.status === 'error')) return { status: 'error', data: [] };
      if (ins.some((d) => d.status !== 'ok')) return { status: 'loading', data: [] };
      try { c.cache = { status: 'ok', data: c.fn(...ins.map((d) => d.data)) }; } catch (e) { console.error(id, e); c.cache = { status: 'error', data: [], error: String(e) }; }
      return c.cache;
    },
    calc(id, o) { calcs[id] = o; },
    draw(name, fn) {
      if (fn) { (draws[name] = draws[name] || []).push(fn); runOne(name, fn); return; }
      for (const f of draws[name] || []) runOne(name, f);
    },
    params: () => params,
    setParams(p) {
      params = Object.assign({}, params, p);
      try { history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(params))); } catch (e) { /* not allowed here */ }
      refresh();
    },
    onData(fn) { listeners.push(fn); try { fn(); } catch (e) { console.error(e); } },
    setLink() {},
  };
  function runOne(name, fn) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { fn(el); } catch (e) { console.error('draw ' + name, e); } });
  }
  function refresh() {
    for (const c of Object.values(calcs)) delete c.cache;
    listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    for (const [n, fs] of Object.entries(draws)) fs.forEach((f) => runOne(n, f));
  }
  for (const [id, f] of Object.entries(files)) {
    pending++;
    d3.csv(f).then((rows) => { loaded[id] = { status: 'ok', data: rows }; })
      .catch((e) => { loaded[id] = { status: 'error', data: [], error: String(e) }; })
      .finally(() => { if (--pending === 0) refresh(); });
  }
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return; lastW = window.innerWidth;
    clearTimeout(timer); timer = setTimeout(() => { for (const [n, fs] of Object.entries(draws)) fs.forEach((f) => runOne(n, f)); }, 150);
  });
})();
