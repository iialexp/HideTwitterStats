/* Popup: switches save to chrome.storage right away; details sit one level down. */
(function () {
  const S = window.VeilSettings;
  const C = window.VeilControls;
  let state = null;

  if (new URLSearchParams(location.search).has('frame')) document.documentElement.classList.add('framed');

  const statsEl = document.getElementById('stats');

  function render(s) {
    state = s;
    S.applyTheme(s.theme);
    C.renderToggles(s);

    document.getElementById('focus-title').textContent = s.focus ? 'Focus is on' : 'Focus is off';
    document.getElementById('focus-summary').textContent = S.summary(s);
    document.getElementById('hides-count').textContent = S.hiddenCount(s);

    const hidden = S.hiddenStatCount(s);
    const total = S.STAT_IDS.length;
    document.getElementById('analytics-value').textContent = hidden + ' of ' + total;
    document.getElementById('analytics-count').textContent = 'Hiding ' + hidden + ' of ' + total + ' stats';
    C.renderStats(statsEl, s);
    document.getElementById('bio-value').textContent = C.bioValue(s);
    C.renderWords(s);
  }

  async function save(patch) { render(await S.save(patch)); }

  function go(view) {
    for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== 'view-' + view;
    const target = document.querySelector('#view-' + view + ' .back') || document.querySelector('#view-' + view + ' .toggle');
    if (target && document.activeElement && document.activeElement !== document.body) target.focus();
  }

  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-go]');
    if (nav) go(nav.dataset.go);
  });

  // Preview a sub-screen directly: popup.html?view=hides, ?view=analytics or ?view=bio
  const startView = new URLSearchParams(location.search).get('view');
  if (startView) go(startView);

  C.bindToggles(() => state, save);
  C.buildStats(statsEl, save);
  C.bindWords(() => state, save);
  S.load().then(render);
  S.onChange(render);
})();
