function burstFrom(sheet, trigger) {
  const burst = sheet.querySelector('.opening-burst');
  const bounds = sheet.getBoundingClientRect();
  const origin = trigger.getBoundingClientRect();
  burst.style.left = origin.left - bounds.left + origin.width / 2 + 'px';
  burst.style.top = origin.top - bounds.top + origin.height / 2 + 'px';
  const colors = ['#b78b50', '#b16a68', '#d7ac78', '#671e28'];
  burst.replaceChildren(...Array.from({ length: 22 }, (_, index) => {
    const heart = document.createElement('span');
    const angle = index * 2.4;
    const travel = 55 + (index * 31 % 125);
    heart.textContent = '♥';
    heart.style.color = colors[index % colors.length];
    heart.style.fontSize = 8 + (index * 7 % 11) + 'px';
    heart.style.setProperty('--burst-x', Math.cos(angle) * travel + 'px');
    heart.style.setProperty('--burst-y', (Math.sin(angle) * travel - 44) + 'px');
    heart.style.setProperty('--burst-turn', (-80 + index * 17 % 165) + 'deg');
    heart.style.animationDelay = (index % 5) * 20 + 'ms';
    return heart;
  }));
}

function wireScrollReveals(invitation, stage, reducedMotion) {
  if (!('IntersectionObserver' in window)) return;

  const items = Array.from(stage.querySelectorAll('[data-reveal]'));
  const orderBySheet = new Map();
  for (const item of items) {
    const sheet = item.closest('[data-sheet]');
    const order = orderBySheet.get(sheet) || 0;
    item.style.setProperty('--reveal-delay', Math.min(4, order) * 145 + 'ms');
    orderBySheet.set(sheet, order + 1);
  }
  const reveal = (item) => {
    item.classList.add('is-revealed');
    observer.unobserve(item);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) reveal(entry.target);
    }
  }, { root: invitation, rootMargin: '0px 0px -5% 0px', threshold: .025 });

  const syncMotion = () => {
    observer.disconnect();
    invitation.classList.toggle('has-scroll-reveals', !reducedMotion.matches);
    if (reducedMotion.matches) return;
    for (const item of items) {
      if (!item.classList.contains('is-revealed')) observer.observe(item);
    }
  };

  stage.addEventListener('focusin', (event) => {
    const item = event.target.closest('[data-reveal]');
    if (item) reveal(item);
  });
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
}

