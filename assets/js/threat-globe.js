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
  const routeColor = theme.getPropertyValue('--trending-tag-color').trim() || '#c7a66b';
  const markerColor = theme.getPropertyValue('--trending-tag-hover-color').trim() || '#e5c58d';
  const defense = '#8dbaff';
  const hit = '#ff847b';
  const tilt = 16 * rad;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  let width, height, radius, markerScale, land, scale;
  const degreesPerSecond = 3.2;
  const routeSeconds = 6;
  let heading = 81;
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
  const islands = [
    [16.53, 111.6], [16.85, 112.35], [15.9, 112.1],
    [9.8, 114.3], [10.4, 114.85], [9.3, 113.65], [8.65, 114.1],
  ].map(([lat, lon]) => point(lat, lon));

  function landOpacity(depth) {
    return 0.32 + 0.61 * depth;
  }

  function drawVietnam(points) {
    const size = Math.max(1.15, radius * 0.009);
    ctx.fillStyle = '#7395c6';
    for (const p of points) {
      const { x, y, z } = project(p);
      if (z <= 0.025) continue;
      ctx.globalAlpha = landOpacity(z);
      pixel(x, y, size);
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

  function pixel(x, y, size = 1) {
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }

  function disc(r) {
    const path = new Path2D();
    for (let y = -r; y <= r; y++) {
      const x = Math.round(Math.sqrt(r * r - y * y));
      path.rect(-x, y, 2 * x + 1, 1);
    }
    return path;
  }

  let nearOrbit, farOrbit;
  const earth = document.createElement('canvas');
  const surface = earth.getContext('2d');
  let sea, frame, lastHeading, earthRadius, dotSize;

  function makeEarth() {
    earthRadius = Math.round(radius * scale);
    dotSize = Math.max(1, Math.round(scale));
    earth.width = earth.height = earthRadius * 2 + 1;
    surface.translate(earthRadius, earthRadius);
    surface.fillStyle = '#526985';
    surface.fill(disc(earthRadius));
    surface.fillStyle = '#10141a';
    surface.fill(disc(earthRadius - dotSize));
    sea = surface.getImageData(0, 0, earth.width, earth.height);
    frame = surface.createImageData(earth.width, earth.height);
    lastHeading = undefined;
  }

  const stars = [];
  const sky = document.createElement('canvas');
  const skyMargin = 24;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const moon = document.createElement('canvas');
  const orbitTilt = -0.21;
  const orbitSeconds = 105;
  const eccentricity = 0.0549;
  const axisRatio = Math.sqrt(1 - eccentricity ** 2);
  let meanAnomaly = Math.PI;
  let sunAngle = 2.84;
  let moonAngle = Math.PI;
  let moonRadius, orbitWidth, orbitHeight;
  let paintedPhase;

  function advanceMoon(elapsed) {
    const step = elapsed * tau / orbitSeconds;
    meanAnomaly = (meanAnomaly + step) % tau;
    sunAngle = (sunAngle + step * 27.32 / 365.25) % tau;
    // Solve Kepler's equation with Earth at the focus of the ellipse.
    moonAngle = meanAnomaly;
    for (let i = 0; i < 3; i++) {
      moonAngle -= (moonAngle - eccentricity * Math.sin(moonAngle) - meanAnomaly)
        / (1 - eccentricity * Math.cos(moonAngle));
    }
  }

  function makeMoon() {
    const compact = width < radius * 5.2;
    moonRadius = radius * (compact ? 0.19 : 0.26);
    orbitWidth = Math.min(radius * 1.96, (width / 2 - moonRadius * 1.5) / (1 + eccentricity));
    orbitHeight = radius * 0.36;

    moonRadius = Math.round(moonRadius);
    moon.width = moon.height = 2 * moonRadius + 1;
    paintedPhase = undefined;
  }

  function paintMoon() {
    // Refresh the ASCII shading in half-degree steps while the orbit stays smooth.
    const phase = Math.round(meanAnomaly * 720 / tau);
    if (phase === paintedPhase) return;
    paintedPhase = phase;
    const angle = phase * tau / 720;
    const cosI = orbitHeight / (orbitWidth * axisRatio);
    const sinI = Math.sqrt(1 - cosI ** 2);
    const lightX = Math.cos(sunAngle);
    const lightY = cosI * Math.sin(sunAngle);
    const lightZ = sinI * Math.sin(sunAngle);
    const size = moon.width;
    const m = moon.getContext('2d');
    m.clearRect(0, 0, size, size);
    m.save();
    const r = moonRadius;
    m.translate(r, r);
    m.fillStyle = '#526985';
    m.fill(disc(r));
    const surface = disc(r - 1);
    m.fillStyle = '#101723';
    m.fill(surface);
    m.clip(surface);

    // Synchronous rotation: one spin per orbit, at the mean angular speed.
    const craters = [[0.54, 0.13, 0.17], [0.2, 0.67, 0.12], [0.68, -0.38, 0.08],
      [-0.42, 0.12, 0.21], [-0.18, -0.51, 0.11]].flatMap(([x, y, size]) =>
      [-1, 1].map(side => {
        const z = side * Math.sqrt(1 - x*x - y*y);
        const a = x * Math.cos(angle) - z * Math.sin(angle);
        const b = x * Math.sin(angle) + z * Math.cos(angle);
        return [a, b * cosI - y * sinI, b * sinI + y * cosI, size];
      })
    );
    const step = r < 26 ? 2.6 : 3.4;
    m.textAlign = 'center';
    m.textBaseline = 'middle';
    m.font = 'bold ' + step * 1.6 + 'px "JetBrains Mono", monospace';
    for (let y = -r; y <= r; y += step) {
      for (let x = -r; x <= r; x += step) {
        const u = x / r, v = y / r;
        const depth = Math.sqrt(1 - u * u - v * v);
        if (!Number.isFinite(depth)) continue;
        let shade = lightX * u + lightY * v + lightZ * depth;
        for (const [cx, cy, cz, size] of craters) {
          const d = (u - cx) ** 2 + (v - cy) ** 2 + (depth - cz) ** 2;
          if (d < size ** 2) shade *= 0.38;
          else if (d < (1.35 * size) ** 2) shade *= 1.25;
        }
        m.fillStyle = shade < -0.35 ? '#354967' : shade < 0 ? '#547096'
          : shade < 0.25 ? '#89abd5' : shade < 0.55 ? '#bddaff' : '#f0f8ff';
        m.fillText(shade < 0 ? '·' : shade < 0.25 ? '+' : shade < 0.55 ? '*' : '#', x, y);
      }
    }
    m.restore();
  }

  function drawMoon(depth) {
    paintMoon();
    const x = orbitWidth * (Math.cos(moonAngle) - eccentricity);
    const y = orbitHeight * depth;
    const cos = Math.cos(orbitTilt), sin = Math.sin(orbitTilt);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(moon, Math.round(x * cos - y * sin) - moonRadius,
      Math.round(x * sin + y * cos) - moonRadius);
    ctx.restore();
  }

  function makeGalaxy(random) {
    sky.width = width + 2 * skyMargin;
    sky.height = height + 2 * skyMargin;
    const g = sky.getContext('2d');
    g.fillStyle = '#0c0e13';
    g.fillRect(0, 0, sky.width, sky.height);
    g.translate(skyMargin, skyMargin);
    const dust = ['#263552', '#34456a', '#443e69', '#58698c', '#859eca'];
    for (let x = -skyMargin; x < width + skyMargin; x += 3) {
      const u = x / width;
      const axis = height * (0.84 - 0.68 * u + 0.03 * Math.sin(u * 17));
      for (let y = -skyMargin; y < height + skyMargin; y += 3) {
        const v = (y - axis) / height + 0.025 * Math.sin(x / 29 + y / 16);
        const lane = Math.exp(-65 * (Math.abs(v) - 0.09) ** 2);
        if (random() > 0.013 + lane * 0.1425) continue;
        const level = Math.floor(random() ** 3 * dust.length);
        const size = level < 2 && random() < 0.4 ? 2 : 1;
        g.fillStyle = dust[level];
        g.fillRect(x, y, size, size);
      }
    }
  }

  function makeSky() {
    let seed = 777;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    stars.length = 0;
    makeMoon();
    makeEarth();
    nearOrbit = makeOrbit(1, 3);
    farOrbit = makeOrbit(-1, 5);
    makeGalaxy(random);
    const gap = width < 580 ? 20 : 32;
    for (let i = 0; i < width * height / (gap * gap); i++) {
      const x = Math.round((random() - 0.5) * (width - 26));
      const y = Math.round((random() - 0.5) * (height - 26));
      if (Math.hypot(x, y) < radius + 14) continue;
      if (stars.some(s => Math.hypot(x - s.x, y - s.y) < gap)) continue;
      const kind = random();
      const glyph = kind < 0.84 ? '·' : kind < 0.97 ? '+' : '*';
      stars.push({ x, y, glyph, phase: random() * tau, gold: stars.length % 10 === 7 });
    }
    const flares = [[-0.4, -0.27, 3], [0.39, 0.3, 1], [-0.33, 0.4, 5], [0.32, -0.41, 4]];
    if (width > 860) flares.push([-0.23, -0.19, 0], [0.46, -0.09, 2]);
    for (const [u, v, phase] of flares) {
      const x = width * u, y = height * v;
      const distance = Math.abs(y * Math.cos(orbitTilt) - x * Math.sin(orbitTilt));
      if (distance < orbitHeight + moonRadius + 14) continue;
      for (const star of stars) {
        if (Math.hypot(x - star.x, y - star.y) < 24) star.glyph = '·';
      }
      stars.push({ x, y, phase, flare: true, gold: phase === 1 || phase === 3 });
    }
  }

  function drawMeteors() {
    const cycle = Math.floor(time / 8);
    const age = time % 8 - 2;
    if (age < 0 || age > 2.1) return;

    const compact = width < 620;
    const side = cycle % 2 ? -1 : 1;
    const span = Math.min(width * 0.31, 310);
    const slope = 0.35 + 0.09 * (cycle % 4);
    const startY = -height * (compact ? 0.46 : 0.38 - 0.07 * (cycle % 3));
    const count = !compact && cycle % 3 === 0 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const gold = cycle % 5 === 1 && i === 0;
      const core = gold ? markerColor : '#c8e4ff';
      const tail = gold ? routeColor : '#81adf0';
      const t = (age - i * 0.36) / 1.65;
      if (t <= 0 || t >= 1) continue;
      const x = side * (width * 0.47 - span * t);
      const y = startY + span * slope * t + i * 26;
      const brightness = Math.sin(t * Math.PI) * (i ? 0.55 : 1);
      const length = Math.round(span * (i ? 0.2 : 0.36));
      for (let d = 1; d <= length; d++) {
        const fraction = d / length;
        if (fraction > 0.4 && d % 3 === 0) continue;
        if (fraction > 0.7 && d % 4 !== 0) continue;
        ctx.globalAlpha = brightness * (1 - fraction);
        ctx.fillStyle = fraction < 0.2 ? core : tail;
        pixel(x + side * d, y - d * slope);
      }
      ctx.globalAlpha = brightness;
      ctx.fillStyle = gold ? '#ffedc9' : '#eef7ff';
      pixel(x, y, i ? 2 : 3);
      if (!i && brightness > 0.8) {
        pixel(x, y - 2);
        pixel(x, y + 2);
        pixel(x - 2, y);
        pixel(x + 2, y);
      }
    }
  }

  function drawSky() {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const drift = Math.sin(time * 0.095);
    const dx = Math.round(drift * 17 + pointer.x * 6);
    const dy = Math.round(-drift * 7 + 3 * Math.sin(time * 0.17) + pointer.y * 5);
    ctx.drawImage(sky, dx - skyMargin - Math.floor(width / 2), dy - skyMargin - Math.floor(height / 2));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '12px "JetBrains Mono", monospace';
    for (const star of stars) {
      const { glyph, phase, flare, gold } = star;
      const shift = flare ? 14 : 9;
      const x = star.x + (flare ? 7 : 11) * Math.sin(time * 0.18 + phase) + pointer.x * shift;
      const y = star.y + 4 * Math.cos(time * 0.15 + phase) + pointer.y * shift;
      const pulse = 0.5 + 0.5 * Math.sin(time * (0.8 + phase * 0.19) + phase);
      if (!flare) {
        ctx.fillStyle = gold ? routeColor : glyph === '*' ? '#dee9ff' : '#b4c9ec';
        ctx.globalAlpha = 0.3 + 0.4 * pulse;
        ctx.fillText(glyph, x, y);
        continue;
      }
      const sparkle = pulse ** 5;
      ctx.globalAlpha = 0.45 + pulse * 0.55;
      ctx.fillStyle = gold ? routeColor : phase < 2 ? '#9ebcf3' : '#d3ebff';
      const length = 3 + Math.round(sparkle * 5);
      pixel(x, y, 3);
      for (let i = 2; i <= length; i++) {
        pixel(x, y - i);
        pixel(x, y + i);
        if (i < length) {
          pixel(x - i, y);
          pixel(x + i, y);
        }
      }
    }
    drawMeteors();
    ctx.restore();
  }

  function paintEarth() {
    if (lastHeading === heading) return;
    lastHeading = heading;
    const pixels = frame.data;
    const r = earthRadius;
    pixels.set(sea.data);
    for (const line of grid) {
      for (const p of line) {
        const { x, y, z } = project(p);
        if (z <= 0) continue;
        const i = ((r + Math.round(y * scale)) * earth.width + r + Math.round(x * scale)) * 4;
        if (!pixels[i + 3]) continue;
        pixels[i] = 38;
        pixels[i + 1] = 48;
        pixels[i + 2] = 64;
      }
    }

    for (const p of land) {
      const { x, y, z } = project(p);
      if (z <= 0.025) continue;
      const left = r + Math.round(x * scale - (dotSize - 1) / 2);
      const top = r + Math.round(y * scale - (dotSize - 1) / 2);
      const opacity = landOpacity(z);
      for (let row = 0; row < dotSize; row++) {
        let i = ((top + row) * earth.width + left) * 4;
        for (let col = 0; col < dotSize; col++, i += 4) {
          if (!pixels[i + 3]) continue;
          pixels[i] += (192 - pixels[i]) * opacity;
          pixels[i + 1] += (221 - pixels[i + 1]) * opacity;
          pixels[i + 2] += (255 - pixels[i + 2]) * opacity;
        }
      }
    }
    surface.putImageData(frame, 0, 0);
  }

  function drawEarth() {
    paintEarth();
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(earth, Math.floor(canvas.width / 2) - earthRadius, Math.floor(canvas.height / 2) - earthRadius);
    ctx.restore();
    drawVietnam(vietnam);
  }

  function makeOrbit(side, spacing) {
    const path = new Path2D();
    const cos = Math.cos(orbitTilt), sin = Math.sin(orbitTilt);
    for (let a = 0; a < Math.PI;) {
      const x = orbitWidth * (Math.cos(a) - eccentricity);
      const y = side * orbitHeight * Math.sin(a);
      path.rect(Math.round(x * cos - y * sin), Math.round(x * sin + y * cos), 1, 1);
      // Sample by arc length so the dots stay evenly spaced near both ends.
      a += spacing / Math.hypot(orbitWidth * Math.sin(a), orbitHeight * Math.cos(a));
    }
    return path;
  }

  function drawOrbit(front) {
    ctx.fillStyle = front ? '#879fbd' : '#495b75';
    ctx.fill(front ? nearOrbit : farOrbit);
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
      pixel(x, y, Math.round(size));
    }
    if (age > 0.05 && age < 0.86) {
      const { x, y } = project(dots[0].p);
      const symbol = blocked ? '+' : '×';
      ctx.globalAlpha = opacity * Math.min(1, (age - 0.05) * 10, (0.86 - age) * 4);
      ctx.font = '400 ' + (width < 580 ? 12 : 14) + 'px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.strokeText(symbol, x, y);
      ctx.fillText(symbol, x, y);
    }
    ctx.restore();
  }

  function drawLaunchSparks(from, angle, t) {
    const reach = markerScale * (1 - (1 - t) ** 2);
    const opacity = ctx.globalAlpha * Math.sin(Math.PI * t);
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const direction = angle + (i - 2.5) * 0.65;
      const distance = reach * (i % 2 ? 7 : 11);
      const dx = Math.cos(direction) * distance;
      const dy = Math.sin(direction) * distance;
      ctx.globalAlpha = opacity;
      ctx.fillStyle = i % 2 ? '#e87942' : '#ffa56b';
      pixel(from.x + dx, from.y + dy + 3 * t * t, i % 2 || t > 0.7 ? 1 : 2);
      ctx.globalAlpha = opacity * 0.65;
      ctx.fillStyle = '#cb6039';
      pixel(from.x + dx * 0.72, from.y + dy * 0.72 + 2 * t * t);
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
    ctx.fillStyle = impact < 0 ? routeColor : (blocked ? '#728198' : hit);
    ctx.globalAlpha *= (primary ? 1 : 0.85) * (impact < 0 ? 0.92 : 0.65 * (1 - impact));
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy + 2 * bend) + Math.hypot(dx, dy - 2 * bend)));
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      ctx.rect(Math.round(from.x + dx * t), Math.round(from.y + dy * t - 2 * t * (1 - t) * bend), 1, 1);
    }
    ctx.fill();
    ctx.restore();
    const sparkProgress = progress * routeSeconds / 0.5;
    if (sparkProgress < 1 && !motion.matches) {
      drawLaunchSparks(from, Math.atan2(dy - 2 * bend, dx), sparkProgress);
    }
    if (impact >= 0) drawImpactDots(dots, blocked, impact);

    const bounce = Math.max(0, impact / 0.34);
    if (impact >= 0 && (!blocked || bounce >= 1)) return;
    const retreat = Math.min(0.4, 30 * markerScale / Math.hypot(dx, dy + 2 * bend));
    const t = impact < 0 ? progress / arrival : 1 - retreat * (1 - (1 - bounce) ** 2);
    const x = from.x + dx * t;
    const y = from.y + dy * t - 2 * t * (1 - t) * bend;
    ctx.save();
    const opacity = ctx.globalAlpha * (1 - bounce ** 2);
    if (impact < 0 && !motion.matches) {
      const speed = Math.hypot(dx, dy - 2 * bend * (1 - 2 * t));
      const step = Math.min(0.02, 1.5 / Math.max(1, speed));
      ctx.fillStyle = '#fff0cb';
      for (let i = 1; i <= 9; i++) {
        const u = t - step * i;
        if (u < 0) break;
        ctx.globalAlpha = opacity * (1 - i / 10);
        pixel(from.x + dx * u, from.y + dy * u - 2 * u * (1 - u) * bend, i < 3 ? 2 : 1);
      }
    }
    ctx.globalAlpha = opacity;
    ctx.fillStyle = markerColor;
    pixel(x, y, width < 580 ? 2 : 3);
    ctx.restore();
  }

  function choosePair(progress, primary, current) {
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
      if (route.cycle !== cycle || (!drag && route.pair.some(p => project(p).z < 0.28))) {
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
    const depth = Math.sin(moonAngle);
    const behindEarth = depth < 0 && Math.abs(orbitWidth * (Math.cos(moonAngle) - eccentricity)) < radius + 1.5 * moonRadius;
    drawOrbit(false);
    if (behindEarth) drawMoon(depth);
    drawEarth();
    drawOrbit(true);

    drawRoutes();
    drawVietnam(islands);
    if (!behindEarth) drawMoon(depth);
  }

  function resize() {
    const density = Math.min(window.devicePixelRatio || 1, 3);
    const bounds = canvas.getBoundingClientRect();
    const pixelWidth = Math.round(bounds.width * density);
    const pixelHeight = Math.round(bounds.height * density);
    if (scale === density && canvas.width === pixelWidth && canvas.height === pixelHeight &&
        width === canvas.clientWidth && height === canvas.clientHeight) return;
    scale = density;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    ctx.setTransform(scale, 0, 0, scale, Math.floor(pixelWidth / 2), Math.floor(pixelHeight / 2));
    radius = Math.min(height * (width < 620 ? 0.36 : 0.425), width * 0.315);
    markerScale = Math.max(0.8, Math.min(1, radius / 130));
    makeSky();
    draw();
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let drag = null;
  let spin = 0;
  let request, lastFrame, nextFrame;
  const frameInterval = 1000 / 60;

  function tick(now) {
    if (scale !== Math.min(window.devicePixelRatio || 1, 3)) resize();
    if (motion.matches) {
      request = null;
      draw();
      return;
    }
    request = requestAnimationFrame(tick);
    if (!drag && now < nextFrame - 1) return;
    nextFrame = drag ? now : Math.max(nextFrame + frameInterval, now);
    const elapsed = Math.max(0, Math.min(now - lastFrame, 100)) / 1000;
    lastFrame = now;
    const follow = 1 - Math.exp(-elapsed * 7);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    if (!drag) {
      const decay = Math.exp(-elapsed * 4);
      heading = (heading + elapsed * degreesPerSecond + spin * (1 - decay) / 4) % 360;
      spin *= decay;
    }
    advanceMoon(elapsed);
    time += elapsed;
    draw();
  }

  function updatePlayback() {
    cancelAnimationFrame(request);
    request = null;
    if (!visible || document.hidden) return;
    if (motion.matches) {
      spin = pointer.x = pointer.y = pointer.targetX = pointer.targetY = 0;
      draw();
    } else {
      lastFrame = performance.now();
      nextFrame = lastFrame + frameInterval;
      request = requestAnimationFrame(tick);
    }
  }

  function start(rows) {
    land = makeLand(rows);
    resize();
    document.fonts.ready.then(draw);
    const observer = new ResizeObserver(resize);
    if ('devicePixelContentBoxSize' in ResizeObserverEntry.prototype) {
      observer.observe(canvas, { box: 'device-pixel-content-box' });
    } else {
      observer.observe(canvas);
    }
    window.addEventListener('resize', resize);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(canvas);
    document.addEventListener('visibilitychange', updatePlayback);
    motion.addEventListener('change', updatePlayback);
    canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        time: event.timeStamp, pending: event.pointerType === 'touch'
      };
      spin = 0;
      updatePlayback();
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag) {
        if (event.pointerType === 'mouse' && !motion.matches) {
          pointer.targetX = 1 - 2 * event.offsetX / width;
          pointer.targetY = 1 - 2 * event.offsetY / height;
        }
        return;
      }
      if (event.pointerId !== drag.id) return;
      if (drag.pending) {
        const dx = Math.abs(event.clientX - drag.x);
        if (dx < 6 || dx <= Math.abs(event.clientY - drag.y)) return;
        drag.pending = false;
      }
      const turn = (drag.x - event.clientX) * 65 / radius;
      const dt = Math.max(1, event.timeStamp - drag.time);
      const speed = Math.max(-140, Math.min(140, turn * 1000 / dt));
      spin += (speed - spin) * (1 - Math.exp(-dt / 45));
      heading += turn;
      drag.x = event.clientX;
      drag.time = event.timeStamp;
      request ??= requestAnimationFrame(tick);
    });
    canvas.addEventListener('pointerleave', () => {
      pointer.targetX = pointer.targetY = 0;
    });
    canvas.addEventListener('pointercancel', event => {
      if (drag?.id === event.pointerId) spin = 0;
    });
    canvas.addEventListener('lostpointercapture', event => {
      if (drag?.id !== event.pointerId) return;
      spin *= Math.exp(-Math.max(0, event.timeStamp - drag.time) / 60);
      drag = null;
      updatePlayback();
    });
  }

  start({{ site.data.globe_land | jsonify }});
})();
