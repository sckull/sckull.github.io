// Shared helpers for the other static/js/*.js scripts (no bundler/modules here, so this
// just defines globals - must load before any script that calls rafThrottle, copyText,
// lockScroll or unlockScroll, see
// layouts/partials/script/main.html).

// Shared clipboard helper for code, heading and post-link controls.
async function copyText(text){
  try {
    if(navigator.clipboard && window.isSecureContext){
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Use the selection-based fallback below. */ }
  const active=document.activeElement;
  const selection=window.getSelection();
  const ranges=selection ? Array.from({length:selection.rangeCount},(_,i)=>selection.getRangeAt(i).cloneRange()) : [];
  const input=document.createElement('textarea');
  input.value=text;
  input.readOnly=true;
  input.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(input);
  try {
    input.focus({preventScroll:true});
    input.select();
    if(!document.execCommand('copy')) throw new Error('Clipboard unavailable');
    return true;
  } finally {
    input.remove();
    if(active && active.focus) active.focus({preventScroll:true});
    if(selection){ selection.removeAllRanges(); ranges.forEach(range=>selection.addRange(range)); }
  }
}
window.copyText=copyText;

// Wraps fn so it runs at most once per animation frame - the standard scroll/resize-handler
// throttle idiom (nav.js's header hide-on-scroll and content.js's TOC scroll-spy both need
// this independently) without duplicating the ticking/requestAnimationFrame bookkeeping in
// every file that needs it.
function rafThrottle(fn){
  let ticking = false;
  return function(...args){
    if(ticking) return;
    ticking = true;
    requestAnimationFrame(()=>{
      fn.apply(this, args);
      ticking = false;
    });
  };
}

// Reference-counted body-scroll lock, shared by every overlay that needs to freeze the page
// behind it (the search popup and the image lightbox, so far). A plain on/off flag would
// break if one overlay's close() ran while another was still open (closing one would
// unlock scroll out from under the other) - counting how many overlays currently want the
// lock means the body only actually unlocks once none of them do.
let _scrollLockCount = 0;
function lockScroll(){
  _scrollLockCount++;
  document.body.style.overflow = "hidden";
}
function unlockScroll(){
  _scrollLockCount = Math.max(0, _scrollLockCount - 1);
  if(_scrollLockCount === 0) document.body.style.overflow = "";
}