export function wirePages(invitation, { playMusic, reducedMotion }) {
  const stage = invitation.querySelector('#sheet-stage');
  const sheets = Array.from(stage.querySelectorAll('[data-sheet]'));
  const cover = sheets[0];
  const photo = cover.querySelector('.hero__envelope-photo');
  let active = null;
  let frame = 0;
  let geometry = [];
  let needsMeasure = true;
  let coverOpened = false;
  let leftCover = false;
  let openingTimer = 0;
  let openingTop = 0;
  let pendingFocus = null;

  function openEnvelope(trigger) {
    if (openingTimer) return;
    if (coverOpened || reducedMotion.matches) {
      scrollToPage(sheets[1], { focus: true });
      return;
    }
    coverOpened = true;
    openingTop = invitation.scrollTop;
    burstFrom(cover, trigger);
    cover.classList.add('is-opening');
    openingTimer = window.setTimeout(finishOpening, 900);
  }

  function stopOpening() {
    window.clearTimeout(openingTimer);
    openingTimer = 0;
  }

  function finishOpening() {
    if (!openingTimer) return;
    stopOpening();
    scrollToPage(sheets[1], { focus: true });
  }

  const burst = cover.querySelector('.opening-burst');
  burst.addEventListener('animationend', (event) => event.target.remove());
  photo.addEventListener('animationend', (event) => {
    if (event.animationName === 'pull-photo') finishOpening();
  });

  function updateVisiblePage() {
    frame = 0;
    const top = invitation.scrollTop;
    const height = invitation.clientHeight;
    const midpoint = top + height / 2;
    if (needsMeasure) {
      geometry = sheets.map((sheet) => ({ sheet, top: sheet.offsetTop, height: sheet.offsetHeight, visible: false, shift: null }));
      needsMeasure = false;
    }
    const current = (geometry.find((page) => midpoint < page.top + page.height) || geometry.at(-1)).sheet;
    if (current !== active) {
      active?.classList.remove('is-active');
      current.classList.add('is-active');
      active = current;
    }

    const motionAllowed = !reducedMotion.matches && !document.hidden;
    for (const page of geometry) {
      const visible = motionAllowed && page.top + page.height > top && page.top < top + height;
      if (visible !== page.visible || page.shift === null) {
        page.sheet.classList.toggle('is-in-viewport', visible);
        page.visible = visible;
      }
      const center = page.top + page.height / 2;
      const shift = visible ? Math.round(Math.max(-20, Math.min(20, (midpoint - center) / height * 31)) * 4) / 4 : 0;
      if (shift !== page.shift) {
        page.sheet.style.setProperty('--parallax-y', shift + 'px');
        page.shift = shift;
      }
    }

    if (openingTimer && Math.abs(top - openingTop) > 42) stopOpening();
    if (pendingFocus && Math.abs(top - pendingFocus.top) <= 2) {
      const { heading } = pendingFocus;
      pendingFocus = null;
      heading.focus({ preventScroll: true });
    }
    if (top > geometry[0].height * .6) {
      leftCover = true;
    } else if (top < 2 && leftCover) {
      coverOpened = false;
      leftCover = false;
      cover.classList.remove('is-opening');
      burst.replaceChildren();
    }
  }

  function scrollToPage(sheet, { immediate = false, focus = false } = {}) {
    if (!sheet) return;
    const top = Math.min(sheet.offsetTop, invitation.scrollHeight - invitation.clientHeight);
    const heading = focus ? sheet.querySelector('h1, h2') : null;
    if (heading) {
      heading.tabIndex = -1;
    }
    pendingFocus = heading ? { heading, top } : null;
    invitation.scrollTo({ top, behavior: immediate || reducedMotion.matches ? 'instant' : 'smooth' });
    requestUpdate();
  }

  function pageFromUrl() {
    const hash = location.hash.slice(1);
    return sheets.find((sheet) => sheet.dataset.sheet === hash)
      || document.getElementById(hash)?.closest('[data-sheet]')
      || (hash === 'loi-cam-on' ? sheets.at(-1) : null)
      || (new URLSearchParams(location.search).get('open') === '1' ? sheets[1] : cover);
  }

  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(updateVisiblePage);
  }
  function invalidateLayout() {
    needsMeasure = true;
    requestUpdate();
  }
  invitation.addEventListener('scroll', requestUpdate, { passive: true });
  invitation.addEventListener('pointerdown', () => { pendingFocus = null; }, { passive: true });
  invitation.addEventListener('wheel', () => { pendingFocus = null; stopOpening(); }, { passive: true });
  document.addEventListener('visibilitychange', requestUpdate);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) finishOpening();
    requestUpdate();
  });
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(invalidateLayout);
    sizes.observe(invitation);
    sheets.forEach((sheet) => sizes.observe(sheet));
  }
  window.addEventListener('resize', invalidateLayout, { passive: true });
  invitation.querySelectorAll('[data-open-cover]').forEach((button) => {
    button.addEventListener('click', () => {
      playMusic?.();
      openEnvelope(button);
    });
  });
  invitation.querySelector('#back-to-cover').addEventListener('click', () => {
    scrollToPage(cover, { immediate: true, focus: true });
  });
  window.addEventListener('hashchange', () => {
    stopOpening();
    scrollToPage(pageFromUrl());
  });

  if (window.visualViewport) {
    const viewport = window.visualViewport;
    const fitKeyboard = () => {
      const field = document.activeElement;
      const editing = stage.contains(field) && field.matches('input[type="text"], textarea') && viewport.scale === 1;
      if (editing) invitation.style.setProperty('--visual-height', Math.round(viewport.height) + 'px');
      else invitation.style.removeProperty('--visual-height');
    };
    viewport.addEventListener('resize', fitKeyboard);
    stage.addEventListener('focusin', fitKeyboard);
    stage.addEventListener('focusout', () => requestAnimationFrame(fitKeyboard));
  }

  scrollToPage(pageFromUrl(), { immediate: true });
  wireScrollReveals(invitation, stage, reducedMotion);
}
