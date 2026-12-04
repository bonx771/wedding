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

function fillPetalField(field, count) {
  const petals = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const petal = document.createElement('span');
    const duration = 19 + (index * 7 % 17);
    const progress = (index * 37 % 100) / 100;
    petal.style.setProperty('--petal-x', `${(index * 29 + 5) % 100}%`);
    petal.style.setProperty('--petal-size', `${8 + (index * 11 % 18)}px`);
    petal.style.setProperty('--petal-time', `${duration}s`);
    petal.style.setProperty('--petal-delay', `${-progress * duration}s`);
    petal.style.setProperty('--petal-drift', `${(index % 2 ? -1 : 1) * (35 + index * 13 % 88)}px`);
    petal.style.setProperty('--petal-turn', `${index % 2 ? 165 : -195}deg`);
    petal.style.setProperty('--petal-opacity', String(.31 + (index * 13 % 30) / 100));
    petals.append(petal);
  }
  field.append(petals);
}

export function wirePages(invitation, { playMusic, reducedMotion }) {
  const stage = invitation.querySelector('#sheet-stage');
  const sheets = Array.from(stage.querySelectorAll('[data-sheet]'));
  const cover = sheets[0];
  const gate = document.querySelector('.invitation-gate');
  const gateButton = gate.querySelector('[data-open-cover]');
  const hero = cover.querySelector('.hero');
  let active = null;
  let frame = 0;
  let geometry = [];
  let needsMeasure = true;
  let openingTimer = 0;
  let pendingFocus = null;
  fillPetalField(gate.querySelector('.petal-field'), 18);
  fillPetalField(hero.querySelector('.petal-field'), 8);

  function closeGate() {
    window.clearTimeout(openingTimer);
    openingTimer = 0;
    gate.hidden = false;
    gate.inert = false;
    gate.classList.remove('is-leaving');
    hero.classList.remove('is-entering');
    invitation.inert = true;
    cover.classList.add('has-gate');
  }

  function hideGate() {
    window.clearTimeout(openingTimer);
    openingTimer = 0;
    gate.hidden = true;
    gate.classList.remove('is-leaving');
    cover.classList.remove('has-gate');
    invitation.inert = false;
  }

  function finishOpening() {
    hideGate();
    if (invitation.scrollTop < cover.offsetHeight * .2) hero.querySelector('h1').focus({ preventScroll: true });
  }

  gate.addEventListener('animationend', (event) => {
    if (event.target === gate && event.animationName === 'gate-veil-away') finishOpening();
  });
  gateButton.addEventListener('click', () => {
    if (gate.inert) return;
    playMusic?.();
    gate.inert = true;
    cover.classList.remove('has-gate');
    if (reducedMotion.matches) {
      finishOpening();
      return;
    }
    hero.classList.add('is-entering');
    gate.classList.add('is-leaving');
    openingTimer = window.setTimeout(finishOpening, 1000);
  });
  hero.querySelector('[data-next-sheet]').addEventListener('animationend', (event) => {
    if (event.animationName === 'hero-text-in') hero.classList.remove('is-entering');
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

    if (pendingFocus && Math.abs(top - pendingFocus.top) <= 2) {
      const { heading } = pendingFocus;
      pendingFocus = null;
      heading.focus({ preventScroll: true });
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
  invitation.addEventListener('wheel', () => { pendingFocus = null; }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    gate.classList.toggle('is-paused', document.hidden);
    requestUpdate();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && openingTimer) finishOpening();
    if (reducedMotion.matches) hero.classList.remove('is-entering');
    requestUpdate();
  });
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(invalidateLayout);
    sizes.observe(invitation);
    sheets.forEach((sheet) => sizes.observe(sheet));
  }
  window.addEventListener('resize', invalidateLayout, { passive: true });
  hero.querySelector('[data-next-sheet]').addEventListener('click', (event) => {
    event.preventDefault();
    scrollToPage(sheets[1], { focus: true });
  });
  invitation.querySelector('#back-to-cover').addEventListener('click', () => {
    closeGate();
    scrollToPage(cover, { immediate: true });
    gateButton.focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', () => {
    const destination = pageFromUrl();
    if (destination !== cover && !gate.hidden) hideGate();
    scrollToPage(destination);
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

  const startingSheet = pageFromUrl();
  if (startingSheet === cover) closeGate();
  scrollToPage(startingSheet, { immediate: true });
  wireScrollReveals(invitation, stage, reducedMotion);
}
