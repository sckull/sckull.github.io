// Hidden PDF viewers stay inert until their Expand section is opened.
function loadExpandedPdfs(container){
  container.querySelectorAll('template[data-pdf-viewer]').forEach(template=>{
    if(!template.closest('.expand:not(.open)')) template.replaceWith(template.content.cloneNode(true));
  });
}

// Expand shortcode
document.addEventListener('click', e=>{
  const h=e.target.closest('.expand-header');
  if(h){
    const isOpen=h.parentElement.classList.toggle('open');
    h.setAttribute('aria-expanded', isOpen);
    if(isOpen) loadExpandedPdfs(h.parentElement);
  }
});
// Expand post tag links below their disclosure.
document.addEventListener('click',e=>{
  const button=e.target.closest('.article-tags-more');
  if(!button)return;
  const panelId=button.getAttribute('aria-controls');
  const extra=panelId?document.getElementById(panelId):button.nextElementSibling;
  if(!extra || !extra.classList.contains('article-tags-extra'))return;
  const expanded=button.getAttribute('aria-expanded')==='true';
  button.setAttribute('aria-expanded',String(!expanded));
  extra.hidden=expanded;
  const label=expanded?button.dataset.moreLabel:button.dataset.lessLabel;
  if(label)button.textContent=label;
});
function bindCopyFeedback(button, feedback, getText){
  let reset;
  button.addEventListener('click', async e=>{
    e.preventDefault();
    e.stopPropagation();
    clearTimeout(reset);
    feedback.classList.remove('show');
    feedback.textContent='';
    try {
      await window.copyText(getText());
      feedback.textContent='copied!';
    } catch {
      feedback.textContent='copy failed';
    }
    feedback.classList.add('show');
    reset=setTimeout(()=>{ feedback.classList.remove('show'); feedback.textContent=''; },1800);
  });
}

// Direct Hugo Highlight output and raw HTML <pre> bypass the Markdown fence hook.
// Give them the same header without replacing existing filename/import headers or Gists.
document.querySelectorAll('.article-content pre').forEach(pre=>{
  if(pre.closest('.codeblock, .gist, .chart-container')) return;
  if(!pre.textContent.trim()) return;
  const table=pre.closest('.lntable');
  if(table && pre.closest('td') === table.querySelector('td')) return;
  let code=pre.querySelector('code');
  const languageClass=Array.from(code?.classList || pre.classList).find(name=>name.startsWith('language-'));
  const language=code?.dataset.lang || pre.dataset.lang || languageClass?.slice(9) || 'text';
  if(!code){
    code=document.createElement('code');
    while(pre.firstChild) code.appendChild(pre.firstChild);
    pre.appendChild(code);
  }
  const source=pre.closest('.highlight') || pre;
  const block=document.createElement('div');
  block.className='codeblock';
  block.dataset.language=language;
  const header=document.createElement('div');
  header.className='codeblock__header';
  const title=document.createElement('span');
  title.className='codeblock__title';
  title.textContent=language;
  header.appendChild(title);
  const body=document.createElement('div');
  body.className='codeblock__body';
  source.before(block);
  body.appendChild(source);
  block.append(header,body);
});

// Copy code button - div.copy (fixed to wrapper, not scrolling) + shortcut codeblock
function addCopyButton(container, codeEl, label='Copy code to clipboard'){
  const copyDiv=document.createElement('div');
  copyDiv.className='copy';
  const feedback=document.createElement('div');
  feedback.setAttribute('aria-live','polite');
  feedback.className='feedback';
  const btn=document.createElement('button');
  btn.type='button';
  btn.title=label;
  btn.setAttribute('aria-label',label);
  btn.appendChild(document.createElement('div'));
  copyDiv.appendChild(feedback);
  copyDiv.appendChild(btn);
  container.appendChild(copyDiv);
  bindCopyFeedback(btn, feedback, ()=>{
    const code=codeEl.cloneNode(true);
    code.querySelectorAll('.ln, .lnt, .lnlinks').forEach(lineNumber=>lineNumber.remove());
    return code.textContent;
  });
}
document.querySelectorAll('pre code').forEach(el=>{
  const pre=el.parentElement;
  if(!pre) return;
  // table linenos (chroma lntable) - attach copy to .highlight container
  const lntable = pre.closest('.lntable');
  if(lntable && pre.closest('td') === lntable.querySelector('td')) return;
  // The outer codeblock owns the header and copy control, including table line numbers.
  const codeblock = pre.closest('.codeblock');
  if(codeblock){
    if(codeblock.querySelector(':scope > .copy')) return;
    // Condensed output always copies the full source, including hidden lines.
    const fullOutput=codeblock.querySelector('.code-output__full pre code');
    addCopyButton(codeblock, fullOutput || el, fullOutput ? 'Copy full output' : undefined);
    return;
  }
  if(lntable){
    const highlight = pre.closest('.highlight');
    if(highlight){
      if(highlight.querySelector(':scope > .copy')) return;
      highlight.style.position='relative';
      addCopyButton(highlight, el);
      return;
    }
  }
  if(pre.closest('.code-copy-wrap')) return;
  const wrap=document.createElement('div');
  wrap.className='code-copy-wrap';
  pre.parentNode.insertBefore(wrap, pre);
  wrap.appendChild(pre);
  addCopyButton(wrap, el);
});

