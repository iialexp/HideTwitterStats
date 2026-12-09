/* Controls shared by the popup and the options page: switches, row clicks and the stat list. */
(function (root) {
  const S = root.VeilSettings;

  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }

  function patchFor(path, value) {
    const keys = path.split('.');
    const out = {};
    let cur = out;
    keys.slice(0, -1).forEach((k) => { cur = cur[k] = {}; });
    cur[keys[keys.length - 1]] = value;
    return out;
  }

  /* Clicking a switch, or anywhere on its row, flips the setting and saves it at once. */
  function bindToggles(getState, save) {
    document.addEventListener('click', (e) => {
      const toggle = e.target.closest('.toggle[data-setting]');
      const row = e.target.closest('[data-row-for]');
      const path = toggle ? toggle.dataset.setting : row && row.dataset.rowFor;
      const state = getState();
      if (!path || !state) return;
      save(patchFor(path, !getPath(state, path)));
    });
  }

  function renderToggles(s) {
    document.querySelectorAll('.toggle[data-setting]').forEach((t) => {
      t.setAttribute('aria-checked', String(!!getPath(s, t.dataset.setting)));
    });
  }

  function buildStats(rootEl, save) {
    rootEl.textContent = '';
    for (const group of S.STATS) {
      const g = document.createElement('div');
      g.className = 'stat-group';
      const gl = document.createElement('p');
      gl.className = 't-label-sm c-tertiary';
      gl.textContent = group.group;
      g.appendChild(gl);
      rootEl.appendChild(g);
      for (const item of group.items) {
        const row = document.createElement('label');
        row.className = 'stat';
        row.innerHTML =
          '<span class="checkbox">' +
            '<input type="checkbox">' +
            '<span class="box"><span class="icon icon-check" aria-hidden="true"></span></span>' +
            '<span class="t-body-md c-primary"></span>' +
          '</span>' +
          '<span class="stat-value"></span>';
        row.querySelector('.t-body-md').textContent = item.label;
        const input = row.querySelector('input');
        input.dataset.stat = item.id;
        input.addEventListener('change', () => save({ analyticsStats: { [item.id]: input.checked } }));
        rootEl.appendChild(row);
      }
    }
  }

  function renderStats(rootEl, s) {
    rootEl.classList.toggle('off', !s.hide.analytics);
    rootEl.querySelectorAll('input[data-stat]').forEach((input) => {
      const id = input.dataset.stat;
      const hidden = !!s.analyticsStats[id];
      input.checked = hidden;
      const slot = input.closest('.stat').querySelector('.stat-value');
      slot.textContent = '';
      slot.className = 'stat-value';
      if (hidden) {
        // The veiled number stands in for the digits.
        const v = document.createElement('i');
        v.className = 'veiled md';
        slot.appendChild(v);
      } else if (s.analyticsSeen && s.analyticsSeen[id]) {
        // A stat you chose to see: the last value Veil read on x.com.
        slot.classList.add('t-body-md', 'c-tertiary');
        slot.textContent = s.analyticsSeen[id];
      }
    });
  }

  root.VeilControls = { getPath, patchFor, bindToggles, renderToggles, buildStats, renderStats };
})(window);
