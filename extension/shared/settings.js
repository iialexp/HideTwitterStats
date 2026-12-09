/* Veil settings: defaults, storage and the derived copy the popup shows.
   Loaded by the popup, the options page, the background worker and the content script. */
(function (root) {
  const KEY = 'veil';

  /* Outside the extension (opening popup.html as a file to check the design), keep settings in
     localStorage so the pages still work. Inside Chrome this is never used. */
  if (typeof chrome === 'undefined' || !chrome.storage) {
    const listeners = [];
    const area = {
      async get(k) { const v = localStorage.getItem(k); return v ? { [k]: JSON.parse(v) } : {}; },
      async set(obj) {
        for (const [k, v] of Object.entries(obj)) {
          localStorage.setItem(k, JSON.stringify(v));
          listeners.forEach((fn) => fn({ [k]: { newValue: v } }, 'sync'));
        }
      },
    };
    root.chrome = Object.assign(root.chrome || {}, {
      storage: { sync: area, onChanged: { addListener: (fn) => listeners.push(fn) } },
      runtime: { getManifest: () => ({ version: '1.0.0' }) },
    });
  }

  const STATS = [
    { group: 'Reach', items: [
      { id: 'impressions', label: 'Impressions' },
      { id: 'profileVisits', label: 'Profile visits' },
      { id: 'videoViews', label: 'Video views' },
    ] },
    { group: 'Engagement', items: [
      { id: 'engagementRate', label: 'Engagement rate' },
      { id: 'likes', label: 'Likes' },
      { id: 'replies', label: 'Replies' },
      { id: 'reposts', label: 'Reposts' },
      { id: 'bookmarks', label: 'Bookmarks' },
      { id: 'shares', label: 'Shares' },
    ] },
    { group: 'Followers', items: [
      { id: 'newFollowers', label: 'New followers' },
      { id: 'unfollows', label: 'Unfollows' },
    ] },
  ];
  const STAT_IDS = STATS.flatMap((g) => g.items.map((i) => i.id));

  const DEFAULTS = {
    focus: true,
    writingMode: false,
    hide: {
      homeFeed: true,
      trends: true,
      todaysNews: true,
      whoToFollow: true,
      numbers: true,
      followCounts: true,
      analytics: true,
      notificationBadge: true,
    },
    analyticsStats: {
      impressions: true, profileVisits: true, videoViews: false,
      engagementRate: true, likes: true, replies: false, reposts: true,
      bookmarks: false, shares: true,
      newFollowers: true, unfollows: true,
    },
    bioFeed: {
      on: false,
      words: ['Founder', 'CEO', 'Design Engineer'], // shown in the Home feed when their bio has one
      locations: [], // and, if any, their profile location has one. Empty: anywhere.
    },
    focusOnOpen: true,
    focusOffWhileWriting: false,
    leaveWritingAfterPost: true,
    theme: 'system', // system | light | dark
    analyticsSeen: {}, // last values Veil read for stats you chose to see
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function merge(base, patch) {
    const out = clone(base);
    for (const [k, v] of Object.entries(patch || {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object') {
        out[k] = merge(out[k], v);
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  async function load() {
    const got = await chrome.storage.sync.get(KEY);
    return merge(DEFAULTS, got[KEY]);
  }

  async function save(patch) {
    const next = merge(await load(), patch);
    await chrome.storage.sync.set({ [KEY]: next });
    return next;
  }

  async function reset() {
    await chrome.storage.sync.set({ [KEY]: clone(DEFAULTS) });
    return clone(DEFAULTS);
  }

  function onChange(fn) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes[KEY]) fn(merge(DEFAULTS, changes[KEY].newValue));
    });
  }

  function hiddenStatCount(s) {
    return STAT_IDS.filter((id) => s.analyticsStats[id]).length;
  }

  /* Number of things Focus hides, shown next to "What Focus hides". */
  function hiddenCount(s) {
    return Object.values(s.hide).filter(Boolean).length;
  }

  /* Focus is applied on x.com only when it is on and not paused by Writing mode. */
  function focusActive(s) {
    return s.focus && !(s.writingMode && s.focusOffWhileWriting);
  }

  /* Bio feed: on, with at least one word or location. */
  function bioActive(s) {
    return !!(s.bioFeed && s.bioFeed.on && (s.bioFeed.words.length || s.bioFeed.locations.length));
  }

  /* One pattern for all words: whole words, any case. "CEO" matches "CEO of Acme", not "procedure". */
  function bioPattern(words) {
    const esc = words.map((w) => w.trim()).filter(Boolean)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
    if (!esc.length) return null;
    return new RegExp('(^|[^\\p{L}\\p{N}])(' + esc.join('|') + ')(?=$|[^\\p{L}\\p{N}])', 'iu');
  }

  function listJoin(parts) {
    if (parts.length === 0) return '';
    if (parts.length === 1) return parts[0];
    return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  }

  /* "Hiding your feed, trends, who to follow, other people's numbers, 8 Premium stats and the notification badge." */
  function summary(s) {
    if (!s.focus) return 'Twitter looks as usual.';
    const parts = [];
    if (s.hide.homeFeed && !bioActive(s)) parts.push('your feed');
    if (s.hide.trends) parts.push('trends');
    if (s.hide.todaysNews) parts.push('news and sports');
    if (s.hide.whoToFollow) parts.push('who to follow');
    if (s.hide.numbers) parts.push('other people’s numbers');
    if (s.hide.followCounts) parts.push('your follower counts');
    if (s.hide.analytics && hiddenStatCount(s) > 0) parts.push(hiddenStatCount(s) + ' Premium stats');
    if (s.hide.notificationBadge) parts.push('the notification badge');
    if (parts.length === 0) return 'Nothing is hidden. Pick what Focus hides below.';
    return 'Hiding ' + listJoin(parts) + '.';
  }

  /* Theme for extension pages: sets data-theme on <html> unless it follows the system. */
  function applyTheme(theme) {
    const el = document.documentElement;
    if (theme === 'light' || theme === 'dark') el.setAttribute('data-theme', theme);
    else el.removeAttribute('data-theme');
  }

  root.VeilSettings = {
    KEY, DEFAULTS, STATS, STAT_IDS,
    load, save, reset, onChange,
    hiddenStatCount, hiddenCount, focusActive, summary, applyTheme, bioActive, bioPattern,
  };
})(typeof self !== 'undefined' ? self : this);