// Chroma pads the first number to the width of the entire gutter. Watch it so
// the divider also lines up after fonts load or a hidden code panel opens.
if(typeof ResizeObserver==='function'){
  const lineNumberDivider=new ResizeObserver(entries=>{
    for(const {target:number} of entries){
      const code=number.closest('code');
      const bounds=number.getBoundingClientRect();
      if(!bounds.width) continue;
      const border=getComputedStyle(number).borderRightWidth;
      code.style.setProperty('--line-number-divider-x', `${bounds.right-code.getBoundingClientRect().left-parseFloat(border)}px`);
      code.style.setProperty('--line-number-divider-width', border);
      code.classList.add('has-line-number-divider');
    }
  });
  document.querySelectorAll('.article-content pre.chroma > code').forEach(code=>{
    const firstNumber=code.querySelector('.ln');
    if(firstNumber) lineNumberDivider.observe(firstNumber, {box:'border-box'});
  });
}

// Heading anchor copy-link (single posts) - hover a heading to reveal a small link icon,
// click it to copy that heading's URL. Ported from backup-blog's zzo theme
// (single-script.html's ".anchor" links) using the native Clipboard API instead of
// pulling in ClipboardJS - see .heading-anchor in pages/single.css for the hover reveal.
// Independent of whatever the render-heading.html hook currently does to heading levels:
// this just wires up whatever h1-h6 elements actually have an id in .article-content.
document.querySelectorAll('.article-content h1[id], .article-content h2[id], .article-content h3[id], .article-content h4[id], .article-content h5[id], .article-content h6[id]').forEach(function(h){
  const wrap=document.createElement('span');
  wrap.className='heading-anchor-wrap';
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='heading-anchor';
  btn.title='Copy link';
  btn.setAttribute('aria-label','Copy link to this heading');
  btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
  const feedback=document.createElement('span');
  feedback.className='heading-anchor-feedback';
  feedback.setAttribute('aria-live','polite');
  bindCopyFeedback(btn, feedback, function(){
    const url=new URL(location.href);
    url.hash=h.id;
    return url.href;
  });
  wrap.appendChild(btn);
  wrap.appendChild(feedback);
  h.appendChild(wrap);
});

