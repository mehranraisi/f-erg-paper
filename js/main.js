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
  document.querySelectorAll('a[href="#"] .status').forEach((status) => status.closest('a').addEventListener('click', (event) => event.preventDefault()));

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

  document.querySelectorAll('[data-comparison]').forEach((comparison) => {
    const button = comparison.querySelector('.sync-button');
    const videos = [...comparison.querySelectorAll('video')];
    if (!button || videos.length !== 2) return;
    button.addEventListener('click', async () => {
      if (videos.some((video) => !video.paused && !video.ended)) {
        videos.forEach((video) => video.pause()); button.textContent = 'Play comparison together'; return;
      }
      videos.forEach((video) => { video.currentTime = 0; video.muted = true; });
      const starts = await Promise.allSettled(videos.map((video) => video.play()));
      if (starts.some((result) => result.status === 'rejected')) {
        videos.forEach((video) => video.pause()); button.textContent = 'Videos unavailable';
      } else button.textContent = 'Pause comparison';
    });
    videos.forEach((video) => video.addEventListener('ended', () => {
      if (videos.every((item) => item.ended || item.paused)) button.textContent = 'Play comparison together';
    }));
  });
})();
