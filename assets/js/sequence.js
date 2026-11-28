// Scroll-scrubbed image sequences rendered in Blender (transparent WebP frames).
// Each .stage-group in the story carries data-t0 / data-t1: the slice of the animation
// it narrates. Reading through a group scrubs t from t0 to t1.
const clamp01 = v => Math.max(0, Math.min(1, v));
const narrow = () => window.matchMedia('(max-width: 960px)').matches;

function sequence({ story, viewer, canvas, bar, frames: N, src, onStage }) {
  const ctx = canvas.getContext('2d');
  const groups = [...story.querySelectorAll('.stage-group')].map(el => ({ el, t0: +el.dataset.t0, t1: +el.dataset.t1 }));
  const frames = new Array(N).fill(null);
  let dirty = true, loading = false;

  const load = i => new Promise(res => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { frames[i] = img; dirty = true; res(); };
    img.onerror = () => res();
    img.src = src(i);
  });
  async function loadAll() {
    if (loading) return;
    loading = true;
    await load(0);
    for (const step of [16, 4, 1]) {            // coarse pass first so scrubbing works early
      const batch = [];
      for (let i = 0; i < N; i += step) if (!frames[i]) batch.push(load(i));
      await Promise.all(batch);
    }
    await load(N - 1);
  }
  new IntersectionObserver(([e]) => { if (e.isIntersecting) loadAll(); }, { rootMargin: '1600px' }).observe(story);
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '200px' }).observe(story);

  function target() {
    const anchor = window.innerHeight * (narrow() ? 0.78 : 0.55);
    let t = 0, stage = 0;
    groups.forEach((g, i) => {
      const r = g.el.getBoundingClientRect();
      if (r.top > anchor) return;
      // finish each group's slice a bit before its bottom reaches the anchor, so the last
      // stage (plume, fully exploded) holds on screen while the viewer is still pinned
      const span = Math.max(160, r.height - window.innerHeight * 0.3);
      t = g.t0 + clamp01((anchor - r.top) / span) * (g.t1 - g.t0);
      stage = i;
    });
    return { t, stage };
  }

  let W = 0, H = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = viewer.clientWidth; H = viewer.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = true;
  }
  new ResizeObserver(resize).observe(viewer);

  const nearest = i => {
    for (let d = 0; d < N; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
    return null;
  };

  let t = target().t, lastIdx = -1, lastStage = -1, last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (!visible) return;
    const tg = target();
    t += (tg.t - t) * Math.min(1, dt * 9);
    if (tg.stage !== lastStage) { lastStage = tg.stage; onStage && onStage(tg.stage); }
    const idx = Math.round(clamp01(t) * (N - 1));
    if (bar) bar.style.width = (clamp01(t) * 100).toFixed(1) + '%';
    if (idx === lastIdx && !dirty) return;
    const img = nearest(idx);
    if (!img) return;
    lastIdx = idx; dirty = false;
    const padT = 40, padB = 30;
    const s = Math.min(W / img.naturalWidth, (H - padT - padB) / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, (W - w) / 2, padT + (H - padT - padB - h) / 2, w, h);
  }
  requestAnimationFrame(tick);
}

const pad3 = i => String(i).padStart(3, '0');

// Antweight exploded assembly
const bot = document.getElementById('bot-story');
if (bot) sequence({
  story: bot,
  viewer: document.getElementById('bot-viewer'),
  canvas: document.getElementById('bot-canvas'),
  bar: document.getElementById('bot-progress'),
  frames: 120,
  src: i => `assets/antweight/explode/f_${pad3(i)}.webp`,
});

// Clementine nozzle: contours -> cutaway -> wall temperature -> plume
const clem = document.getElementById('clem-story');
if (clem) {
  const viewer = document.getElementById('clem-viewer');
  const legends = [...viewer.querySelectorAll('.legend')];
  const pips = [...viewer.querySelectorAll('.stage-pips span')];
  const captions = [...clem.querySelectorAll('.viewer-wrap figcaption span[data-stage]')];
  sequence({
    story: clem,
    viewer,
    canvas: document.getElementById('clem-canvas'),
    bar: document.getElementById('clem-progress'),
    frames: 160,
    src: i => `assets/clementine/frames/f_${pad3(i)}.webp`,
    onStage: s => {
      for (const list of [legends, pips, captions]) list.forEach(el => el.classList.toggle('on', +el.dataset.stage === s));
    },
  });
}

// Pause looping videos while they're off screen
document.querySelectorAll('video[autoplay]').forEach(v => {
  new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }).observe(v);
});
