// Progressive enhancement: native details/summary remains usable without JavaScript.
(() => {
  const details = document.querySelector('.mobile-home-categories');
  if (!details) return;
  const summary = details.querySelector('summary');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let animation = null;
  let targetOpen = details.open;

  function finish() {
    animation?.cancel();
    animation = null;
    details.open = targetOpen;
    details.style.overflow = '';
    delete details.dataset.animationState;
  }

  summary.addEventListener('click', event => {
    event.preventDefault();
    const start = details.getBoundingClientRect().height;
    targetOpen = animation ? !targetOpen : !details.open;
    animation?.cancel();
    animation = null;
    if (reducedMotion.matches || !details.animate) {
      finish();
      return;
    }
    // Keep the native panel open until a closing animation finishes.
    details.open = true;
    details.dataset.animationState = targetOpen ? 'opening' : 'closing';
    const style = getComputedStyle(details);
    const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const end = targetOpen ? details.getBoundingClientRect().height : summary.getBoundingClientRect().height + borders;
    details.style.overflow = 'hidden';
    const current = details.animate([{height: `${start}px`}, {height: `${end}px`}], {
      duration: 220,
      easing: 'cubic-bezier(.2,.7,.2,1)'
    });
    animation = current;
    current.onfinish = () => { if (animation === current) finish(); };
  });
  reducedMotion.addEventListener('change', () => { if (animation) finish(); });
  window.addEventListener('resize', () => { if (animation) finish(); });
})();
