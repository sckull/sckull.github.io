// Year filtering across all published posts; All years restores the paginated archive.
(() => {
  const archive = document.querySelector('.archive-filter');
  if (!archive) return;
  const groups = [...archive.querySelectorAll('[data-archive-year]')];
  const results = archive.querySelector('.browse-results');
  const year = archive.querySelector('.browse-year');
  const defaults = [...document.querySelectorAll('[data-browse-default],.main > .pagination')];
  const render = () => {
    const active = Boolean(year?.value);
    let hasResults = false;
    groups.forEach(group => {
      group.hidden = Boolean(year?.value && year.value !== group.dataset.archiveYear);
      if (!group.hidden) hasResults = true;
    });
    results.hidden = !active || !hasResults;
    defaults.forEach(element => { element.hidden = active; });
    archive.querySelector('.browse-empty').hidden = !active || hasResults;
  };
  year?.addEventListener('change', render);
  render();
})();
