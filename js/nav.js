// Header-height sync - keeps --header-total-h (layout/header.css) matched to
// .site-header-group's REAL rendered height (header-inner, plus the mobile TOC bar's own
// height whenever it's showing - single.html's "mobileToc" block, now rendered as its plain
// in-flow sibling, see baseof.html/header.css), instead of a number hand-tracked per
// breakpoint in base/responsive.css. That approach broke repeatedly: a breakpoint got missed,
// then the header's real height between 768px and 1300px turned out not to be a fixed
// constant at all (it depends on how the nav content wraps), then the mobile TOC bar's own
// height (when it moved into the group) would have needed tracking too. A ResizeObserver
// measures the truth directly off the DOM and writes it as a CSS custom property, so
// body's padding-top (the only thing left reading it - reset.css) self-corrects on every
// resize or content change instead of needing a new hardcoded number every time something
// about the header or the mobile TOC bar changes. The static value still set directly in
// header.css is left in place as a same-paint-frame default (this runs a moment after first
// paint, at the end of body) - not load-bearing once this runs.
(function(){
  const root=document.documentElement;
  const header=document.querySelector(".site-header-group");
  if(!header) return;
  function sync(){
    root.style.setProperty("--header-total-h", header.getBoundingClientRect().height+"px");
  }
  sync();
  if(window.ResizeObserver){
    new ResizeObserver(sync).observe(header);
  } else {
    window.addEventListener("resize", sync);
  }
})();

// Keep the toggle's description in sync with the Light/Dark selection.
(function(){
  const button=document.getElementById('themeToggle');
  const theme=window.blogTheme;
  if(!button || !theme) return;
  const names={light:'Light',mono:'Dark'};
  function sync(){
    const current=theme.current();
    const next=theme.themes[(theme.themes.indexOf(current)+1)%theme.themes.length];
    const description=`Theme: ${names[current]}. Switch to ${names[next]}.`;
    button.title=description;
    button.setAttribute('aria-description',description);
  }
  button.addEventListener('click',()=>{
    theme.next();
    sync();
  });
  sync();
})();

// Go top
(function(){
  const btn=document.getElementById('goTop');
  if(!btn) return;
  window.addEventListener('scroll', ()=>{
    if(window.scrollY>400) btn.classList.add('show'); else btn.classList.remove('show');
  });
  btn.addEventListener('click', ()=> window.scrollTo({top:0, behavior:'smooth'}));
})();

// Header hide on scroll down, show on scroll up - fixed on all viewports (like zzo). Toggled
// on .site-header-group (not .site-header itself) so the mobile TOC bar hides/shows together
// with the header instead of staying stuck in place while the header slides out from under it.
(function(){
  const header=document.querySelector(".site-header-group");
  if(!header) return;
  let lastY=window.scrollY;
  window.addEventListener("scroll", rafThrottle(()=>{
    const cur=window.scrollY;
    const diff=cur-lastY;
    if(cur>80 && diff>2) header.classList.add("hide");
    else if(diff<-2 || cur<=80) header.classList.remove("hide");
    if(cur<=5) header.classList.remove("hide");
    lastY=cur;
  }), {passive:true});
})();

// Search popup toggle - also drives the backdrop dimming and body scroll lock the
// desktop popup uses (header.css); both are no-ops visually on mobile since
// responsive.css forces the backdrop off and the panel back to a plain top bar there.
(function(){
  const btn=document.getElementById("mobileSearchToggle");
  const panel=document.getElementById("mobileSearch");
  const backdrop=document.getElementById("searchBackdrop");
  const closeBtn=document.getElementById("mobileSearchClose");
  if(!btn||!panel) return;
  const input=panel.querySelector("input");
  function open(){
    panel.classList.add("open");
    backdrop?.classList.add("open");
    lockScroll();
    // requestAnimationFrame (not a guessed setTimeout) so focus fires after the browser has
    // actually flushed the display:none -> block/opacity toggle above - focusing an element
    // still mid-transition-from-hidden can silently no-op in some browsers.
    if(input) requestAnimationFrame(()=> input.focus());
  }
  function close(){
    panel.classList.remove("open");
    backdrop?.classList.remove("open");
    unlockScroll();
  }
  window.__closeSearchPopup = close;
  btn.addEventListener("click", (e)=>{
    e.stopPropagation();
    if(panel.classList.contains("open")) close(); else open();
  });
  closeBtn?.addEventListener("click", close);
  backdrop?.addEventListener("click", close);
  document.addEventListener("click", (e)=>{
    if(!panel.contains(e.target) && !btn.contains(e.target) && panel.classList.contains("open")){
      close();
    }
  });
})();

