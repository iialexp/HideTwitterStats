/* Options page: same settings as the popup, plus Writing mode, shortcuts, theme and reset. */
(function () {
  const S = window.VeilSettings;
  const C = window.VeilControls;
  let state = null;

  const statsEl = document.getElementById('stats');
  const themeEl = document.getElementById('theme');
  const analyticsRow = document.getElementById('analytics-row');
  const analyticsPanel = document.getElementById('analytics-panel');

  function render(s) {
    state = s;
    S.applyTheme(s.theme);
    C.renderToggles(s);
    themeEl.value = s.theme;
    document.getElementById('analytics-value').textContent =
      S.hiddenStatCount(s) + ' of ' + S.STAT_IDS.length + ' hidden';
    C.renderStats(statsEl, s);
    C.renderWords(s);
  }

  async function save(patch) { render(await S.save(patch)); }

  analyticsRow.addEventListener('click', () => {
    const open = analyticsRow.getAttribute('aria-expanded') !== 'true';
    analyticsRow.setAttribute('aria-expanded', String(open));
    analyticsPanel.hidden = !open;
  });

  themeEl.addEventListener('change', () => save({ theme: themeEl.value }));

  document.getElementById('reset').addEventListener('click', async () => {
    render(await S.reset());
  });

  // Shortcut keys come from Chrome, since that is where they are set.
  const KEY_GLYPHS = { Alt: '⌥', Option: '⌥', Shift: '⇧', Command: '⌘', MacCtrl: '⌃', Ctrl: '⌃' };
  const isMac = /Mac/.test(navigator.platform);
  function renderShortcuts(commands) {
    for (const cmd of commands) {
      const el = document.querySelector('.shortcut[data-command="' + cmd.name + '"]');
      if (!el) continue;
      el.textContent = '';
      if (!cmd.shortcut) {
        const none = document.createElement('span');
        none.className = 't-body-md unset';
        none.textContent = 'Not set';
        el.appendChild(none);
        continue;
      }
      // Chrome gives "⌥⇧F" on Mac and "Alt+Shift+F" elsewhere.
      const parts = cmd.shortcut.includes('+') ? cmd.shortcut.split('+') : Array.from(cmd.shortcut);
      for (const p of parts) {
        const k = document.createElement('span');
        k.className = 'key t-label-sm';
        k.textContent = isMac ? (KEY_GLYPHS[p] || p) : p;
        el.appendChild(k);
      }
    }
  }
  if (chrome.commands && chrome.commands.getAll) chrome.commands.getAll(renderShortcuts);
  else renderShortcuts([ // outside the extension: show the suggested keys from manifest.json
    { name: 'toggle-focus', shortcut: 'Alt+Shift+F' },
    { name: 'toggle-writing', shortcut: 'Alt+Shift+W' },
  ]);

  document.querySelectorAll('[data-shortcuts]').forEach((b) => {
    b.addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
  });

  document.getElementById('version').textContent = chrome.runtime.getManifest().version;

  C.bindToggles(() => state, save);
  C.buildStats(statsEl, save);
  C.bindWords(() => state, save);
  S.load().then(render);
  S.onChange(render);
})();
