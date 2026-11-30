// Search - client side over /index.json or DOM fallback
// Wires up every .search-box on the page (sidebar's desktop box + the mobile header
// panel) by structure rather than id, so multiple instances can coexist without
// duplicate-id conflicts - each finds its own input/button/results via querySelector
// scoped to itself.
// fuse.min.js is no longer loaded unconditionally in <head> (search is opt-in, most page
// loads never touch it) - it's fetched here instead, the first time any search input is
// focused, in parallel with the index fetch it also kicks off.
(function(){
  const boxes = document.querySelectorAll('.search-box');
  if(!boxes.length) return;

  let fuse = null;
  let ready = null; // promise, set once loading has started
  let searchFailed = false; // set if the script/index fetch ever rejects, so doSearch stops
                             // retrying forever instead of silently treating failure as "still loading"
  const LIMIT = 8;

  function loadFuseScript(){
    if(window.Fuse) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/js/fuse.min.js';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function ensureReady(){
    if(!ready){
      ready = loadFuseScript()
        .then(() => fetch('/index.json'))
        .then(r => r.ok ? r.json() : [])
        .then(d => {
          if(!Array.isArray(d) || !d.length) return;
          fuse = new Fuse(d, {
            keys: [
              { name: 'title', weight: 0.7 },
              { name: 'description', weight: 0.3 },
              { name: 'content', weight: 0.2 },
              { name: 'tags', weight: 0.1 }
            ],
            includeMatches: true,
            shouldSort: true,
            threshold: 0.4,      // 0.0 exact, 1.0 match anything
            distance: 100,
            minMatchCharLength: 2,
            ignoreLocation: true,
            useExtendedSearch: false
          });
        })
        .catch(()=>{ searchFailed = true; });
    }
    return ready;
  }

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function highlight(text, indices){
    if(!indices || !indices.length) return escapeHtml(text);
    let out = '', last = 0;
    indices.forEach(([s,e]) => {
      out += escapeHtml(text.slice(last, s)) + '<mark class="search__highlight">' + escapeHtml(text.slice(s, e+1)) + '</mark>';
      last = e + 1;
    });
    out += escapeHtml(text.slice(last));
    return out;
  }

  function getField(h, ...keys){
    for(const k of keys) if(h[k]) return h[k];
    return '';
  }

  boxes.forEach(box => {
    const input = box.querySelector('input');
    const res = box.querySelector('.search-results');
    const btn = box.querySelector('button');
    if(!input || !res) return;

    // .open (not inline style.display) so components/sidebar.css can fade the dropdown in
    // instead of it snapping open - an @keyframes animation restarts automatically the
    // moment an element goes from display:none to displayed, so this stayed a CSS-only
    // addition once these calls switched off inline style.
    function showResults(){ res.classList.add('open'); }
    function hideResults(){ res.classList.remove('open'); }

    let activeIdx = -1;
    function render(hits){
      if(!hits.length){
        res.innerHTML = '<div style="padding:10px;color:var(--muted-foreground);font-size:13px;">No results</div>';
        showResults();
        return;
      }
      res.innerHTML = hits.map(r => {
        const item = r.item || r;
        const href = escapeHtml(getField(item, 'permalink','uri','url','relpermalink'));
        // use highlighted title if available
        const titleMatch = r.matches?.find(m => m.key === 'title');
        const title = titleMatch ? highlight(titleMatch.value, titleMatch.indices) : escapeHtml(item.title || 'Untitled');
        const descRaw = getField(item, 'description','summary','content');
        const descMatch = r.matches?.find(m => m.key === 'description' || m.key === 'content');
        const desc = descMatch ? highlight((descRaw||'').slice(0,150), descMatch.indices) : escapeHtml((descRaw||'').slice(0,120));
        const categoryTerms = JSON.parse(document.documentElement.dataset.searchCategoryTerms || '[]');
        const categories = (item.categories || []).filter(value => categoryTerms.includes(value.toLowerCase()));
        const metadata = categories.length ? `<span class="search-result-meta">${escapeHtml(categories.join(' · '))}</span>` : '';

        return `<a href="${href}" class="search-item" style="display:block;padding:8px 10px;text-decoration:none;border-bottom:1px solid var(--border, #eee);">
          <div style="font-size:14px;font-weight:600;">${title}</div>
          ${desc ? `<div style="font-size:13px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${desc}</div>` : ``}
          ${metadata}
        </a>`;
      }).join('');
      showResults();
      activeIdx = -1;
    }

    function doSearch(q){
      if(!q){ hideResults(); res.innerHTML=''; return; }
      if(searchFailed){
        // Fuse/the index failed to load - stop here instead of retrying forever (ensureReady()
        // returns the same settled, failed promise every time, so looping back into doSearch
        // would just recurse indefinitely with nothing ever changing).
        res.innerHTML = '<div style="padding:10px;color:var(--muted-foreground);font-size:13px;">Search is unavailable right now.</div>';
        showResults();
        return;
      }
      if(!fuse){
        // fallback while the lazy-loaded index/library is still in flight
        res.innerHTML = '<div style="padding:10px;font-size:13px;">Loading index...</div>';
        showResults();
        ensureReady().then(() => { if(input.value.trim() === q) doSearch(q); });
        return;
      }
      const hits = fuse.search(q, { limit: LIMIT });
      render(hits);
    }

    // debounce input 150ms
    let t;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => doSearch(input.value.trim()), 150);
    });

    // start loading as soon as the user shows intent, not on first keystroke; also
    // reopens results on refocus if there's already a value
    input.addEventListener('focus', () => {
      ensureReady();
      if(input.value.trim() && res.innerHTML) showResults();
    });

    input.addEventListener('keydown', e => {
      const items = res.querySelectorAll('.search-item');
      if(e.key === 'ArrowDown'){
        e.preventDefault();
        activeIdx = Math.min(activeIdx+1, items.length-1);
        items.forEach((el,i) => el.classList.toggle('is-active', i===activeIdx));
        items[activeIdx]?.scrollIntoView({block:'nearest'});
      } else if(e.key === 'ArrowUp'){
        e.preventDefault();
        activeIdx = Math.max(activeIdx-1, 0);
        items.forEach((el,i) => el.classList.toggle('is-active', i===activeIdx));
      } else if(e.key === 'Enter'){
        if(activeIdx >= 0 && items[activeIdx]){ window.location.href = items[activeIdx].href; }
        else doSearch(input.value.trim());
      } else if(e.key === 'Escape'){
        hideResults(); input.blur();
      }
    });

    if(btn) btn.addEventListener('click', () => { ensureReady(); doSearch(input.value.trim()); });

    // close on outside click, scoped to this box only
    document.addEventListener('click', e => {
      if(!box.contains(e.target)) hideResults();
    });
  });
})();
