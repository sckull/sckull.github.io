// ---------------------------------------------------------------------------
// Shared WebGL dot-warp/dither shader - used by the site-wide background
// (#bgCanvas). Also used to run the per-post article-header cover
// (data-webgl-mask, single.html) until that was replaced with a plain static
// <img> per request - initDotWarpCanvas itself is unchanged either way, so
// re-adding that cover later is just re-adding its own init call below.
// ---------------------------------------------------------------------------

const DOT_WARP_VERT_SRC = `#version 300 es
layout(location = 0) in vec4 a_position;
void main() { gl_Position = a_position; }`;

const DOT_WARP_FRAG_SRC = `#version 300 es
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform vec4 u_colorFront;
uniform vec4 u_colorBack;
uniform float u_pxSize;
uniform float u_variedMotion;
uniform float u_layerPhase[5];
uniform float u_shapePhase;
out vec4 fragColor;
const int bayer4x4[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
float getBayerValue(vec2 uv){
  ivec2 pos = ivec2(mod(uv, 4.0));
  int index = pos.y * 4 + pos.x;
  return float(bayer4x4[index]) / 16.0;
}
void main(){
  float pxSize = u_pxSize * u_pixelRatio;
  vec2 pxSizeUv = gl_FragCoord.xy - 0.5 * u_resolution;
  pxSizeUv /= pxSize;
  vec2 uv = floor(pxSizeUv) * pxSize / u_resolution.xy + 0.5;
  uv -= 0.5;
  vec2 dithering_uv = pxSizeUv;
  float dithering = getBayerValue(dithering_uv) - 0.5;
  vec2 patternUV = uv * u_resolution / u_pixelRatio + 0.5;
  vec2 shape_uv = patternUV * 0.003;
  float t = 0.5 * u_time;
  for(float i = 1.0; i < 6.0; i++){
    float phase = mix(t, u_layerPhase[int(i) - 1], u_variedMotion);
    shape_uv.x += 0.6 / i * cos(i * 2.5 * shape_uv.y + phase);
    shape_uv.y += 0.6 / i * cos(i * 1.5 * shape_uv.x + phase);
  }
  float shapePhase = mix(t, u_shapePhase, u_variedMotion);
  float shape = 0.15 / abs(sin(shapePhase - shape_uv.y - shape_uv.x));
  shape = smoothstep(0.02, 1.0, shape);
  float res = step(0.5, shape + dithering);
  vec3 fg = u_colorFront.rgb * u_colorFront.a;
  vec3 bg = u_colorBack.rgb * u_colorBack.a;
  fragColor = vec4(mix(bg, fg, res), 1.0);
}`;

