/* Veil on x.com: sets classes on <html> that content.css acts on, and does the work CSS cannot
   (finding your own posts, Premium analytics numbers, the notification count in the tab title). */
(function () {
  const S = self.VeilSettings;
  const html = document.documentElement;
  let settings = null;
  let ownHandle = null;

  /* ---------- Route ---------- */
  function route() {
    const p = location.pathname;
    if (p === '/home' || p === '/') return 'home';
    if (p.startsWith('/explore')) return 'explore';
    if (p.startsWith('/notifications')) return 'notifications';
    if (p.startsWith('/i/account_analytics') || p.endsWith('/analytics')) return 'analytics';
    if (/^\/[^/]+\/status\//.test(p)) return 'status';
    return 'other';
  }

  /* ---------- Classes ---------- */
  function apply() {
    if (!settings) return;
    const on = S.focusActive(settings);
    const h = settings.hide;
    const cls = {
      'veil-focus': on,
      'veil-feed': on && h.homeFeed && !S.bioActive(settings), // Bio feed shows the feed, filtered
      'veil-bio': S.bioActive(settings),
      'veil-trends': on && h.trends,
      'veil-news': on && h.todaysNews,
      'veil-wtf': on && h.whoToFollow,
      'veil-numbers': on && h.numbers,
      'veil-follow': on && h.followCounts,
      'veil-analytics': on && h.analytics,
      'veil-badge': on && h.notificationBadge,
      'veil-writing': settings.writingMode,
    };
    for (const [c, v] of Object.entries(cls)) html.classList.toggle(c, v);
    const bioOn = S.bioActive(settings);
    bioRe = bioOn ? S.bioPattern(settings.bioFeed.words) : null; // null: any bio
    locRe = bioOn ? S.bioPattern(settings.bioFeed.locations) : null; // null: anywhere
    bioFilter = bioOn;
    html.dataset.veilRoute = route();
    redirectNotifications();
    scan();
  }

  /* Notification badge: "Show replies to you only". Send the bell to Mentions. */
  function redirectNotifications() {
    if (!html.classList.contains('veil-badge')) return;
    if (location.pathname === '/notifications' || location.pathname === '/notifications/') {
      location.replace('/notifications/mentions');
    }
  }

  function cleanTitle() {
    if (!html.classList.contains('veil-badge')) return;
    const t = document.title;
    const clean = t.replace(/^\(\d+\+?\)\s*/, '');
    if (clean !== t) document.title = clean;
  }

  /* ---------- Your own posts ---------- */
  function findHandle() {
    const link = document.querySelector('a[data-testid="AppTabBar_Profile_Link"]');
    const href = link && link.getAttribute('href');
    if (href) ownHandle = href.replace(/^\//, '').split('/')[0].toLowerCase();
  }

  function markPosts(rootEl) {
    if (!ownHandle) findHandle();
    if (!ownHandle) return;
    const posts = rootEl.querySelectorAll('article[data-testid="tweet"]:not([data-veil-own]):not([data-veil-other])');
    for (const a of posts) {
      const name = a.querySelector('[data-testid="User-Name"]');
      if (!name) continue;
      const links = name.querySelectorAll('a[href^="/"]');
      let mine = false;
      for (const l of links) {
        if (l.getAttribute('href').replace(/^\//, '').toLowerCase() === ownHandle) { mine = true; break; }
      }
      a.setAttribute(mine ? 'data-veil-own' : 'data-veil-other', '');
    }
  }

  /* ---------- Bio feed ----------
     bios.js (page side) reads author bios from X's timeline data and posts them here.
     On Home, each post stays only if its author's bio has one of your words and, when you
     listed places, their profile location has one of them. Your own posts stay.
     A post whose author's bio has not arrived yet waits, hidden, and is checked again when it does. */
  const bios = new Map(); // handle -> { text: "name\nbio", loc }
  let bioRe = null, locRe = null, bioFilter = false;
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.source !== 'veil-bios') return;
    for (const [h, b] of Object.entries(e.data.bios)) bios.set(h, b);
    if (bios.size > 20000) bios.delete(bios.keys().next().value);
    scan();
  });

  function authorOf(article) {
    const name = article.querySelector('[data-testid="User-Name"]');
    const link = name && name.querySelector('a[href^="/"]');
    return link ? link.getAttribute('href').replace(/^\//, '').split('/')[0].toLowerCase() : null;
  }

  function filterBioFeed() {
    const col = document.querySelector('[data-testid="primaryColumn"]');
    if (!col) return;
    const on = bioFilter && html.dataset.veilRoute === 'home';
    for (const cell of col.querySelectorAll('[data-testid="cellInnerDiv"]')) {
      const article = cell.querySelector('article[data-testid="tweet"]');
      let state = null;
      if (on && article) {
        const who = authorOf(article);
        if (!who) state = null;
        else if (who === ownHandle) state = 'match';
        else if (!bios.has(who)) state = 'wait';
        else {
          const b = bios.get(who);
          const ok = (!bioRe || bioRe.test(b.text)) && (!locRe || locRe.test(b.loc));
          state = ok ? 'match' : 'miss';
        }
      }
      if (state) cell.setAttribute('data-veil-bio', state);
      else cell.removeAttribute('data-veil-bio');
    }
  }

  /* ---------- Your followers and following ----------
     Mark the count links that point at your own profile: /you/following, /you/followers. */
  function markFollowCounts() {
    if (!ownHandle) findHandle();
    if (!ownHandle) return;
    const links = document.querySelectorAll('a[href$="/following"], a[href$="/followers"], a[href$="/verified_followers"]');
    for (const a of links) {
      const parts = (a.getAttribute('href') || '').toLowerCase().split('/');
      if (parts.length === 3 && parts[1] === ownHandle) a.setAttribute('data-veil-follow', '');
    }
  }

  /* ---------- News and sports: sidebar cards ----------
     X keeps adding sidebar cards (Today's News, NFL scores, and more) with no stable test id.
     Every rounded, bordered card in the sidebar is marked, except the ones other switches
     own or that you need: search, trends, who to follow. */
  const KEEP_CARD = '[data-testid="SearchBox_Search_Input"], input[type="search"], [data-testid="trend"], [data-testid="UserCell"], nav[aria-label="Footer"]';
  function isCard(el) {
    const cs = getComputedStyle(el);
    if (parseFloat(cs.borderTopLeftRadius) < 12 || parseFloat(cs.borderTopWidth) < 1) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 200 && r.height >= 80;
  }
  function markNews() {
    const side = document.querySelector('[data-testid="sidebarColumn"]');
    if (!side) return;
    for (const el of side.querySelectorAll('div:not([data-veil-checked]), section:not([data-veil-checked]), aside:not([data-veil-checked])')) {
      if (el.closest('[data-veil-news]')) continue;
      if (el.getBoundingClientRect().width === 0) continue; // not laid out yet; check again later
      el.setAttribute('data-veil-checked', ''); // each element is looked at once
      if (isCard(el) && !el.querySelector(KEEP_CARD)) el.setAttribute('data-veil-news', '');
    }
  }

  /* ---------- Premium analytics ---------- */
  const STAT_LABELS = {
    impressions: /^impressions$/i,
    profileVisits: /^profile visits$/i,
    videoViews: /^video views$/i,
    engagementRate: /^engagement rate$/i,
    likes: /^likes$/i,
    replies: /^replies$/i,
    reposts: /^reposts$/i,
    bookmarks: /^bookmarks$/i,
    shares: /^shares$/i,
    newFollowers: /^(new )?follows$|^new followers$/i,
    unfollows: /^unfollows$/i,
  };
  const NUMBER = /^[+\-−]?\s?[\d.,]+\s?[KMB%]?$/i;
  let seenDirty = {};

  /* A chart near a stat label: the closest ancestor (within 6 levels) holding a large <svg>,
     as long as it is a single card and not the whole page. */
  function chartFor(el, main) {
    const maxW = main.getBoundingClientRect().width * 0.75;
    let box = el.parentElement;
    for (let i = 0; i < 6 && box && box !== main; i++, box = box.parentElement) {
      const plots = Array.from(box.querySelectorAll('svg')).filter((s) => {
        const r = s.getBoundingClientRect();
        return r.width >= 120 && r.height >= 60;
      });
      if (plots.length) return box.getBoundingClientRect().width <= maxW ? { box, plots } : null;
    }
    return null;
  }

  /* Veil a chart: blur the plot, stop its hover tooltip, and veil the axis numbers. */
  function veilChart(chart, hide) {
    chart.box.toggleAttribute('data-veil-chart', hide);
    for (const s of chart.plots) s.toggleAttribute('data-veil-plot', hide);
    for (const n of chart.box.querySelectorAll('span, div, p, text, tspan')) {
      if (n.children.length === 0 && NUMBER.test((n.textContent || '').trim())) {
        n.toggleAttribute('data-veil-num', hide);
      }
    }
  }

  /* Find a stat label. In a chart (a legend such as "Posts / Replies"), veil the chart.
     Otherwise veil the number next to the label in the same card or tooltip row. */
  function veilAnalytics() {
    if (html.dataset.veilRoute !== 'analytics') return;
    const main = document.querySelector('main') || document.body;
    const leaves = main.querySelectorAll('span, div, p, h2, h3, button, label');
    const charts = new Map(); // chart box -> { chart, hide }
    for (const el of leaves) {
      if (el.children.length > 1) continue;
      const text = (el.textContent || '').trim();
      if (!text || text.length > 24) continue;
      let id = null;
      for (const [k, re] of Object.entries(STAT_LABELS)) if (re.test(text)) { id = k; break; }
      if (!id) continue;
      const hideStat = !!settings.analyticsStats[id];

      const chart = chartFor(el, main);
      if (chart) {
        // One hidden series is enough to veil the chart: its bars give the number away.
        const entry = charts.get(chart.box) || { chart, hide: false };
        entry.hide = entry.hide || hideStat;
        charts.set(chart.box, entry);
        continue;
      }

      let box = el.parentElement;
      for (let i = 0; i < 4 && box; i++, box = box.parentElement) {
        const num = Array.from(box.querySelectorAll('span, div')).find(
          (n) => n !== el && n.children.length === 0 && NUMBER.test((n.textContent || '').trim()));
        if (num) {
          const hide = hideStat;
          num.toggleAttribute('data-veil-num', hide);
          if (!hide) {
            const v = num.textContent.trim();
            if (settings.analyticsSeen[id] !== v) seenDirty[id] = v;
          }
          break;
        }
      }
    }
    for (const { chart, hide } of charts.values()) veilChart(chart, hide);
    if (Object.keys(seenDirty).length) {
      const patch = { analyticsSeen: seenDirty };
      seenDirty = {};
      S.save(patch);
    }
  }

  /* ---------- Scan on changes ---------- */
  let queued = false;
  function scan() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!settings) return;
      const r = route();
      if (html.dataset.veilRoute !== r) { html.dataset.veilRoute = r; redirectNotifications(); }
      markPosts(document);
      if (bioFilter || document.querySelector('[data-veil-bio]')) filterBioFeed();
      if (html.classList.contains('veil-news')) markNews();
      if (html.classList.contains('veil-follow')) markFollowCounts();
      if (html.classList.contains('veil-analytics')) veilAnalytics();
      cleanTitle();
    });
  }

  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  /* ---------- Writing mode: leave after you post ---------- */
  document.addEventListener('click', (e) => {
    if (!settings || !settings.writingMode || !settings.leaveWritingAfterPost) return;
    if (e.target.closest('[data-testid="tweetButtonInline"], [data-testid="tweetButton"]')) {
      setTimeout(() => S.save({ writingMode: false }), 1500);
    }
  }, true);

  S.load().then((s) => { settings = s; apply(); });
  S.onChange((s) => { settings = s; apply(); });
})();
