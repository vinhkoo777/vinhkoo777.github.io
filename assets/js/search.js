(() => {
  const input = document.getElementById('search-input');
  const results = document.getElementById('search-results');
  const trigger = document.getElementById('search-trigger');
  const cancel = document.getElementById('search-cancel');
  const status = document.createElement('div');
  status.className = 'search-status';
  status.setAttribute('role', 'status');
  results.before(status);

  input.placeholder = 'Search posts…';
  input.setAttribute('aria-keyshortcuts', '/');
  input.setAttribute('aria-controls', results.id);
  input.closest('search').addEventListener('click', () => input.focus());

  const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

  function format(field, value) {
    if (field === 'url') return escape(value);
    const query = input.value.trim();
    const index = query ? value.toLowerCase().indexOf(query.toLowerCase()) : -1;
    if (index < 0) return escape(value);
    const end = index + query.length;
    return escape(value.slice(0, index)) + '<mark>' + escape(value.slice(index, end)) +
      '</mark>' + escape(value.slice(end));
  }

  new MutationObserver(() => {
    const count = results.querySelectorAll('.search-hit').length;
    status.textContent = results.childElementCount ? `${count} ${count === 1 ? 'result' : 'results'}` : '';
  }).observe(results, { childList: true });

  SimpleJekyllSearch({
    searchInput: input,
    resultsContainer: results,
    json: document.currentScript.dataset.index,
    templateMiddleware: format,
    searchResultTemplate: `
      <a class="search-hit" href="{url}">
        <span class="hit-title">{title}</span>
        <span class="hit-date">{date}</span>
        <span class="hit-summary">{description}</span>
        <span class="hit-meta">
          <span class="hit-category">{categories}</span>
          <span class="hit-tags">{tags}</span>
        </span>
      </a>`,
    noResultsText: '<div class="search-empty">No posts found. Try a different title, tag or keyword.</div>'
  });

  cancel.addEventListener('click', () => {
    input.value = '';
    trigger.focus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
    if (event.key === '/' && !event.target.closest('input, textarea, select, [contenteditable]')) {
      event.preventDefault();
      if (!input.offsetWidth) trigger.click();
      input.focus();
      input.select();
    } else if (event.key === 'Escape' && (input === event.target || results.closest('#search-result-wrapper').offsetWidth)) {
      event.preventDefault();
      if (cancel.offsetWidth) return cancel.click();
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.blur();
    } else if (event.key === 'Enter' && event.target === input) {
      results.querySelector('.search-hit')?.click();
    }
  });
})();
