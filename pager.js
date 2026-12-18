function wireScrollReveals(stage, reducedMotion) {
  if (!('IntersectionObserver' in window)) return;

  const items = [...stage.querySelectorAll('[data-reveal]')];
  const orderBySection = new Map();
  for (const item of items) {
    const section = item.closest('section, [data-sheet]');
    const order = orderBySection.get(section) || 0;
    item.style.setProperty('--reveal-delay', `${Math.min(3, order) * 95}ms`);
    orderBySection.set(section, order + 1);
  }
  const reveal = (item) => {
    item.classList.add('is-revealed');
    observer.unobserve(item);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) reveal(entry.target);
    }
  }, { rootMargin: '0px 0px -3% 0px', threshold: .12 });

  const syncMotion = () => {
    observer.disconnect();
    stage.classList.toggle('has-scroll-reveals', !reducedMotion.matches);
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
    const duration = 16 + (index * 7 % 15);
    const progress = (index * 37 % 100) / 100;
    petal.style.setProperty('--petal-x', `${(index * 29 + 5) % 100}%`);
    petal.style.setProperty('--petal-size', `${8 + (index * 11 % 13)}px`);
    petal.style.setProperty('--petal-time', `${duration}s`);
    petal.style.setProperty('--petal-delay', `${-progress * duration}s`);
    petal.style.setProperty('--petal-drift', `${(index % 2 ? -1 : 1) * (30 + index * 13 % 72)}px`);
    petal.style.setProperty('--petal-turn', `${index % 2 ? 165 : -195}deg`);
    petal.style.setProperty('--petal-opacity', String(.24 + (index * 13 % 39) / 100));
    petals.append(petal);
  }
  field.append(petals);
}

export function wirePages(invitation, { playMusic, reducedMotion }) {
  const stage = invitation.querySelector('#sheet-stage');
  const sheets = [...stage.querySelectorAll('[data-sheet]')];
  const cover = sheets[0];
  const gate = document.querySelector('.invitation-gate');
  const gateButton = gate.querySelector('[data-open-cover]');
  const hero = cover.querySelector('.hero');
  const next = hero.querySelector('[data-next-sheet]');
  let state = 'opened';
  let openingTimer;
  fillPetalField(gate.querySelector('.petal-field'), 15);
  fillPetalField(hero.querySelector('.petal-field'), 7);

  function closeGate() {
    clearTimeout(openingTimer);
    state = 'closed';
    gate.hidden = false;
    gate.inert = false;
    gate.classList.remove('is-leaving');
    hero.classList.remove('is-entering');
    invitation.inert = true;
    document.body.classList.add('is-gated');
  }

  function finishOpening(focus = false) {
    clearTimeout(openingTimer);
    state = 'opened';
    gate.hidden = true;
    gate.classList.remove('is-leaving');
    hero.classList.remove('is-entering');
    invitation.inert = false;
    document.body.classList.remove('is-gated');
    if (focus) hero.querySelector('h1').focus({ preventScroll: true });
  }

  gateButton.addEventListener('click', () => {
    if (state !== 'closed') return;
    state = 'opening';
    playMusic?.();
    gate.inert = true;
    if (reducedMotion.matches) {
      finishOpening(true);
      return;
    }
    hero.classList.add('is-entering');
    gate.classList.add('is-leaving');
    openingTimer = window.setTimeout(() => finishOpening(true), 2100);
  });
  next.addEventListener('animationend', (event) => {
    if (state === 'opening' && event.animationName === 'hero-text-in') finishOpening(true);
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && state === 'opening') finishOpening(true);
  });

  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) target.classList.toggle('is-in-viewport', isIntersecting);
    });
    sheets.forEach((sheet) => visibility.observe(sheet));
  }
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('is-paused', document.hidden));

  function scrollToTarget(target, { immediate = false, focus = false } = {}) {
    target.scrollIntoView({ block: 'start', behavior: immediate || reducedMotion.matches ? 'instant' : 'smooth' });
    if (!focus) return;
    const heading = target.querySelector('h1, h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function pageFromUrl() {
    const hash = location.hash.slice(1);
    return sheets.find((sheet) => sheet.dataset.sheet === hash)
      || [...stage.querySelectorAll('[data-anchor]')].find((item) => item.dataset.anchor === hash)
      || document.getElementById(hash)?.closest('[data-sheet]')
      || (hash === 'loi-cam-on' ? sheets.at(-1) : null)
      || (new URLSearchParams(location.search).get('open') === '1' ? sheets[1] : cover);
  }

  next.addEventListener('click', (event) => {
    event.preventDefault();
    scrollToTarget(sheets[1], { focus: true });
  });
  invitation.querySelector('#back-to-cover').addEventListener('click', () => {
    scrollToTarget(cover, { immediate: true });
    closeGate();
    gateButton.focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', () => {
    const destination = pageFromUrl();
    if (destination !== cover && state !== 'opened') finishOpening();
    scrollToTarget(destination);
  });

  const startingTarget = pageFromUrl();
  if (startingTarget === cover) closeGate();
  scrollToTarget(startingTarget, { immediate: true });
  wireScrollReveals(stage, reducedMotion);
}
