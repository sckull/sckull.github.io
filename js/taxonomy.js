// Browse the existing taxonomy without changing tag names or URLs.
(() => {
  const grid = document.getElementById('taxoGridList');
  const input = document.getElementById('taxoSearchList');
  const sort = document.getElementById('taxoSort');
  const status = document.getElementById('taxoMatchCount');
  const empty = document.getElementById('taxoNoResults');
  const more = document.getElementById('taxoShowMore');
  if (!grid || !input || !sort || !status || !empty || !more) {
    document.documentElement.removeAttribute('data-taxonomy-state');
    return;
  }
  const chips = Array.from(grid.querySelectorAll('.taxo-chip'));
  const normalize = value => value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim();
  let expanded = false;
  const render = () => {
    const query = normalize(input.value);
    const words = query.split(' ').filter(Boolean);
    const sorted = [...chips].sort((a,b) => {
      const alphabetical = a.dataset.name.localeCompare(b.dataset.name, document.documentElement.lang);
      return sort.value === 'count' ? Number(b.dataset.count) - Number(a.dataset.count) || alphabetical : alphabetical;
    });
    const fragment = document.createDocumentFragment();
    let matches = 0;
    sorted.forEach(chip => {
      const haystack = normalize(chip.dataset.search);
      const matchesQuery = words.every(word => haystack.includes(word));
      if (matchesQuery) matches++;
      chip.hidden = !matchesQuery;
      fragment.appendChild(chip);
    });
    grid.appendChild(fragment);
    status.textContent = `${matches} / ${chips.length} ${status.dataset.unit}`;
    empty.hidden = matches !== 0;
    more.hidden = expanded || matches === 0;
    if (!expanded && matches > 0) {
      // Measure the actual wrapped rows so long names, fonts and narrow screens
      // use the available space just as accurately as a wide desktop.
      const gridTop = grid.getBoundingClientRect().top + window.scrollY;
      const footer = document.querySelector('.site-footer');
      const footerHeight = footer ? footer.getBoundingClientRect().height : 0;
      const buttonStyle = getComputedStyle(more);
      const buttonSpace = more.getBoundingClientRect().height + parseFloat(buttonStyle.marginTop || 0);
      const content = grid.closest('.article-content');
      const bottomPadding = content ? parseFloat(getComputedStyle(content).paddingBottom || 0) : 0;
      const availableHeight = window.innerHeight - gridTop - footerHeight - buttonSpace - bottomPadding - 32;
      const matching = sorted.filter(chip => !chip.hidden);
      const top = grid.getBoundingClientRect().top;
      const firstRowBottom = matching[0].getBoundingClientRect().bottom - top;
      const heightLimit = Math.max(firstRowBottom, availableHeight);
      // Read every position before hiding anything: changing display reflows the grid.
      const fits = matching.map(chip => chip.getBoundingClientRect().bottom - top <= heightLimit + 1);
      matching.forEach((chip, index) => { chip.hidden = !fits[index]; });
      more.hidden = fits.every(Boolean);
    }
    more.setAttribute('aria-expanded', String(expanded));
  };
  input.addEventListener('input', render);
  sort.addEventListener('change', render);
  more.addEventListener('click', () => { expanded = true; render(); });
  let resizeFrame;
  const scheduleRender = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(render);
  };
  window.addEventListener('resize', scheduleRender);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleRender);
  const reveal = () => {
    // Fit all rows synchronously while the pending CSS keeps them out of view.
    render();
    document.documentElement.setAttribute('data-taxonomy-state','ready');
  };
  // Container width can change without a window resize (for example a side panel).
  if (window.ResizeObserver) {
    let previousWidth = grid.getBoundingClientRect().width;
    new ResizeObserver(() => {
      const width = grid.getBoundingClientRect().width;
      if (width !== previousWidth) { previousWidth = width; scheduleRender(); }
    }).observe(grid);
  }
  // Reveal the final wrapped rows once, after self-hosted fonts have settled.
  // The server-rendered list stays complete and usable when JavaScript is disabled.
  if (document.fonts) document.fonts.ready.then(reveal);
  else reveal();
})();
