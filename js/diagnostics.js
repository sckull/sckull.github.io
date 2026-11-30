(() => {
  if(!document.getElementById('sys-platform'))return;
  const set=(id,value)=>{const element=document.getElementById(id);if(element)element.textContent=String(value);};
  set('sys-platform',navigator.platform||'n/a');
  set('sys-language',navigator.language||'n/a');
  set('sys-cores',navigator.hardwareConcurrency||'n/a');
  set('sys-memory',navigator.deviceMemory?`${navigator.deviceMemory} GB`:'n/a');
  set('sys-screen',`${screen.width}x${screen.height}`);
  set('sys-pixelratio',(devicePixelRatio||1).toFixed(2));
  set('sys-host',location.host);
  set('sys-useragent',navigator.userAgent);
  const agent=navigator.userAgent;
  // Prefer the browser's own brand; Chromium-compatible browsers share Chrome's UA token.
  const brands=navigator.userAgentData?.brands||[];
  const brand=brands.find(item=>/Microsoft Edge|Opera|Google Chrome|Brave/i.test(item.brand));
  const browserTokens=[
    ['Edge',/(?:Edg|EdgA|EdgiOS)\/([\d.]+)/],
    ['Opera',/(?:OPR|OPiOS)\/([\d.]+)/],
    ['Samsung Internet',/SamsungBrowser\/([\d.]+)/],
    ['Firefox',/(?:Firefox|FxiOS)\/([\d.]+)/],
    ['Chrome',/(?:Chrome|CriOS)\/([\d.]+)/],
    ['Safari',/Version\/([\d.]+).*Safari\//]
  ];
  const match=browserTokens.map(([name,pattern])=>({name,version:agent.match(pattern)?.[1]})).find(item=>item.version);
  // Some Chromium browsers intentionally conceal their identity; show only reported information.
  set('sys-browser',brand?`${brand.brand.replace('Google ','').replace('Microsoft ','')} ${brand.version.split('.')[0]}`:match?`${match.name} ${match.version.split('.')[0]}`:'n/a');
  const os=navigator.userAgentData?.platform||(/Android/.test(agent)?'Android':/iPhone|iPad/.test(agent)?'iOS':/Windows/.test(agent)?'Windows':/Mac/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'n/a');
  set('sys-os',os);
  try{set('sys-timezone',Intl.DateTimeFormat().resolvedOptions().timeZone);}catch{}
  navigator.userAgentData?.getHighEntropyValues(['architecture','bitness']).then(info=>{
    if(info.architecture)set('sys-arch',info.architecture+(info.bitness?` ${info.bitness}-bit`:''));
  }).catch(()=>{});
  const resize=()=>{set('sys-viewport',`${innerWidth}x${innerHeight}`);set('sys-pixelratio',(devicePixelRatio||1).toFixed(2));};
  window.addEventListener('resize',resize);resize();
  const started=performance.now();
  const updateUptime=()=>{if(document.hidden)return;const seconds=Math.floor((performance.now()-started)/1000);set('sys-uptime',`${Math.floor(seconds/60)}m ${seconds%60}s`);};
  setInterval(updateUptime,1000);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  fetch('https://api.ipify.org?format=json',{signal:controller.signal}).then(response=>response.ok?response.json():null).then(data=>{
    if(typeof data?.ip==='string'&&/^[0-9a-f:.]+$/i.test(data.ip))set('sys-ip',data.ip);
  }).catch(()=>{}).finally(()=>clearTimeout(timeout));
})();
