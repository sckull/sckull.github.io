// Preserve native document scrolling while keeping the sidebar's lower sections visible.
(() => {
  const sidebar = document.querySelector('.sidebar--with-pinned');
  if (!sidebar) return;
  let queued = false;
  const update = () => {
    queued = false;
    const top = Math.min(24, window.innerHeight - sidebar.offsetHeight - 24);
    sidebar.style.setProperty('--sidebar-sticky-top', `${top}px`);
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  new ResizeObserver(schedule).observe(sidebar);
  window.addEventListener('resize', schedule);
  if (document.fonts) document.fonts.ready.then(schedule);
  update();
})();
