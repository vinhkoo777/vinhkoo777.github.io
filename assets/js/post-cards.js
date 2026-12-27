(() => {
  const list = document.getElementById('post-list');
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let frame;
  let active;

  function clear() {
    cancelAnimationFrame(frame);
    if (!active) return;
    for (const key of ['--cursor-x', '--cursor-y', '--pan-x', '--pan-y']) {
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
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      card.style.setProperty('--cursor-x', x + 'px');
      card.style.setProperty('--cursor-y', y + 'px');
      if (card.querySelector('.post-card-image')) {
        card.style.setProperty('--pan-x', (x / rect.width - 0.5) * 8 + 'px');
        card.style.setProperty('--pan-y', (y / rect.height - 0.5) * 2 + 'px');
      }
    });
  });
  list.addEventListener('pointerleave', clear);
  motion.addEventListener('change', clear);
})();
