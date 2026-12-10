const ARIA_ICON_SVG = `
  <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="ariaBgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#35BDF8"/>
        <stop offset="52%" stop-color="#5865F2"/>
        <stop offset="100%" stop-color="#7E42F5"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="28" fill="url(#ariaBgGrad)"/>
    <rect x="2.2" y="2.2" width="115.6" height="115.6" rx="25.8" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="4.4"/>
    <g fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">
      <polygon points="60,15 105,60 60,105 15,60"/>
      <rect x="37.5" y="37.5" width="45" height="45"/>
      <polygon points="60,37.5 82.5,60 60,82.5 37.5,60"/>
      <rect x="48.75" y="48.75" width="22.5" height="22.5"/>
      <path d="M54.6 66.2 L59.7 53.8 L60.3 53.8 L65.4 66.2 M56.4 62.4 L63.6 62.4" stroke-width="3.2"/>
    </g>
  </svg>
`;

const logoUri = `data:image/svg+xml;utf8,${encodeURIComponent(ARIA_ICON_SVG.trim())}`;
document.getElementById('favicon-link').href = logoUri;
document.querySelectorAll('.aria-logo-img').forEach(image => {
  image.src = logoUri;
});

const toast = document.getElementById('toast');
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2300);
}

if (toast.textContent.trim()) {
  showToast(toast.textContent.trim());
}

document.addEventListener('click', event => {
  const courseToggle = event.target.closest('#course-toggle');
  const courseDrawer = document.getElementById('course-drawer');
  if (courseToggle) {
    courseDrawer.hidden = !courseDrawer.hidden;
    courseToggle.setAttribute('aria-expanded', String(!courseDrawer.hidden));
    return;
  }

  const openButton = event.target.closest('[data-open-modal]');
  if (openButton) {
    const modal = document.getElementById(openButton.dataset.openModal);
    if (modal) modal.hidden = false;
    return;
  }

  const closeButton = event.target.closest('[data-close-modal]');
  if (closeButton) {
    closeButton.closest('.modal-backdrop').hidden = true;
    return;
  }

  const backdrop = event.target.closest('.modal-backdrop');
  if (backdrop && event.target === backdrop) {
    backdrop.hidden = true;
    return;
  }

  const expandButton = event.target.closest('#toggle-langs-btn');
  if (expandButton) {
    const showAll = expandButton.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.extra-language').forEach(language => {
      language.hidden = !showAll;
    });
    expandButton.setAttribute('aria-expanded', String(showAll));
    expandButton.textContent = showAll
      ? expandButton.dataset.showLess
      : expandButton.dataset.showAll;
    return;
  }

  if (event.target.closest('#clear-cache-row')) {
    document.querySelectorAll('.extra-language').forEach(language => {
      language.hidden = true;
    });
    const expandButton = document.getElementById('toggle-langs-btn');
    if (expandButton) {
      expandButton.setAttribute('aria-expanded', 'false');
      expandButton.textContent = expandButton.dataset.showAll;
    }
    showToast(event.target.closest('#clear-cache-row').dataset.toast);
    return;
  }

  if (!event.target.closest('#course-drawer')) {
    courseDrawer.hidden = true;
    document.getElementById('course-toggle')?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(modal => {
      modal.hidden = true;
    });
    const drawer = document.getElementById('course-drawer');
    drawer.hidden = true;
    document.getElementById('course-toggle')?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('input', event => {
  if (event.target.id === 'bio-input') {
    document.getElementById('bio-count').textContent = `${event.target.value.length}/160`;
  }
});

document.addEventListener('change', event => {
  if (event.target.matches('input[name="theme_idx"]')) {
    document.querySelectorAll('.swatch-btn').forEach(swatch => {
      swatch.classList.toggle('active', swatch.contains(event.target));
    });
  }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'password-form') return;

  event.preventDefault();
  const values = new FormData(form);
  const errorBox = document.getElementById('password-error');
  errorBox.hidden = true;

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': values.get('csrfmiddlewaretoken')
      },
      body: JSON.stringify({
        current_password: values.get('current_password'),
        new_password: values.get('new_password'),
        confirm_password: values.get('confirm_password')
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || form.dataset.errorFallback);

    form.reset();
    form.closest('.modal-backdrop').hidden = true;
    showToast(form.dataset.successMessage);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  }
});