function compileShader(gl, type, source){
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if(!gl.getShaderParameter(shader, gl.COMPILE_STATUS)){
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function hexToVec4(hex){
  let h = hex.replace("#", "");
  if(h.length === 3) h = h.split("").map(c => c + c).join("");
  if(h.length === 6) h += "ff";
  return [parseInt(h.slice(0,2),16)/255, parseInt(h.slice(2,4),16)/255, parseInt(h.slice(4,6),16)/255, parseInt(h.slice(6,8),16)/255];
}

// Compiles+links the shared dot-warp program on `gl`, uploads the full-screen
// quad, and returns its uniform locations - or null if compilation/linking
// failed (caller should bail in that case).
function createDotWarpProgram(gl){
  const vs = compileShader(gl, gl.VERTEX_SHADER, DOT_WARP_VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, DOT_WARP_FRAG_SRC);
  if(!vs || !fs) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program, gl.LINK_STATUS)){
    console.error(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const positionLoc = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(positionLoc);
  gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

  return {
    program,
    uTime: gl.getUniformLocation(program, "u_time"),
    uResolution: gl.getUniformLocation(program, "u_resolution"),
    uPixelRatio: gl.getUniformLocation(program, "u_pixelRatio"),
    uColorFront: gl.getUniformLocation(program, "u_colorFront"),
    uColorBack: gl.getUniformLocation(program, "u_colorBack"),
    uPxSize: gl.getUniformLocation(program, "u_pxSize"),
    uVariedMotion: gl.getUniformLocation(program, "u_variedMotion"),
    uLayerPhase: gl.getUniformLocation(program, "u_layerPhase[0]"),
    uShapePhase: gl.getUniformLocation(program, "u_shapePhase"),
  };
}

// Drives one dot-warp canvas: shader setup, resize, theming, and the
// animation loop (frame-rate capped to ~30fps and paused on visibilitychange
// - both apply uniformly now, to the background and every per-post cover).
//
// opts:
//   speed         (default 0.85) - animation speed multiplier
//   pxSize        (default 3.0)  - dot size
//   container     (default: canvas itself) - element whose rect drives canvas
//                 sizing; pass the canvas's wrapper when the canvas itself is
//                 unstyled/zero-sized until CSS lays out its container
//   maxPixelCount (default: none) - caps resolution to this many pixels,
//                 scaling DPR down on large viewports (used by the full-page
//                 background; per-post covers are small enough not to need it)
//   colorMode     'fixed' (default) or 'theme' - 'theme' reads the page's
//                 --color-front/--color-back and updates live on theme change;
//                 'fixed' uses opts.fixedColors (or white-on-dark) always,
//                 for small masked covers where the page's tuned-subtle
//                 background colors would read as blank
//   fixedColors   { front, back } - only used when colorMode is 'fixed'
function initDotWarpCanvas(canvas, opts){
  opts = opts || {};
  const speedBase = opts.speed != null ? opts.speed : 0.85;
  const pxSize = opts.pxSize != null ? opts.pxSize : 3.0;
  const container = opts.container || canvas;
  const maxPixelCount = opts.maxPixelCount || null;
  let colorMode = opts.colorMode || "fixed";
  let fixedFront = (opts.fixedColors && opts.fixedColors.front) || "#ffffff";
  let fixedBack = (opts.fixedColors && opts.fixedColors.back) || "#0a0a0a";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let speed = prefersReducedMotion ? 0 : speedBase;

  const gl = canvas.getContext("webgl2", { powerPreference: "high-performance", alpha: false });
  if(!gl) return null;

  const prog = createDotWarpProgram(gl);
  if(!prog) return null;
  const { program, uTime, uResolution, uPixelRatio, uColorFront, uColorBack, uPxSize } = prog;
  // Permanent varied motion; callers can explicitly request legacy timing.
  const variedMotion = opts.variedMotion !== false;
  const tau = 2 * Math.PI;
  const phaseStart = variedMotion ? Math.random() * tau : 0;
  const offsets = Array.from({length:5}, () => variedMotion ? (Math.random() - 0.5) * 0.35 : 0);
  const rates = [1, 0.97, 1.035, 0.985, 1.018];
  const phases = new Float32Array(5);
  let activeSeconds = 0, phaseTick = null;
  gl.uniform1f(prog.uVariedMotion, variedMotion ? 1 : 0);

  function setColorsFixed(){
    const f = hexToVec4(fixedFront), b = hexToVec4(fixedBack);
    gl.useProgram(program);
    gl.uniform4f(uColorFront, f[0], f[1], f[2], f[3]);
    gl.uniform4f(uColorBack, b[0], b[1], b[2], b[3]);
  }
  function setColorsFromTheme(){
    if(colorMode !== "theme") return;
    const s = getComputedStyle(document.documentElement);
    const f = hexToVec4(s.getPropertyValue("--color-front").trim());
    const b = hexToVec4(s.getPropertyValue("--color-back").trim());
    gl.useProgram(program);
    gl.uniform4f(uColorFront, f[0], f[1], f[2], f[3]);
    gl.uniform4f(uColorBack, b[0], b[1], b[2], b[3]);
  }

  if(colorMode === "theme"){
    setColorsFromTheme();
    const themeObserver = new MutationObserver(setColorsFromTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", setColorsFromTheme);
  } else {
    // Fixed high-contrast white-on-dark by default, not the page's
    // --color-front/--color-back - those are tuned near-invisible (e.g.
    // #3B3B3B on #000 for mono) for a whisper-subtle full-page background,
    // which reads as blank at the small size a masked cover renders at.
    setColorsFixed();
  }

  let pixelRatio;
  function resize(){
    const rect = container.getBoundingClientRect();
    const width = rect.width, height = rect.height;
    if(width === 0 || height === 0) return;

    const baseDpr = Math.max(1, window.devicePixelRatio || 1);
    let dpr = baseDpr;
    if(maxPixelCount){
      const scaleFactor = Math.sqrt(maxPixelCount / (width * height * baseDpr * baseDpr));
      dpr = Math.max(1, baseDpr * Math.min(1, scaleFactor));
    }
    const cw = Math.round(width * dpr), ch = Math.round(height * dpr);
    if(canvas.width === cw && canvas.height === ch && pixelRatio === dpr) return;
    pixelRatio = dpr;

    if(canvas.width !== cw || canvas.height !== ch){
      if(canvas.width !== cw) canvas.width = cw;
      if(canvas.height !== ch) canvas.height = ch;
      gl.viewport(0, 0, cw, ch);
    }
    gl.useProgram(program);
    gl.uniform2f(uResolution, cw, ch);
    gl.uniform1f(uPixelRatio, dpr);
    gl.uniform1f(uPxSize, pxSize);
    // Updating the drawing buffer clears it. Draw the replacement before the next paint.
    drawFrame(performance.now());
  }

  let rafId = null, startTime = performance.now(), running = false;
  // The shape function is exactly periodic in u_time with period 8*PI, so wrapping here
  // is seamless. Without it, u_time grows unboundedly the longer the tab stays open;
  // mediump trig on mobile GPUs loses precision at large magnitudes, which shows up as
  // the animation getting choppier/slower over time (desktop GPUs usually run mediump
  // as full float and never show it).
  const TIME_WRAP = 8 * Math.PI * 50;

  // Cap draws to ~30fps instead of the display's native rate (60/120hz) - this motion is
  // slow/ambient enough that halving (or more) the draw-call rate isn't visible, but roughly
  // halves GPU cost. u_time still advances by real elapsed time, so motion speed is
  // unaffected, only the redraw frequency is. Applies to every canvas driven by this
  // function - background and per-post covers alike.
  const FRAME_INTERVAL = 1000 / 30;
  let lastFrameTime = 0;

  function drawFrame(now){
    lastFrameTime = now;
    const elapsed = (now - startTime) * 0.001 * speed;
    gl.useProgram(program);
    gl.uniform1f(uTime, (elapsed * 0.5) % TIME_WRAP);
    if(variedMotion){
      if(phaseTick !== null) activeSeconds += (now - phaseTick) * 0.001 * speed;
      phaseTick = now;
      // Wrap each phase independently on the CPU: long sessions stay precise and seamless.
      for(let i = 0; i < phases.length; i++) phases[i] = (phaseStart + offsets[i] + activeSeconds * 0.25 * rates[i]) % tau;
      gl.uniform1fv(prog.uLayerPhase, phases);
      gl.uniform1f(prog.uShapePhase, (phaseStart + activeSeconds * 0.25) % tau);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  function render(now){
    if(now - lastFrameTime >= FRAME_INTERVAL) drawFrame(now);
    if(running) rafId = requestAnimationFrame(render);
  }
  function start(){
    if(running || speed === 0 || document.hidden || (opts.visibilityControlled && document.documentElement.getAttribute("data-webgl") === "hidden")) return;
    running = true;
    startTime = performance.now();
    phaseTick = startTime;
    lastFrameTime = 0;
    rafId = requestAnimationFrame(render);
  }
  function stop(){
    if(variedMotion && running && phaseTick !== null){
      activeSeconds += (performance.now() - phaseTick) * 0.001 * speed;
      phaseTick = null;
    }
    running = false;
    if(rafId){ cancelAnimationFrame(rafId); rafId = null; }
  }

  resize();
  // The layout box drives the buffer size. Visual viewport events also fire during
  // pinch zoom and browser toolbar motion, even when this box stays the same size.
  if(window.ResizeObserver) new ResizeObserver(resize).observe(container);
  window.addEventListener("resize", resize);
  if(speed > 0) start();
  document.addEventListener("visibilitychange", () => {
    if(speed === 0) return;
    if(document.hidden) stop(); else start();
  });

  if(opts.visibilityControlled){
    window.addEventListener("backgroundchange", event => {
      if(event.detail.visible){
        if(speed === 0) drawFrame(performance.now());
        else start();
      } else stop();
    });
  }
  // Reduced-motion users get a still image that also follows live theme changes.
  window.addEventListener("themechange", () => {
    if(speed !== 0 || (opts.visibilityControlled && document.documentElement.getAttribute("data-webgl") === "hidden")) return;
    setColorsFromTheme();
    drawFrame(performance.now());
  });
  return { start, stop };
}

// Site-wide background canvas
(function(){
  const canvas = document.getElementById("bgCanvas");
  const container = document.getElementById("bgWebgl");
  if(!canvas || !container) return;
  initDotWarpCanvas(canvas, {
    speed: 0.35,
    pxSize: 2.0,
    container: container,
    maxPixelCount: 1920 * 1080,
    visibilityControlled: true,
    colorMode: "theme",
    variedMotion: true,
  });
})();

// Random ascii filling background (nothing readable) - used by .hero and, via the
// [data-ascii-fill] attribute, the 404 page (layouts/404.html).
document.querySelectorAll('.hero, [data-ascii-fill]').forEach(function(hero){
  const pre=hero.querySelector("pre");
  if(!pre) return;
  const chars = ".,:;+x*%#@&$0123456789ABCDEF-_=<>[]{}|/\\";
  function fill(){
    const rect=hero.getBoundingClientRect();
    const cs=getComputedStyle(pre);
    const ls=parseFloat(cs.letterSpacing)||1;
    const fs=parseFloat(cs.fontSize);
    const lh=parseFloat(cs.lineHeight)||10; // read off the real CSS instead of assuming 10px, so a font-size/line-height tweak there doesn't silently under/over-fill the grid
    const chW=fs*0.6 + ls; // Geist Mono ~0.6em
    const cols=Math.ceil(rect.width / chW) + 1; // round up + 1 extra col so it always fully covers the box width (avoids side gaps from inherited text-align:center)
    const rows=Math.ceil(rect.height / lh) + 1; // round up + 1 extra row so it always fully covers the box (overflow:hidden clips the excess) instead of leaving a gap at the bottom
    let out="";
    for(let y=0;y<rows;y++){
      let line="";
      for(let x=0;x<cols;x++){
        line+= chars[Math.floor(Math.random()*chars.length)];
      }
      out+=line+"\n";
    }
    pre.textContent=out;
  }
  fill();
  // Refill on every observed size change, however small - ResizeObserver already only
  // fires on genuine box-size changes, so there's no need for (and no safe size for) an
  // arbitrary pixel threshold here. A previous >20px gate let a scrollbar showing up or
  // disappearing (~15-17px) slip through unnoticed, leaving a stale, too-narrow `cols`
  // count and a gap on the right once the box was actually wider than what was filled.
  const ro=new ResizeObserver(fill);
  ro.observe(hero);
  // Geist Mono loads with font-display:swap, so the box may initially paint with a
  // fallback font whose character width differs from the ~0.6em assumed above; refill
  // once the real font is active so `cols` is based on its actual metrics.
  if(document.fonts && document.fonts.ready){ document.fonts.ready.then(fill); }
  window.addEventListener("resize", fill);
});
