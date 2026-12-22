---
---
(() => {
  const panel = document.querySelector('.threat-globe');
  const canvas = panel.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    panel.hidden = true;
    return;
  }

  const rad = Math.PI / 180;
  const tau = 2 * Math.PI;
  const theme = getComputedStyle(panel);
  const attack = theme.getPropertyValue('--trending-tag-color').trim() || '#c7a66b';
  const defense = '#8dbaff';
  const hit = '#ff847b';
  const tilt = 16 * rad;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  let width, height, radius, markerScale, land;
  const initialHeading = 81;
  const degreesPerSecond = 3.2;
  const routeSeconds = 6;
  let heading = initialHeading;
  let time = 1.6;
  const routes = Array.from({ length: 5 }, () => ({ pair: [] }));

  const mapPoints = Object.values({{ site.data.globe_locations | jsonify }})
    .map(([lat, lon]) => point(lat, lon));
  // Natural Earth 1:10m cities with POP_MAX >= 500,000 and dense surrounding land.
  const cities = Object.entries({{ site.data.globe_cities | jsonify }}).flatMap(
    ([country, coords]) => coords.map(([lat, lon]) => ({ country, ...point(lat, lon) }))
  );

  function point(lat, lon) {
    const ring = Math.cos(lat * rad);
    return { x: ring * Math.sin(lon * rad), y: Math.sin(lat * rad), z: ring * Math.cos(lon * rad) };
  }

  const vietnam = [
    [22, 104], [22, 105], [22, 106], [21, 104], [21, 105], [21, 106],
    [20, 105.5], [19, 105.5], [18, 106], [17, 106.7], [16, 107.7],
    [15, 108.4], [14, 108.6], [13, 108.7], [12, 108.5], [11, 107.5],
    [11, 106.5], [10, 106], [10, 105.3], [9, 105.2],
  ].map(([lat, lon]) => point(lat, lon));
  const islands = [point(16.53, 111.6), point(9.8, 114.3)];

  function drawVietnam(points, size) {
    for (const p of points) {
      const { x, y, z } = project(p);
      if (z <= 0) continue;
      ctx.globalAlpha = Math.min(1, z * 6);
      circle(x, y, size, '#abc1e4');
    }
    ctx.globalAlpha = 1;
  }

  // Natural Earth 1:110m, [latitude, ...coastline pairs in tenths of a degree].
  function makeLand(rows) {
    const dots = [...mapPoints, point(21.4347, -157.9296), point(20.8448, -156.388), point(-16.5805, 179.3575)];
    for (const [lat, ...edges] of rows) {
      const step = 1.05 / Math.cos(lat * rad);
      for (let i = 0; i < edges.length; i += 2) {
        const start = Math.ceil(edges[i] / (10 * step)) * step;
        for (let lon = start; lon < edges[i + 1] / 10; lon += step) {
          dots.push(point(lat, lon));
        }
      }
    }
    return dots;
  }

  const grid = [];
  for (let lon = 0; lon < 360; lon += 20) {
    grid.push(Array.from({ length: 91 }, (_, i) => point(i * 2 - 90, lon)));
  }
  for (let lat = -80; lat <= 80; lat += 20) {
    grid.push(Array.from({ length: 181 }, (_, i) => point(lat, i * 2)));
  }

  let sinHeading, cosHeading;
  function project(p) {
    const depth = p.x * sinHeading + p.z * cosHeading;
    return {
      x: radius * (p.x * cosHeading - p.z * sinHeading),
      y: radius * (depth * sinTilt - p.y * cosTilt),
      z: depth * cosTilt + p.y * sinTilt,
    };
  }

  function circle(x, y, r, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }

  const stars = [];
  const moon = [
    ' .:·.    ',
    '   ·++·  ',
    '    ·*+: ',
    '     +*+·',
    '     :**:',
    '     +*+·',
    '    ·*+: ',
    '   ·++·  ',
    ' .:·.    ',
  ];

  function makeSky() {
    let seed = 777;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    stars.length = 0;
    const gap = width < 580 ? 20 : 32;
    for (let i = 0; i < width * height / (gap * gap); i++) {
      const x = Math.round((random() - 0.5) * (width - 26));
      const y = Math.round((random() - 0.5) * (height - 26));
      if (Math.hypot(x, y) < radius + 14) continue;
      if (x > width / 2 - 64 && y < 64 - height / 2) continue;
      if (width > radius * 5.2 && Math.hypot(x + width * 0.34, y + height * 0.21) < 46) continue;
      if (stars.some(s => Math.hypot(x - s.x, y - s.y) < gap)) continue;
      const kind = random();
      const glyph = kind < 0.78 ? '·' : kind < 0.93 ? '+' : '*';
      stars.push({ x, y, glyph, phase: random() * tau });
    }
  }

  function drawSky() {
    ctx.clearRect(-width / 2, -height / 2, width, height);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '12px "JetBrains Mono", monospace';
    for (const { x, y, glyph, phase } of stars) {
      ctx.fillStyle = glyph === '*' ? attack : '#a3b5ce';
      ctx.globalAlpha = 0.46 + 0.19 * Math.sin(time * 0.95 + phase);
      ctx.fillText(glyph, x, y);
    }
    if (width > radius * 5.2) {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#9cafca';
      ctx.font = '10px "JetBrains Mono", monospace';
      moon.forEach((row, i) => {
        ctx.fillText(row, -width * 0.34, -height * 0.21 + (i - 4) * 6);
      });
    }
    ctx.restore();
  }

  function drawEarth() {
    circle(0, 0, radius, '#10141a', '#637b9f', 0.9);
    ctx.beginPath();
    for (const line of grid) {
      let drawing = false;
      for (const p of line) {
        const { x, y, z } = project(p);
        if (z > 0) {
          if (drawing) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        drawing = z > 0;
      }
    }
    ctx.strokeStyle = '#a3bde425';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    const bands = [new Path2D(), new Path2D(), new Path2D()];
    for (const p of land) {
      const { x, y, z } = project(p);
      if (z <= 0.025) continue;
      const size = radius * (0.006 + 0.004 * z);
      bands[z < 0.35 ? 0 : z < 0.72 ? 1 : 2].rect(x - size / 2, y - size / 2, size, size);
    }
    bands.forEach((band, i) => {
      ctx.fillStyle = ['#576f90', '#8299b8', '#a0b4ce'][i];
      ctx.fill(band);
    });
    drawVietnam(vietnam, Math.max(0.7, radius * 0.0065));
  }

  function drawOrbit(front) {
    ctx.save();
    ctx.rotate(-0.21);
    const wide = Math.min(radius * 1.96, width * 0.48);
    ctx.beginPath();
    ctx.ellipse(0, 0, wide, radius * 0.36, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
    ctx.strokeStyle = front ? '#b9d7ff70' : '#b9d7ff47';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    const angle = (time * 0.24 + 0.4) % tau;
    if (front === (angle < Math.PI)) {
      const x = wide * Math.cos(angle);
      const y = radius * 0.36 * Math.sin(angle);
      circle(x, y, 4, '#8fb9ff44', '#7b96c41c', 5);
      circle(x, y, 1.9, '#e5f0ff');
    }
    ctx.restore();
  }

  function impactDots(target, blocked) {
    const dots = [{ p: target, start: 0 }];
    if (blocked) return dots;

    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const nearby = land.filter(p => p !== target && distance(p, target) < 0.11);
    const branches = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < branches; i++) {
      let tip = target;
      let start = 0.04;
      const steps = 3 + Math.floor(Math.random() * 4);
      for (let j = 0; j < steps; j++) {
        const reach = distance(tip, target);
        const choices = nearby.filter(p =>
          distance(p, tip) < 0.028 && distance(p, target) > reach + 0.005
        );
        if (!choices.length) break;
        tip = choices[Math.floor(Math.random() * choices.length)];
        nearby.splice(nearby.indexOf(tip), 1);
        start += 0.035 + Math.random() * 0.04;
        dots.push({ p: tip, start });
      }
    }
    return dots;
  }

  function drawImpactDots(dots, blocked, age) {
    const opacity = ctx.globalAlpha;
    const color = blocked ? defense : hit;
    ctx.save();
    ctx.fillStyle = color;
    for (const { p, start } of dots) {
      if (age < start) continue;
      const { x, y, z } = project(p);
      if (z <= 0.025) continue;
      const strength = Math.min(1, (1 - age) / (0.55 - start * 0.6));
      ctx.globalAlpha = opacity * strength;
      const size = Math.max(1.25, radius * (0.006 + 0.004 * z) * 1.32);
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    if (age > 0.05 && age < 0.86) {
      const { x, y } = project(dots[0].p);
      const symbol = blocked ? '+' : '×';
      ctx.globalAlpha = opacity * Math.min(1, (age - 0.05) * 10, (0.86 - age) * 4);
      ctx.font = '700 ' + (width < 580 ? 12 : 14) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#10141ad9';
      ctx.strokeText(symbol, x, y);
      ctx.fillText(symbol, x, y);
    }
    ctx.restore();
  }

  function drawRoute(from, to, progress, blocked, primary, dots) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const bend = Math.min(radius * 0.75, Math.hypot(dx, dy) * 0.68,
                          radius * 2 + from.y + to.y);
    const arrival = primary ? 0.6 : 0.5;
    const impact = (progress - arrival) / (1 - arrival);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(from.x + dx / 2, from.y + dy / 2 - bend, to.x, to.y);
    ctx.strokeStyle = impact < 0 ? attack : (blocked ? '#728198' : hit);
    ctx.globalAlpha *= (primary ? 1 : 0.85) * (impact < 0 ? 0.88 : 0.65 * (1 - impact));
    ctx.lineWidth = primary ? 1.1 : 0.85;
    ctx.stroke();
    ctx.restore();
    if (impact >= 0) drawImpactDots(dots, blocked, impact);

    const bounce = Math.max(0, impact / 0.34);
    if (impact >= 0 && (!blocked || bounce >= 1)) return;
    const retreat = Math.min(0.4, 30 * markerScale / Math.hypot(dx, dy + 2 * bend));
    const t = impact < 0 ? progress / arrival : 1 - retreat * (1 - (1 - bounce) ** 2);
    const x = from.x + dx * t;
    const y = from.y + dy * t - 2 * t * (1 - t) * bend;
    ctx.save();
    ctx.globalAlpha *= 1 - bounce ** 2;
    circle(x, y, width < 580 ? 1.5 : 1.8, '#ffda91', '#080e1980', 0.6);
    ctx.restore();
  }

  function choosePair(progress, primary, current) {
    // Check visibility at both ends of the animation.
    const end = (heading + degreesPerSecond * routeSeconds * (1 - progress)) * rad;
    const sinEnd = Math.sin(end);
    const cosEnd = Math.cos(end);
    const occupied = routes.flatMap(route => route === current ? [] : route.pair)
      .map(project).filter(p => p.z > 0);
    const offshore = islands.map(project).filter(p => p.z > 0);
    const gap = Math.max(20, radius * 0.18);
    const choices = [];
    for (const location of cities) {
      const p = project(location);
      const endDepth = (location.x * sinEnd + location.z * cosEnd) * cosTilt + location.y * sinTilt;
      if (p.z < 0.32 || endDepth < 0.32) continue;
      if (occupied.some(q => Math.hypot(p.x - q.x, p.y - q.y) < gap)) continue;
      if (offshore.some(q => Math.hypot(p.x - q.x, p.y - q.y) < (primary ? 9 : 6))) continue;
      choices.push({ ...p, location });
    }

    const span = radius * (primary ? 0.65 : 0.36);
    while (choices.length > 1) {
      const [from] = choices.splice(Math.floor(Math.random() * choices.length), 1);
      const targets = choices.filter(p => p.location.country !== from.location.country &&
        Math.hypot(p.x - from.x, p.y - from.y) >= span);
      if (targets.length) {
        const to = targets[Math.floor(Math.random() * targets.length)];
        return [from.location, to.location];
      }
    }
    return [];
  }

  function drawRoutes() {
    routes.forEach((route, index) => {
      const clock = time / routeSeconds + index / routes.length;
      const cycle = Math.floor(clock);
      const progress = clock - cycle;
      const primary = index === 0;
      const blocked = (cycle + index) % 2 === 0;
      if (!drag && (route.cycle !== cycle || route.pair.some(p => project(p).z < 0.28))) {
        route.pair = choosePair(progress, primary, route);
        route.dots = route.pair.length ? impactDots(route.pair[1], blocked) : [];
        route.cycle = cycle;
      }
      if (!route.pair.length) return;

      const [from, to] = route.pair.map(project);
      const depth = Math.min(from.z, to.z);
      if (depth <= 0.2) return;
      const fade = Math.min(1, (depth - 0.2) * 6, progress * 15, (1 - progress) * 10);
      ctx.globalAlpha = fade;
      drawRoute(from, to, progress, blocked, primary, route.dots);
    });
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!width || !height) return;
    sinHeading = Math.sin(heading * rad);
    cosHeading = Math.cos(heading * rad);
    drawSky();
    drawOrbit(false);
    drawEarth();
    drawOrbit(true);

    drawRoutes();
    drawVietnam(islands, Math.max(1.45, radius * 0.012));
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    if (width === canvas.clientWidth && height === canvas.clientHeight &&
        canvas.width === Math.round(width * scale)) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    radius = Math.min(height * (width < 620 ? 0.36 : 0.425), width * 0.315);
    markerScale = Math.max(0.8, Math.min(1, radius / 130));
    makeSky();
    draw();
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let drag = null;
  let request, lastFrame;

  function tick(now) {
    request = requestAnimationFrame(tick);
    const delta = now - lastFrame;
    if (delta < 1000 / 30) return;
    lastFrame = now;
    const elapsed = Math.min(delta, 100) / 1000;
    heading = (heading + elapsed * degreesPerSecond) % 360;
    time += elapsed;
    draw();
  }

  function updatePlayback() {
    cancelAnimationFrame(request);
    if (!motion.matches && visible && !document.hidden && !drag) {
      lastFrame = performance.now();
      request = requestAnimationFrame(tick);
    }
  }

  function start(rows) {
    land = makeLand(rows);
    const locate = panel.querySelector('.globe-locate');
    locate.disabled = false;
    locate.addEventListener('click', () => {
      heading = initialHeading;
      routes.forEach(route => {
        route.pair = [];
        route.cycle = undefined;
      });
      time = 1.6;
      draw();
    });
    resize();
    document.fonts.ready.then(draw);
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(canvas);
    document.addEventListener('visibilitychange', updatePlayback);
    motion.addEventListener('change', updatePlayback);
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, heading };
      updatePlayback();
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
      heading = drag.heading - (event.clientX - drag.x) * 65 / radius;
      draw();
    });
    canvas.addEventListener('lostpointercapture', () => {
      drag = null;
      draw();
      updatePlayback();
    });
  }

  start({{ site.data.globe_land | jsonify }});
})();
