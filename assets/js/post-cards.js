(() => {
  const list = document.getElementById('post-list');
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let frame;
  let active;
  let pointerX, pointerY;

  function clear() {
    cancelAnimationFrame(frame);
    frame = null;
    if (!active) return;
    for (const key of ['--cursor-x', '--cursor-y', '--pan-x', '--pan-y', '--tilt-x', '--tilt-y']) {
      active.style.removeProperty(key);
    }
    active = null;
  }

  list.addEventListener('pointermove', event => {
    if (!motion.matches || event.pointerType === 'touch') return;
    const card = event.target.closest('.card');
    if (active !== card) clear();
    if (!card) return;
    active = card;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (frame != null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = pointerX - rect.left;
      const y = pointerY - rect.top;
      card.style.setProperty('--cursor-x', x + 'px');
      card.style.setProperty('--cursor-y', y + 'px');
      if (card.querySelector('.post-card-image')) {
        const u = x / rect.width - 0.5;
        const v = y / rect.height - 0.5;
        card.style.setProperty('--pan-x', u * 10 + 'px');
        card.style.setProperty('--pan-y', v * 6 + 'px');
        card.style.setProperty('--tilt-x', -v * 9 + 'deg');
        card.style.setProperty('--tilt-y', u * 12 + 'deg');
      }
    });
  });
  list.addEventListener('pointerleave', clear);
  window.addEventListener('pagehide', clear);
  motion.addEventListener('change', clear);
})();
