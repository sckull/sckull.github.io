// Post-image lightbox - click any inline content image (.content-img) to view it larger,
// with prev/next through every image in the post, a counter, and a close button. Ported
// from the parent zzo theme's PhotoSwipe-based gallery modal, but as plain vanilla JS - no
// external library, consistent with the rest of this theme's static/js/*.js scripts, and
// this project deliberately has no Hugo Pipes to bundle a third-party lib through anyway.
(function(){
  const images = Array.from(document.querySelectorAll('.article-content img.content-img'));
  if(!images.length) return;

  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = `
    <button type="button" class="lightbox-btn lightbox-close" aria-label="Close" title="Close">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
    </button>
    <button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous image" title="Previous">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
    </button>
    <button type="button" class="lightbox-btn lightbox-next" aria-label="Next image" title="Next">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 14 0"/><path d="m12 5 7 7-7 7"/></svg>
    </button>
    <img class="lightbox-img" src="" alt="">
    <div class="lightbox-counter"></div>
  `;
  document.body.appendChild(overlay);

  const imgEl = overlay.querySelector('.lightbox-img');
  const counterEl = overlay.querySelector('.lightbox-counter');
  const closeBtn = overlay.querySelector('.lightbox-close');
  const prevBtn = overlay.querySelector('.lightbox-prev');
  const nextBtn = overlay.querySelector('.lightbox-next');
  const hasMultiple = images.length > 1;
  prevBtn.style.display = hasMultiple ? 'grid' : 'none';
  nextBtn.style.display = hasMultiple ? 'grid' : 'none';

  let index = 0;
  let triggerEl = null;

  function show(i){
    index = (i + images.length) % images.length;
    const src = images[index].getAttribute('src');
    imgEl.src = src;
    imgEl.alt = images[index].getAttribute('alt') || '';
    counterEl.textContent = (index + 1) + ' / ' + images.length;
  }

  function open(i, trigger){
    triggerEl = trigger;
    show(i);
    overlay.classList.add('open');
    lockScroll();
    // requestAnimationFrame, not an immediate call - same display:none -> flex toggle as
    // nav.js's search popup, which needs a layout flush before focus reliably lands (see
    // that file's own comment on the same pattern).
    requestAnimationFrame(()=> closeBtn.focus());
    document.addEventListener('keydown', onKeydown);
  }

  function close(){
    overlay.classList.remove('open');
    unlockScroll();
    imgEl.src = '';
    document.removeEventListener('keydown', onKeydown);
    triggerEl?.focus();
  }
  // Exposed so nav.js's single global Escape handler (which already knows the priority
  // order between every overlay on the page - search popup, nav dropdowns, mobile nav) can
  // close this one too, instead of this file keeping its own independent Escape listener.
  window.__closeLightbox = close;

  function onKeydown(e){
    // Escape is handled by nav.js's shared handler now - this listener only needs to stay
    // registered (while open) for the arrow-key image navigation, which is specific to this
    // overlay and has nowhere else to live.
    if(hasMultiple && e.key === 'ArrowRight') show(index + 1);
    else if(hasMultiple && e.key === 'ArrowLeft') show(index - 1);
  }

  images.forEach((img, i) => {
    img.addEventListener('click', () => open(i, img));
  });
  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', () => show(index - 1));
  nextBtn.addEventListener('click', () => show(index + 1));
  // click on the dark backdrop (not the image or a button) closes too
  overlay.addEventListener('click', e => {
    if(e.target === overlay) close();
  });
})();
