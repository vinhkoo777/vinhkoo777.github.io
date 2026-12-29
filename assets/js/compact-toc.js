(() => {
  const toc = document.getElementById('toc');
  if (!toc) return;

  const limit = 5;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'toc-toggle';
  toggle.setAttribute('aria-controls', 'toc');
  toc.previousElementSibling.append(toggle);

  let expanded = false;
  function update() {
    const lists = toc.querySelectorAll(':scope > ul > li > ul');
    let currentList;
    for (const list of lists) {
      const items = Array.from(list.children);
      if (items.length <= limit) continue;
      if (!list.classList.contains('is-collapsed')) currentList = list;
      const active = items.findIndex(item => item.querySelector('.is-active-link'));
      const start = Math.max(0, Math.min(active - Math.floor(limit / 2), items.length - limit));
      items.forEach((item, index) => {
        item.hidden = !expanded && (index < start || index >= start + limit);
      });
    }
    toggle.hidden = !currentList;
    toggle.textContent = expanded ? 'Compact' : 'Expand';
    toggle.setAttribute('aria-expanded', String(expanded));
    if (currentList && expanded) {
      const active = currentList.querySelector('.is-active-link');
      if (!active) {
        currentList.scrollTop = 0;
        return;
      }
      const offset = active.getBoundingClientRect().top - currentList.getBoundingClientRect().top;
      if (offset < 0 || offset + active.offsetHeight > currentList.clientHeight) {
        currentList.scrollTop += offset - (currentList.clientHeight - active.offsetHeight) / 2;
      }
    }
  }

  toggle.addEventListener('click', () => {
    expanded = !expanded;
    update();
    toc.closest('#toc-wrapper').scrollTop = 0;
  });

  // Tocbot rebuilds the list at the desktop breakpoint and moves the active link on scroll.
  new MutationObserver(update).observe(toc, {
    childList: true, subtree: true, attributeFilter: ['class']
  });
  update();
})();
