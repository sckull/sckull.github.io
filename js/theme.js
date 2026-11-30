// One theme contract for first paint, persistence, and the header toggle.
(() => {
  const root=document.documentElement;
  const themes=(root.getAttribute('data-theme-options') || 'light,mono').split(',');
  const fallback=themes.includes(root.getAttribute('data-theme')) ? root.getAttribute('data-theme') : 'mono';
  const colors=JSON.parse(root.getAttribute('data-theme-colors') || '{"light":"#fcf7e3","mono":"#080808"}');
  function apply(theme, persist=false, notify=false){
    if(!themes.includes(theme)) theme=fallback;
    root.setAttribute('data-theme',theme);
    root.setAttribute('data-color-scheme',theme==='light' ? 'light' : 'dark');
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta && colors[theme]) meta.setAttribute('content',colors[theme]);
    if(persist){ try{localStorage.setItem('theme',theme);}catch(e){} }
    if(notify) window.dispatchEvent(new CustomEvent('themechange',{detail:{theme}}));
    return theme;
  }
  let saved;
  try{saved=localStorage.getItem('theme');}catch(e){}
  apply(themes.includes(saved) ? saved : fallback);
  window.blogTheme={
    themes,
    current:()=>root.getAttribute('data-theme'),
    next:()=>apply(themes[(themes.indexOf(root.getAttribute('data-theme'))+1)%themes.length],true,true)
  };
})();
