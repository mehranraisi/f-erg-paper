(() => {
  const menuButton = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (menuButton && navLinks) {
    menuButton.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(open));
    });
    navLinks.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        navLinks.classList.remove('open');
        menuButton.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.querySelectorAll('[data-pending-link]').forEach((link) => link.addEventListener('click', (event) => event.preventDefault()));

  const sectionLinks = [...document.querySelectorAll('.nav-links a')];
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      sectionLinks.forEach((link) => {
        const active = link.getAttribute('href') === `#${entry.target.id}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }), { rootMargin: '-25% 0px -65% 0px' });
    document.querySelectorAll('main section[id], #video').forEach((section) => observer.observe(section));
  }

  const copyButton = document.querySelector('#copy-bibtex');
  const bibtex = document.querySelector('#bibtex-text');
  const copyStatus = document.querySelector('#copy-status');
  if (copyButton && bibtex) copyButton.addEventListener('click', async () => {
    const text = bibtex.innerText;
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const field = document.createElement('textarea');
        field.value = text; field.setAttribute('readonly', ''); field.style.position = 'fixed'; field.style.opacity = '0';
        document.body.appendChild(field); field.select();
        if (!document.execCommand('copy')) throw new Error('Copy unavailable');
        field.remove();
      }
      copyButton.textContent = 'Copied'; copyStatus.textContent = 'BibTeX copied to clipboard.';
    } catch (_) { copyStatus.textContent = 'Copy unavailable. Select the citation text manually.'; }
    window.setTimeout(() => { copyButton.textContent = 'Copy'; copyStatus.textContent = ''; }, 2200);
  });

})();
