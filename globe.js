// Geographic data: Natural Earth, public domain (110m land).
(() => {
  const canvas = document.querySelector('.globe__canvas');
  const section = document.getElementById('services');
  if (!canvas || !section) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const radians = Math.PI / 180;
  let points = [], visible = false, frame = 0, last = 0, angle = -0.3, scrollAngle = 0;
  let pointerX = 0, pointerY = 0, hoverX = 0, hoverY = 0, hover = 0, targetHover = 0;
  let size = 414;
  let loading = false;

  const insideRing = (lon, lat, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  const resize = () => {
    size = canvas.clientWidth || 414;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (visible) draw();
  };

  const draw = () => {
    ctx.clearRect(0, 0, size, size);
    const light = document.documentElement.dataset.theme === 'light';
    const radius = size * 0.365, center = size / 2;
    const tilt = 0.18 + hoverY * 0.12, ct = Math.cos(tilt), st = Math.sin(tilt);
    const ca = Math.cos(angle + scrollAngle + hoverX * 0.20), sa = Math.sin(angle + scrollAngle + hoverX * 0.20);
    for (const p of points) {
      const x = p.x * ca + p.z * sa;
      const z0 = p.z * ca - p.x * sa;
      const y = p.y * ct - z0 * st;
      const z = p.y * st + z0 * ct;
      if (z <= 0.025) continue;
      const edge = Math.min(1, z * 5);
      const distance = Math.hypot(x - hoverX, y - hoverY);
      const highlight = hover * Math.max(0, 1 - distance * 1.4);
      const shade = Math.max(0.32, Math.min(1, 0.69 - x * 0.25 + y * 0.16 + highlight * 0.30));
      const alpha = edge * shade * (light ? 0.76 : 0.92);
      ctx.fillStyle = p.accent
        ? 'rgba(31,151,163,' + (alpha * 0.9) + ')'
        : light ? 'rgba(49,54,54,' + alpha + ')' : 'rgba(190,199,197,' + alpha + ')';
      ctx.beginPath();
      ctx.arc(center + radius * x, center - radius * y, size * 0.00265 * (0.72 + 0.28 * z), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const tick = time => {
    frame = 0;
    if (!visible) return;
    if (last && !motion.matches) angle += Math.min(time - last, 50) * 0.000045;
    last = time;
    hoverX += ((targetHover ? pointerX : 0) - hoverX) * 0.09;
    hoverY += ((targetHover ? pointerY : 0) - hoverY) * 0.09;
    hover += (targetHover - hover) * 0.09;
    draw();
    if (!motion.matches) frame = requestAnimationFrame(tick);
  };
  const start = () => {
    if (visible && !frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };
  const onScroll = () => {
    targetHover = 0;
    if (!visible || motion.matches) return;
    const rect = section.getBoundingClientRect();
    scrollAngle = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height))) * 0.35;
  };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) { loadLand(); start(); }
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
  }).observe(canvas);
  motion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    start();
  });
  new MutationObserver(() => { if (visible) draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', event => {
    if (!visible || motion.matches || event.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    const radius = rect.width * 0.365;
    const x = (event.clientX - rect.left - rect.width / 2) / radius;
    const y = -(event.clientY - rect.top - rect.height / 2) / radius;
    targetHover = Math.hypot(x, y) <= 1 ? 1 : 0;
    if (targetHover) {
      pointerX = x;
      pointerY = y;
    }
  }, { passive: true });
  const clearHover = () => { targetHover = 0; };
  document.documentElement.addEventListener('pointerleave', clearHover);
  window.addEventListener('blur', clearHover);

  function loadLand() {
    if (loading) return;
    loading = true;
    fetch('/land-110m.geojson').then(response => {
    if (!response.ok) throw new Error('Land data unavailable');
    return response.json();
  }).then(data => {
    const polygons = [];
    for (const feature of data.features) {
      const geometry = feature.geometry;
      const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
      for (const rings of parts) {
        const outer = rings[0];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of outer) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
        polygons.push({ rings, minX, maxX, minY, maxY });
      }
    }
    for (let lat = -88, row = 0; lat <= 88; lat += 2, row++) {
      const cos = Math.cos(lat * radians);
      const step = Math.min(360, 2 / Math.max(cos, 0.02));
      for (let lon = -180 + (row % 2) * step / 2; lon < 180; lon += step) {
        const land = polygons.some(p => lon >= p.minX && lon <= p.maxX && lat >= p.minY && lat <= p.maxY &&
          insideRing(lon, lat, p.rings[0]) && !p.rings.slice(1).some(r => insideRing(lon, lat, r)));
        if (!land) continue;
        const hash = Math.abs(Math.sin(lon * 127.1 + lat * 311.7) * 43758.5453) % 1;
        points.push({
          x: cos * Math.sin(lon * radians),
          y: Math.sin(lat * radians),
          z: cos * Math.cos(lon * radians),
          accent: hash < 0.012
        });
      }
    }
    resize();
    start();
    }).catch(() => { loading = false; /* Retry when the globe becomes visible again. */ });
  }
})();