// TOC scroll tracking and desktop branch folding.
document.addEventListener('DOMContentLoaded', ()=>{
  const toc = document.querySelector('.toc-sidebar');
  const tocNav = toc ? toc.querySelector('.toc-nav') : null;
  const expanded = tocNav?.dataset.expanded === 'true';
  const content = document.querySelector('.article-content');
  if(!toc || !tocNav || !content) return;
  const tocLinks = tocNav.querySelectorAll('a');
  let headings = Array.from(content.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter(h=>h.id);
  if(!tocLinks.length || !headings.length) return;
  const tocViewport = toc.querySelector('.toc-inner');
  const mobileTocNav = document.querySelector('.mobile-toc-nav');
  for(const viewport of [tocViewport, mobileTocNav]){
    if(!viewport?.firstElementChild) continue;
    const updateFades = ()=>{
      const {scrollTop, scrollHeight, clientHeight} = viewport;
      const maxScroll = scrollHeight - clientHeight;
      // Allow for rounding between fractional scrollTop and integer heights.
      viewport.classList.toggle('has-toc-content-above', maxScroll > 1 && scrollTop > 1);
      viewport.classList.toggle('has-toc-content-below', maxScroll - scrollTop > 1);
    };
    viewport.addEventListener('scroll', rafThrottle(updateFades), {passive:true});
    const resizeObserver = new ResizeObserver(updateFades);
    resizeObserver.observe(viewport);
    resizeObserver.observe(viewport.firstElementChild);
    updateFades();
  }
  function keepCurrentLinkVisible(link){
    if(!tocViewport || !tocViewport.clientHeight) return;
    const frame=tocViewport.getBoundingClientRect();
    const entry=link.getBoundingClientRect();
    const padding=parseFloat(getComputedStyle(tocViewport).scrollPaddingTop) || 0;
    if(entry.top < frame.top + padding) tocViewport.scrollTop += entry.top - frame.top - padding;
    else if(entry.bottom > frame.bottom - padding) tocViewport.scrollTop += entry.bottom - frame.bottom + padding;
  }
  // Hugo's TOC generator can wrap everything in an anchor-less phantom root <li> when the
  // article's first heading isn't at tableOfContents.startLevel (e.g. body content starting
  // at H2 while startLevel=1, or a heading chain deep enough to interact with endLevel) -
  // unwrap any such phantom levels so "top level" below matches what a reader actually sees
  // as the top level, not an invisible wrapper that would otherwise get folded away too.
  let effectiveRoot = tocNav.querySelector('ul');
  while(effectiveRoot && effectiveRoot.children.length === 1 && !effectiveRoot.children[0].querySelector(':scope > a')){
    const nested = effectiveRoot.children[0].querySelector(':scope > ul');
    if(!nested) break;
    effectiveRoot = nested;
  }
  // .toc-collapsed (class, not inline style.display) so pages/single.css can transition
  // max-height/opacity on fold/unfold instead of the section just snapping open/closed.
  const allUls = tocNav.querySelectorAll('ul');
  function hideAllNested(){
    if(expanded) return;
    allUls.forEach(ul=>{ if(ul!==effectiveRoot && ul.parentElement.tagName==='LI') ul.classList.add('toc-collapsed'); });
  }
  hideAllNested();
  function showBranch(a){
    hideAllNested();
    tocLinks.forEach(l=>l.classList.remove('active'));
    if(!a) return;
    a.classList.add('active');
    if(expanded){ keepCurrentLinkVisible(a); return; }
    // show direct child ul of active li
    const li = a.parentElement;
    const childUl = li ? li.querySelector(':scope > ul') : null;
    if(childUl) childUl.classList.remove('toc-collapsed');
    // show all ancestors
    let el=a.parentElement;
    while(el && el!==tocNav){
      if(el.tagName==='UL') el.classList.remove('toc-collapsed');
      if(el.tagName==='LI' && el.parentElement.tagName==='UL') el.parentElement.classList.remove('toc-collapsed');
      el=el.parentElement;
    }
  }
  // no heading highlighted until scroll actually reaches one
  hideAllNested();
  tocLinks.forEach(l=>l.classList.remove('active'));
  // Mobile sticky reading bar (single.html's .mobile-toc-container, single.css) - the same
  // currentId this scroll-spy already computes for the desktop sidebar also drives its
  // title text; its progress ring tracks .article-content's own scroll fraction
  // independently of currentId, so it still moves even before/after the first/last heading.
  const mobileTitle = document.getElementById('mobileTocTitle');
  const mobileProgress = document.getElementById('mobileTocProgressCircle');
  const goTop = document.getElementById('goTop');
  const goTopProgress = document.getElementById('goTopProgressPath');
  if(goTop && goTopProgress) goTop.classList.add('has-reading-progress');
  const mobileTitleDefault = mobileTitle ? mobileTitle.textContent : '';
  const mobileLinks = new Map(Array.from(mobileTocNav?.querySelectorAll('a') ?? [], link=>[link.hash, link]));
  let currentMobileLink = null;
  function updateMobileToc(link){
    const nextLink = link ? mobileLinks.get(link.hash) ?? null : null;
    if(nextLink === currentMobileLink) return;
    currentMobileLink?.removeAttribute('aria-current');
    nextLink?.setAttribute('aria-current', 'location');
    currentMobileLink = nextLink;
    if(mobileTitle) mobileTitle.textContent = nextLink?.textContent ?? mobileTitleDefault;
  }
  const MOBILE_PROGRESS_CIRCUMFERENCE = 62.83; // 2*PI*10, matching the ring's r=10 (single.html)
  const GO_TOP_PROGRESS_PERIMETER = 88; // 4*22, matching the square SVG track (baseof.html)
  function updateReadingProgress(){
    if(!mobileProgress && !goTopProgress) return;
    const rect = content.getBoundingClientRect();
    const scrolled = -rect.top;
    const progress = Math.min(1, Math.max(0, scrolled / Math.max(1, content.offsetHeight - window.innerHeight)));
    if(mobileProgress) mobileProgress.style.strokeDashoffset = MOBILE_PROGRESS_CIRCUMFERENCE * (1 - progress);
    if(goTopProgress) goTopProgress.style.strokeDashoffset = GO_TOP_PROGRESS_PERIMETER * (1 - progress);
  }
  // robust scroll: use getBoundingClientRect + scrollY
  const onScroll = rafThrottle(()=>{
    updateReadingProgress();
    // Read the header's real height off --header-total-h (nav.js keeps it in sync via
    // ResizeObserver, including the extra height the mobile TOC bar adds below 1300px)
    // instead of a hardcoded guess - a fixed number here only ever matched the desktop
    // default and drifted wherever the header's actual height differs.
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-total-h')) || 64;
    const offset = headerH + 56; // comfortable reading margin below the header
    let currentId=null;
    let closestTop = -Infinity;
    for(const h of headings){
      const top = h.getBoundingClientRect().top;
      if(top - offset <= 0 && top > closestTop){
        closestTop=top;
        currentId=h.id;
      }
    }
    if(!currentId){
      // above the first heading - no highlight
      if(tocViewport && expanded) tocViewport.scrollTop=0;
      hideAllNested();
      tocLinks.forEach(l=>l.classList.remove('active'));
      updateMobileToc(null);
      return;
    }
    if(currentId){
      const a=tocNav.querySelector('a[href="#'+CSS.escape(currentId)+'"]');
      if(a) showBranch(a);
      updateMobileToc(a);
    }
  });
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', onScroll);
  // Run once immediately for whatever layout already exists (covers a URL fragment the
  // browser already scrolled to before this ran) - a fixed setTimeout(100) here used to
  // claim it was waiting for images, but 100ms is well short of real image load time on an
  // image-heavy post, so it never actually achieved that; 'load' below is what actually
  // re-checks once every image has settled and any reflow they caused is done.
  onScroll();
  window.addEventListener('load', onScroll);
});


// Steps/timeline reveal-on-scroll - each node's marker pops in, its title/content fade up,
// and the line connecting it to the NEXT node draws in once that next node has also been
// revealed (components/showcase-shortcodes.css has the actual animation). One-shot: once an
// item is revealed it stays revealed and isn't observed again, since two independently
// observed adjacent items can fall out of sync mid-scroll if reveals could also reverse.
// The line-to-next-node coordination toggles a plain .line-visible class on the PREVIOUS
// item whenever the current one reveals, rather than a CSS :has(+ .steps-item.is-visible)
// selector: :has() forces the browser to re-evaluate style on a live relational query
// against every list item's sibling on each intersection change, on top of the per-item
// transform/opacity transitions already running, which caused rendering glitches during
// fast scroll.
document.addEventListener('DOMContentLoaded', ()=>{
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(!('IntersectionObserver' in window)) return;
  const lists = document.querySelectorAll('.steps, .timeline');
  if(!lists.length) return;
  lists.forEach(list=>{
    const items = Array.from(list.querySelectorAll(':scope > .steps-item, :scope > .timeline-item'));
    if(!items.length) return;
    list.classList.add('js-reveal');
    const observer = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting) return;
        const item = entry.target;
        item.classList.add('is-visible');
        observer.unobserve(item);
        // Entries in one callback batch aren't guaranteed to be in DOM order (a fast scroll
        // jump can reveal several items at once), so check both directions rather than
        // assuming the previous item always reveals first.
        const idx = items.indexOf(item);
        const prev = idx > 0 ? items[idx - 1] : null;
        const next = items[idx + 1];
        if(prev && prev.classList.contains('is-visible')) prev.classList.add('line-visible');
        if(next && next.classList.contains('is-visible')) item.classList.add('line-visible');
      });
    }, { threshold:0.2, rootMargin:'0px 0px -10% 0px' });
    items.forEach(item=> observer.observe(item));
  });
});

