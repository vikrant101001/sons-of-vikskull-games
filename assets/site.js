/* Shared header, footer and page builders for the site.
   Each page sets <body data-page="..."> and gives an empty <main id="main">. */
(() => {
  const GAMES = window.GAMES || [];
  const NEWS = (window.NEWS || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const page = document.body.dataset.page;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const playUrl = g => g.href || `/play/${g.id}/`;
  const gameUrl = g => `/games/${encodeURIComponent(g.id)}/`;
  const postUrl = p => `/news/${encodeURIComponent(p.id)}/`;
  const slug = () => decodeURIComponent(location.pathname.split("/").filter(Boolean)[1] || "");
  const viewName = v => v === 'above' ? 'From above' : 'Side-on';
  const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1l11 6-11 6z" fill="currentColor"/></svg>';
  const LOGO = '<svg viewBox="0 0 28 30" aria-hidden="true"><path d="M14 1C6.8 1 2 6 2 12.6c0 4 1.8 6.9 4.6 8.4V25c0 1.4 1 2.4 2.4 2.4h1.4v-3h2.2v3h2.8v-3h2.2v3H19c1.4 0 2.4-1 2.4-2.4v-4c2.8-1.5 4.6-4.4 4.6-8.4C26 6 21.2 1 14 1z" fill="#ff5a36"/><ellipse cx="9.2" cy="13.4" rx="3.3" ry="3.6" fill="#120d0b"/><ellipse cx="18.8" cy="13.4" rx="3.3" ry="3.6" fill="#120d0b"/><path d="M14 17.6l-1.9 3.2h3.8z" fill="#120d0b"/><path d="M6 6.5c1.6-2 4.3-3.4 8-3.4" stroke="#ffb199" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
  const ITCH = 'https://vikskullgames.itch.io/';
  const OUT = '<svg viewBox="0 0 12 12" aria-hidden="true" style="width:.8em;height:.8em;margin-left:6px"><path d="M4 1h7v7M11 1 3 9" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>';
  const first = GAMES[0];

  /* ---------- header and footer ---------- */
  const links = [['/', 'Home', 'home'], ['/games/', 'Games', 'games'], ['/news/', 'News', 'news'], ['/about/', 'About', 'about'], [ITCH, 'Legacy games', 'legacy']];
  const current = { game: 'games', post: 'news' }[page] || page;
  const playCta = first ? `<a class="btn small" href="${playUrl(first)}">${PLAY} Play ${esc(first.title)}</a>` : '';
  document.body.insertAdjacentHTML('afterbegin', `
    <a class="skip" href="#main">Skip to content</a>
    <header class="top"><div class="wrap">
      <a class="logo" href="/" aria-label="Sons of Vikskull home">${LOGO}<div><b>Sons of Vikskull</b><br><span>SoV Games</span></div></a>
      <nav class="nav" id="nav" aria-label="Main">
        ${links.map(([h, t, k]) => h.startsWith('http') ? `<a href="${h}" target="_blank" rel="noopener">${t}${OUT}</a>` : `<a href="${h}"${k === current ? ' aria-current="page"' : ''}>${t}</a>`).join('')}
        ${playCta}
      </nav>
      ${playCta}
      <button class="menu" aria-expanded="false" aria-controls="nav" aria-label="Menu"><i></i><i></i><i></i></button>
    </div></header>`);
  const top = $('.top'), menu = $('.menu');
  const setMenu = open => { top.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; };
  menu.addEventListener('click', () => setMenu(!top.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { setMenu(false); menu.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', e => e.matches && setMenu(false));

  document.body.insertAdjacentHTML('beforeend', `
    <footer class="foot"><div class="wrap">
      <div><a class="logo" href="/" aria-label="Sons of Vikskull home">${LOGO}<div><b>Sons of Vikskull</b><br><span>SoV Games</span></div></a>
        <p class="blurb">Small, handmade 2D games you can play right in your browser. No downloads, no accounts.</p></div>
      <div><h4>Games</h4><ul>${GAMES.map(g => `<li><a href="${gameUrl(g)}">${esc(g.title)}</a></li>`).join('')}<li><a href="/games/">All games</a></li></ul></div>
      <div><h4>Explore</h4><ul><li><a href="/news/">News</a></li><li><a href="${ITCH}" target="_blank" rel="noopener">Legacy: Vikskull Games${OUT}</a></li><li><a href="/about/">About</a></li></ul></div>
      <div><h4>Play now</h4><ul>${GAMES.map(g => `<li><a href="${playUrl(g)}">Play ${esc(g.title)}</a></li>`).join('')}</ul></div>
      <div class="legal"><span>© ${new Date().getFullYear()} Sons of Vikskull · a subsidiary of <a href="${ITCH}" target="_blank" rel="noopener">Vikskull Games</a></span><span>Made by hand, one game at a time.</span></div>
    </div></footer>`);

  const main = $('#main');
  const card = g => `
    <a class="card" href="${gameUrl(g)}">
      <div class="pic"><img src="${esc(g.thumb || g.art)}" alt="" loading="lazy"></div>
      <span class="status tag ${g.status === 'Playable' ? '' : 'ember'}">${esc(g.status || 'Playable')}</span>
      <span class="play" aria-hidden="true">${PLAY}</span>
      <div class="over"><span class="tag plain">${esc(g.genre || viewName(g.view))}</span><h3>${esc(g.title)}</h3><p>${esc(g.tagline || g.blurb)}</p></div>
    </a>`;
  const soonCard = () => `
    <div class="card soon"><div class="pic"><span class="q" aria-hidden="true">?</span></div>
      <div class="over"><span class="tag plain">In the workshop</span><h3>Next game</h3><p>Something new is on the workbench. Follow the news to see it first.</p></div></div>`;
  const postCard = p => `
    <a class="post" href="${postUrl(p)}">
      <div class="pic"><img src="${esc(p.image)}" alt="" loading="lazy"></div>
      <div><div class="meta"><b>${esc(p.tag)}</b><span>${date(p.date)}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></div>
    </a>`;

  /* ---------- pages ---------- */
  const pages = {
    home() {
      const slides = [];
      slides.push({ tab: 'Sons of Vikskull', art: '<div class="brand-art"><span class="skull">' + LOGO + '</span></div>', kicker: 'Welcome to', title: 'Sons of Vikskull', text: 'Small, handmade 2D games you can play right here in your browser. Platformers, top-down adventures, and stories worth climbing for. A Vikskull Games studio.',
        btns: (first ? `<a class="btn" href="${playUrl(first)}">${PLAY} Play ${esc(first.title)}</a>` : '') + `<a class="btn ghost" href="${ITCH}" target="_blank" rel="noopener">Legacy games${OUT}</a>` });
      for (const g of GAMES) slides.push({ tab: g.title, img: g.art, bright: g.bright, kicker: `${g.status} · ${g.chapter || g.genre}`, title: g.title, text: g.tagline,
        btns: `<a class="btn" href="${playUrl(g)}">${PLAY} Play free</a><a class="btn ghost" href="${gameUrl(g)}">Learn more</a>` });
      slides.push({ tab: 'Legacy games', art: '<div class="brand-art legacy"><span class="skull">' + LOGO + '</span></div>', kicker: 'Legacy · our parent studio', title: 'Vikskull Games', text: 'Sons of Vikskull is a subsidiary of Vikskull Games, where it all began. Vikskull\'s games live on itch.io.',
        btns: `<a class="btn" href="${ITCH}" target="_blank" rel="noopener">Play Vikskull Games on itch.io${OUT}</a>` });
      main.innerHTML = `
        <section class="hero" aria-roledescription="carousel" aria-label="Featured">
          ${slides.map((s, i) => `
            <div class="slide${i ? '' : ' on'}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}" ${i ? 'aria-hidden="true"' : ''}>
              ${s.img ? `<img src="${esc(s.img)}"${s.bright ? ' class="bright"' : ''} alt=""${i ? ' loading="lazy"' : ''}>` : s.art}
              <div class="copy"><div class="wrap"><div>
                <span class="kicker">${esc(s.kicker)}</span>
                <h2>${esc(s.title)}</h2>
                <p>${esc(s.text)}</p>
                <div class="row">${s.btns}</div>
              </div></div></div>
            </div>`).join('')}
          <div class="tabs"><div class="wrap">${slides.map((s, i) => `<button class="${i ? '' : 'on'}" aria-label="Show slide ${i + 1}: ${esc(s.tab)}"><i></i>${esc(s.tab)}</button>`).join('')}</div></div>
        </section>

        <section class="brandline"><div class="wrap">
          <span class="mark" aria-hidden="true">${LOGO}</span>
          <p><b>Sons of Vikskull</b> (SoV Games) makes handmade 2D games for the browser: free to play, no downloads, no accounts. We're a subsidiary of <a href="${ITCH}" target="_blank" rel="noopener">Vikskull Games${OUT}</a></p>
        </div></section>

        ${first ? `<section><div class="wrap feature">
          <a class="frame" href="${playUrl(first)}" aria-label="Play ${esc(first.title)}"><img src="${esc(first.shots?.[1] || first.art)}" alt="${esc(first.title)} gameplay" loading="lazy"></a>
          <div>
            <span class="kicker">Featured game</span>
            <h3>${esc(first.title)}</h3>
            <p class="tagline">${esc(first.tagline)}</p>
            <div class="facts"><span class="tag">${esc(first.genre)}</span><span class="tag ember">${esc(first.status)}</span><span class="tag plain">Free in your browser</span></div>
            <p class="dim">${esc(first.about?.[1] || first.blurb)}</p>
            <div class="row" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:28px"><a class="btn" href="${playUrl(first)}">${PLAY} Play now</a><a class="btn ghost" href="${gameUrl(first)}">Game details</a></div>
          </div>
        </div></section>` : ''}

        <section style="padding-top:0"><div class="wrap">
          <div class="head"><div><span class="kicker">Our games</span><h2>Pick one, play now</h2></div><a class="more" href="/games/">All games</a></div>
          <div class="grid">${GAMES.map(card).join('')}${soonCard()}</div>
        </div></section>

        ${first ? `<section class="banner"><img src="/assets/art/sprig-view.jpg" alt="" loading="lazy"><div class="wrap">
          <span class="kicker">${esc(first.title)} · ${esc(first.chapter || '')}</span>
          <q>It was... so green back then.</q>
          <p>Climb the tallest tree in the forest. See the view.</p>
          <a class="btn" href="${playUrl(first)}">${PLAY} Start the climb</a>
        </div></section>` : ''}

        <section class="paper"><div class="wrap">
          <div class="head"><div><span class="kicker">Latest</span><h2>News & devlog</h2></div><a class="more" href="/news/">All news</a></div>
          <div class="news">${NEWS.slice(0, 3).map(postCard).join('')}</div>
        </div></section>

        <section><div class="wrap legacy-panel">
          <div class="legacy-mark" aria-hidden="true">${LOGO}</div>
          <div class="txt">
            <span class="kicker">Legacy games</span>
            <h2>Vikskull Games</h2>
            <p>Sons of Vikskull is a subsidiary of Vikskull Games, the studio where it all began. Vikskull's games live on itch.io: go and play where it all started.</p>
            <a class="btn" href="${ITCH}" target="_blank" rel="noopener">Play Vikskull Games on itch.io${OUT}</a>
          </div>
        </div></section>`;
      carousel();
    },

    games() {
      main.innerHTML = `
        <header class="pagehead"><div class="wrap"><span class="kicker">The collection</span><h1>Games</h1>
          <p>Every game here is free and runs right in your browser, on a computer or a phone.</p></div></header>
        <section><div class="wrap">
          <div class="filters" role="group" aria-label="Filter games">
            <button aria-pressed="true" data-f="all">All</button><button aria-pressed="false" data-f="side">Side-on</button><button aria-pressed="false" data-f="above">From above</button>
          </div>
          <div class="grid" id="list"></div>
        </div></section>`;
      const list = $('#list');
      const show = f => {
        const gs = GAMES.filter(g => f === 'all' || g.view === f);
        list.innerHTML = gs.map(card).join('') + (f === 'all' || !gs.length ? soonCard() : '');
      };
      main.querySelectorAll('.filters button').forEach(b => b.addEventListener('click', () => {
        main.querySelectorAll('.filters button').forEach(o => o.setAttribute('aria-pressed', o === b));
        show(b.dataset.f);
      }));
      show('all');
    },

    game() {
      const id = slug();
      const g = GAMES.find(x => x.id === id);
      if (!g) return notFound('Game not found', '/games/', 'All games');
      document.title = `${g.title} · Sons of Vikskull`;
      const shots = g.shots || [g.art];
      const related = NEWS.filter(p => p.game === g.id).slice(0, 3);
      main.innerHTML = `
        <section class="ghero" style="padding:0"><img src="${esc(g.art)}" alt=""><div class="wrap">
          <div class="facts" style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag ember">${esc(g.status)}</span><span class="tag">${esc(g.genre || viewName(g.view))}</span>${g.chapter ? `<span class="tag plain">${esc(g.chapter)}</span>` : ''}</div>
          <h1>${esc(g.title)}</h1>
          <p class="tagline">${esc(g.tagline || g.blurb)}</p>
          <div class="row"><a class="btn" href="${playUrl(g)}">${PLAY} Play free</a><a class="btn ghost" href="#media">Screenshots</a></div>
        </div></section>

        <section><div class="wrap cols">
          <div class="lead">
            <span class="kicker">About the game</span>
            <div style="margin-top:20px">${(g.about || [g.blurb]).map(p => `<p>${esc(p)}</p>`).join('')}</div>
            ${g.features ? `<div class="feats">${g.features.map(([h, p]) => `<div class="feat"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div>` : ''}
          </div>
          <aside class="side"><dl>
            <div><dt>Status</dt><dd>${esc(g.status)}</dd></div>
            <div><dt>Genre</dt><dd>${esc(g.genre || viewName(g.view))}</dd></div>
            ${g.chapter ? `<div><dt>Chapter</dt><dd>${esc(g.chapter)}</dd></div>` : ''}
            <div><dt>Plays on</dt><dd>${esc(g.platforms || 'Any browser')}</dd></div>
            <div><dt>Price</dt><dd>Free</dd></div>
          </dl><a class="btn" style="width:100%;margin-top:26px" href="${playUrl(g)}">${PLAY} Play now</a></aside>
        </div></section>

        <section id="media" style="padding-top:0"><div class="wrap">
          <div class="head"><div><span class="kicker">Media</span><h2>Screenshots</h2></div></div>
          <div class="shots">${shots.map((s, i) => `<button aria-label="Open screenshot ${i + 1} of ${shots.length}"><img src="${esc(s)}" alt="" loading="lazy"></button>`).join('')}</div>
        </div></section>

        ${g.controls ? `<section style="padding-top:0"><div class="wrap">
          <div class="head"><div><span class="kicker">How to play</span><h2>Controls</h2></div></div>
          <table class="keys"><thead><tr><th>Action</th><th>Keyboard &amp; mouse</th><th class="k-touch">Touch</th></tr></thead>
          <tbody>${g.controls.map(([a, k, t]) => `<tr><td>${esc(a)}</td><td>${esc(k)}</td><td class="k-touch">${esc(t || '—')}</td></tr>`).join('')}</tbody></table>
        </div></section>` : ''}

        ${related.length ? `<section class="paper"><div class="wrap">
          <div class="head"><div><span class="kicker">From the devlog</span><h2>${esc(g.title)} news</h2></div><a class="more" href="/news/">All news</a></div>
          <div class="news">${related.map(postCard).join('')}</div>
        </div></section>` : ''}`;
      lightbox(shots);
    },

    news() {
      main.innerHTML = `
        <header class="pagehead"><div class="wrap"><span class="kicker">Devlog</span><h1>News</h1>
          <p>What we're making, how it's going, and what's coming next.</p></div></header>
        <section class="paper"><div class="wrap"><div class="news list">${NEWS.map(postCard).join('')}</div></div></section>`;
    },

    post() {
      const id = slug();
      const i = NEWS.findIndex(p => p.id === id);
      const p = NEWS[i];
      if (!p) return notFound('Post not found', '/news/', 'All news');
      document.title = `${p.title} · Sons of Vikskull`;
      const g = GAMES.find(x => x.id === p.game);
      const older = NEWS[i + 1], newer = NEWS[i - 1];
      main.innerHTML = `
        <section><article class="wrap article">
          <a class="more back" href="/news/">All news</a>
          <div class="meta"><b>${esc(p.tag)}</b><span>${date(p.date)}</span></div>
          <h1>${esc(p.title)}</h1>
          <div class="cover"><img src="${esc(p.image)}" alt=""></div>
          <div class="body">${p.body.map(t => `<p>${esc(t)}</p>`).join('')}</div>
          ${g ? `<p style="margin-top:32px"><a class="btn" href="${playUrl(g)}">${PLAY} Play ${esc(g.title)}</a></p>` : ''}
          <nav class="next-read" aria-label="More posts">
            ${newer ? `<a class="more" href="${postUrl(newer)}">Newer: ${esc(newer.title)}</a>` : '<span></span>'}
            ${older ? `<a class="more" href="${postUrl(older)}">Older: ${esc(older.title)}</a>` : ''}
          </nav>
        </article></section>`;
    },

    about() {
      main.innerHTML = `
        <header class="pagehead"><div class="wrap"><span class="kicker">The studio</span><h1>About</h1>
          <p>Sons of Vikskull (SoV Games) is a tiny independent studio making short, handmade 2D games for the browser. We're a subsidiary of <a href="${ITCH}" target="_blank" rel="noopener">Vikskull Games</a>, whose games live on itch.io.</p></div></header>
        <section><div class="wrap">
          <p class="bigtext">We make games you can <em>finish in an evening</em> and remember for a lot longer.</p>
        </div></section>
        <section style="padding-top:0"><div class="wrap pillars">
          <div class="pillar"><b>1</b><h3>Play right away</h3><p>Every game runs in your browser, on a computer or a phone. No downloads, no accounts, no waiting.</p></div>
          <div class="pillar"><b>2</b><h3>One idea, done well</h3><p>Each game is built around one mechanic we love, like flinging yourself and rewinding time, and takes it as far as it goes.</p></div>
          <div class="pillar"><b>3</b><h3>Made by hand</h3><p>Characters, worlds and stories are drawn and written by us, one game at a time.</p></div>
        </div></section>
        <section style="padding-top:0"><div class="wrap promo">
          <div class="pics"><img src="/assets/art/sprig-treehouse.jpg" alt="" loading="lazy"><img src="/assets/art/sprig-roll.jpg" alt="" loading="lazy"></div>
          <div class="txt"><span class="kicker">Where to start</span><h2>Play our first game</h2>
            <p>${first ? esc(first.tagline) : 'Our first game is on the way.'}</p>
            ${first ? `<a class="btn" href="${playUrl(first)}">${PLAY} Play ${esc(first.title)}</a>` : ''}</div>
        </div></section>`;
    }
  };

  function notFound(title, href, label) {
    main.innerHTML = `<header class="pagehead"><div class="wrap"><span class="kicker">Hmm</span><h1>${esc(title)}</h1><p><a class="more" href="${href}">${esc(label)}</a></p></div></header>`;
  }

  /* ---------- hero carousel ---------- */
  function carousel() {
    const hero = $('.hero'), slides = [...hero.querySelectorAll('.slide')], tabs = [...hero.querySelectorAll('.tabs button')];
    const DUR = 7000;
    let at = 0, timer = 0, left = DUR, started = 0, paused = false;
    hero.style.setProperty('--dur', DUR / 1000 + 's');
    const go = i => {
      at = (i + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle('on', k === at); s.toggleAttribute('aria-hidden', k !== at); s.inert = k !== at; });
      tabs.forEach((t, k) => { t.classList.remove('on'); void t.offsetWidth; t.classList.toggle('on', k === at); t.setAttribute('aria-current', k === at); });
      left = DUR; schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (reduced || paused) return;
      started = Date.now();
      timer = setTimeout(() => go(at + 1), left);
    };
    const pause = on => {
      if (on === paused) return;
      paused = on; hero.classList.toggle('paused', on);
      if (on) { clearTimeout(timer); left = Math.max(0, left - (Date.now() - started)); } else schedule();
    };
    tabs.forEach((t, k) => t.addEventListener('click', () => go(k)));
    hero.addEventListener('mouseenter', () => pause(true));
    hero.addEventListener('mouseleave', () => pause(false));
    hero.addEventListener('focusin', () => pause(true));
    hero.addEventListener('focusout', e => { if (!hero.contains(e.relatedTarget)) pause(false); });
    document.addEventListener('visibilitychange', () => pause(document.hidden));
    let x0 = null;
    hero.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1)); x0 = null; });
    slides.forEach((s, k) => { s.inert = k !== 0; });
    tabs[0].setAttribute('aria-current', true);
    schedule();
  }

  /* ---------- screenshot lightbox ---------- */
  function lightbox(shots) {
    document.body.insertAdjacentHTML('beforeend', `<div class="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot">
      <img alt=""><button class="prev" aria-label="Previous">‹</button><button class="next" aria-label="Next">›</button><button class="x" aria-label="Close">×</button></div>`);
    const box = $('.lightbox'), img = $('img', box);
    let at = 0, opener = null;
    const show = i => { at = (i + shots.length) % shots.length; img.src = shots[at]; img.alt = `Screenshot ${at + 1} of ${shots.length}`; };
    const close = () => { box.classList.remove('on'); document.body.style.overflow = ''; opener?.focus(); };
    main.querySelectorAll('.shots button').forEach((b, i) => b.addEventListener('click', () => {
      opener = b; show(i); box.classList.add('on'); document.body.style.overflow = 'hidden'; $('.x', box).focus();
    }));
    $('.x', box).onclick = close;
    $('.prev', box).onclick = () => show(at - 1);
    $('.next', box).onclick = () => show(at + 1);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    addEventListener('keydown', e => {
      if (!box.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(at - 1);
      else if (e.key === 'ArrowRight') show(at + 1);
      else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button')]; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
  }

  if (page === 'missing') notFound('Page not found', '/', 'Back home');
  else pages[page]?.();
})();