// Mobile nav toggle - responsive
(function(){
  const btn=document.getElementById("navToggle");
  const nav=document.querySelector(".nav");
  if(!btn||!nav) return;
  const menuIcon=btn.querySelector(".icon-menu");
  const closeIcon=btn.querySelector(".icon-close");
  btn.addEventListener("click", (e)=>{
    e.stopPropagation();
    nav.classList.toggle("open");
    const isOpen=nav.classList.contains("open");
    if(menuIcon) menuIcon.style.display=isOpen?"none":"block";
    if(closeIcon) closeIcon.style.display=isOpen?"block":"none";
  });
  document.addEventListener("click", (e)=>{
    if(!nav.contains(e.target) && !btn.contains(e.target) && nav.classList.contains("open")){
      nav.classList.remove("open");
      if(btn.querySelector(".icon-menu")){ btn.querySelector(".icon-menu").style.display="block"; btn.querySelector(".icon-close").style.display="none"; }
    }
  });
  nav.querySelectorAll("a").forEach(a=>{
    // don't close nav when clicking dropdown toggle or dropdown menu items (let dropdown JS handle it)
    if(a.classList.contains("nav-dropdown-toggle") || a.closest(".nav-dropdown-menu")) return;
    a.addEventListener("click", ()=>{
      if(window.innerWidth<=768){
        nav.classList.remove("open");
        if(btn.querySelector(".icon-menu")){ btn.querySelector(".icon-menu").style.display="block"; btn.querySelector(".icon-close").style.display="none"; }
      }
    });
  });
  window.addEventListener("resize", ()=>{
    if(window.innerWidth>768 && nav.classList.contains("open")){
      nav.classList.remove("open");
      if(btn.querySelector(".icon-menu")){ btn.querySelector(".icon-menu").style.display="block"; btn.querySelector(".icon-close").style.display="none"; }
    }
  });
  // Dropdown: click to toggle, stays open until outside click or toggle again (desktop + mobile)
  document.querySelectorAll(".nav-dropdown").forEach(dd=>{
    const toggle = dd.querySelector(".nav-dropdown-toggle");
    const menu = dd.querySelector(".nav-dropdown-menu");
    if(!toggle || !menu) return;
    toggle.addEventListener("click", (e)=>{
      e.preventDefault();
      e.stopPropagation();
      const wasOpen = dd.classList.contains("open");
      document.querySelectorAll(".nav-dropdown.open").forEach(o=>{
        if(o!==dd){ o.classList.remove("open"); o.querySelector(".nav-dropdown-toggle")?.setAttribute("aria-expanded", "false"); }
      });
      if(wasOpen) dd.classList.remove("open");
      else dd.classList.add("open");
      toggle.setAttribute("aria-expanded", wasOpen ? "false" : "true");
    });
    // keep open when clicking inside menu
    menu.addEventListener("click", (e)=> e.stopPropagation());
    // The menu also opens via plain CSS (:hover/:focus-within, header.css) without any
    // click, so aria-expanded needs its own hover/focus sync alongside the click handler
    // above - otherwise a screen reader announces "collapsed" for a menu a sighted mouse
    // or keyboard-tab user can already see open. Checked against the .open click-state (and
    // each other) before closing, so none of the three ways of opening it prematurely
    // reports collapsed while either of the other two still has it open.
    dd.addEventListener("mouseenter", ()=> toggle.setAttribute("aria-expanded", "true"));
    dd.addEventListener("mouseleave", ()=>{
      if(!dd.classList.contains("open") && !dd.contains(document.activeElement)){
        toggle.setAttribute("aria-expanded", "false");
      }
    });
    dd.addEventListener("focusin", ()=> toggle.setAttribute("aria-expanded", "true"));
    dd.addEventListener("focusout", ()=>{
      requestAnimationFrame(()=>{
        if(!dd.classList.contains("open") && !dd.matches(":hover") && !dd.contains(document.activeElement)){
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    });
  });
  document.addEventListener("click", (e)=>{
    if(!e.target.closest(".nav-dropdown")){
      document.querySelectorAll(".nav-dropdown.open").forEach(d=>{
        d.classList.remove("open");
        d.querySelector(".nav-dropdown-toggle")?.setAttribute("aria-expanded", "false");
      });
    }
  });
})();

// Escape closes whichever panel/dropdown is open, and returns focus to its trigger -
// clicking a button to open something but having no keyboard way to close it again is a
// real keyboard-trap-adjacent gap, even though the buttons themselves are focusable.
(function(){
  document.addEventListener("keydown", (e)=>{
    if(e.key !== "Escape") return;
    // Lightbox is the top-most, content-focused overlay (opened from within an article,
    // independent of anything in the header) - checked first so it never gets stuck open
    // behind whichever branch below happens to match first.
    const lightbox = document.querySelector(".lightbox-overlay.open");
    if(lightbox){
      window.__closeLightbox && window.__closeLightbox();
      return;
    }
    const mobileSearch = document.getElementById("mobileSearch");
    const mobileSearchBtn = document.getElementById("mobileSearchToggle");
    if(mobileSearch && mobileSearch.classList.contains("open")){
      if(window.__closeSearchPopup) window.__closeSearchPopup(); else mobileSearch.classList.remove("open");
      mobileSearchBtn?.focus();
      return;
    }
    const openDropdown = document.querySelector(".nav-dropdown.open");
    if(openDropdown){
      openDropdown.classList.remove("open");
      const ddToggle = openDropdown.querySelector(".nav-dropdown-toggle");
      ddToggle?.setAttribute("aria-expanded", "false");
      ddToggle?.focus();
      return;
    }
    const nav = document.querySelector(".nav");
    const navBtn = document.getElementById("navToggle");
    if(nav && nav.classList.contains("open")){
      nav.classList.remove("open");
      if(navBtn){
        const menuIcon = navBtn.querySelector(".icon-menu");
        const closeIcon = navBtn.querySelector(".icon-close");
        if(menuIcon) menuIcon.style.display = "block";
        if(closeIcon) closeIcon.style.display = "none";
        navBtn.focus();
      }
    }
  });
})();
