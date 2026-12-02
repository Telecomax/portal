document.addEventListener('DOMContentLoaded', () => {
  for (const field of document.querySelectorAll('.filters .input')) {
    const control = field.closest('.search, .tmx-mm-wrap') || field;
    const label = control.parentElement.querySelector('label')?.textContent.trim();
    const row = document.createElement('div');
    row.className = 'audit-filter-row';
    control.before(row);
    row.append(control);

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'audit-filter-clear';
    clear.title = 'Clear ' + (label || 'filter');
    clear.setAttribute('aria-label', clear.title);
    clear.textContent = '×';
    row.append(clear);
    clear.addEventListener('click', event => {
      // Keep the search suggestions open for the next entry.
      event.stopPropagation();
      field.value = '';
      control.querySelector('.tmx-mm-pop')?.classList.remove('open');
      field.focus();
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
});