// Keep the floating control clear of the footer's copyright and language controls.
(() => {
  const button=document.getElementById('goTop');
  if(!button)return;
  const footer=document.querySelector('.footer-bottom');
  let queued=false;
  const update=()=>{
    queued=false;
    const safe=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom-inset'))||0;
    let bottom=20+safe;
    if(footer){const rect=footer.getBoundingClientRect();if(rect.top<innerHeight&&rect.bottom>0)bottom=Math.max(bottom,innerHeight-rect.top+12);}
    button.style.setProperty('--go-top-bottom',`${bottom}px`);
  };
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  update();
})();

// Place the active marker on the same 1px rail even for nested TOC entries.
(() => {
  const list=document.querySelector('.toc-sidebar .toc-nav #TableOfContents > ul');
  if(!list)return;
  let queued=false;
  const update=()=>{
    queued=false;
    const active=list.querySelector('a.active');
    if(!active||!list.getClientRects().length){list.style.setProperty('--toc-active-height','0px');return;}
    const rail=list.getBoundingClientRect(),link=active.getBoundingClientRect();
    const top=Math.max(0,link.top-rail.top-3);
    list.style.setProperty('--toc-active-top',`${top}px`);
    list.style.setProperty('--toc-active-height',`${Math.max(0,Math.min(rail.height-top,link.height+6))}px`);
  };
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};
  new MutationObserver(schedule).observe(list,{attributes:true,attributeFilter:['class'],subtree:true,childList:true});
  new ResizeObserver(schedule).observe(list);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  document.fonts?.ready.then(schedule);
  schedule();
})();
