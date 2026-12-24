function wireScrollReveals(invitation, reducedMotion) {
  if (!('IntersectionObserver' in window)) return;

  const items = [...invitation.querySelectorAll('[data-reveal]')];
  const orderByRegion = new Map();
  for (const item of items) {
    if (item.matches('[aria-hidden="true"]')) continue;
    const region = item.closest('section, footer');
    const order = orderByRegion.get(region) || 0;
    item.style.setProperty('--reveal-delay', `${Math.min(3, order) * 65}ms`);
    orderByRegion.set(region, order + 1);
  }
  const reveal = (item) => {
    item.classList.add('is-revealed');
    observer.unobserve(item);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) reveal(entry.target);
    }
  }, { rootMargin: '0px 0px -3% 0px', threshold: .08 });

  const syncMotion = () => {
    observer.disconnect();
    invitation.classList.toggle('has-scroll-reveals', !reducedMotion.matches);
    if (reducedMotion.matches) return;
    for (const item of items) {
      if (!item.classList.contains('is-revealed')) observer.observe(item);
    }
  };
  invitation.addEventListener('focusin', (event) => {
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

function wireAutoScroll(invitation, button, reducedMotion) {
  const label = button.querySelector('.auto-scroll-toggle__label');
  const page = document.scrollingElement;
  const scrollLimit = () => page.scrollHeight - page.clientHeight;
  const atEnd = () => scrollLimit() - page.scrollTop <= 1;
  let active = false;
  let playing = false;
  let frame;
  let previousTime;
  let targetY;
  let maxY;
  let speed;

  function updateVisibility() {
    button.hidden = !active || reducedMotion.matches || atEnd();
  }

  function updateScrollBounds() {
    maxY = scrollLimit();
    speed = Math.min(65, Math.max(45, window.innerHeight * .065));
    if (!playing) updateVisibility();
  }

  function setPlaying(value) {
    playing = value;
    document.documentElement.classList.toggle('is-auto-scrolling', value);
    button.classList.toggle('is-scrolling', value);
    label.textContent = value ? 'Tạm dừng cuộn' : 'Tự cuộn';
    updateVisibility();
  }

  function pause() {
    if (!playing) return;
    cancelAnimationFrame(frame);
    setPlaying(false);
  }

  function tick(now) {
    if (document.body.classList.contains('is-locked')) {
      pause();
      return;
    }
    const elapsed = Math.max(0, Math.min(32, now - previousTime));
    targetY = Math.min(maxY, targetY + speed * elapsed / 1000);
    window.scrollTo({ top: targetY, behavior: 'instant' });
    if (targetY === maxY) {
      pause();
      return;
    }
    previousTime = now;
    frame = requestAnimationFrame(tick);
  }

  function start() {
    if (!active || playing || reducedMotion.matches || document.hidden) return;
    updateScrollBounds();
    targetY = Math.max(0, page.scrollTop);
    if (maxY - targetY <= 1) return;
    previousTime = performance.now();
    setPlaying(true);
    frame = requestAnimationFrame(tick);
  }

  button.addEventListener('click', () => playing ? pause() : start());
  document.addEventListener('pointerdown', (event) => {
    if (!button.contains(event.target)) pause();
  }, { passive: true });
  document.addEventListener('wheel', pause, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.target !== button && ['Tab', ' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) pause();
  });
  document.addEventListener('focusin', (event) => {
    if (event.target !== button && event.target.matches('a, button, input, select, textarea, summary, iframe')) pause();
  });
  window.addEventListener('scroll', () => {
    if (playing) {
      // A scroll event can report a rounded or slightly delayed native position.
      if (Math.abs(page.scrollTop - Math.min(targetY, maxY)) > 3) pause();
    } else if (active) updateVisibility();
  }, { passive: true });
  window.addEventListener('resize', updateScrollBounds);
  if ('ResizeObserver' in window) new ResizeObserver(updateScrollBounds).observe(invitation);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) pause();
    updateVisibility();
  });

  return {
    pause,
    setActive(value, autoStart = false) {
      active = value;
      pause();
      updateVisibility();
      if (autoStart) start();
    }
  };
}

export function wireInvitation(invitation, { playMusic, reducedMotion }) {
  const sections = [...invitation.querySelectorAll('[data-anchor]')];
  const hero = invitation.querySelector('.hero');
  const gate = document.querySelector('.invitation-gate');
  const gateButton = gate.querySelector('[data-open-cover]');
  const autoScroll = wireAutoScroll(invitation, document.querySelector('#auto-scroll-toggle'), reducedMotion);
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
    autoScroll.setActive(false);
  }

  function finishOpening() {
    clearTimeout(openingTimer);
    state = 'opened';
    gate.hidden = true;
    gate.classList.remove('is-leaving');
  }

  function showInvitation(openedByGuest = false) {
    invitation.inert = false;
    document.body.classList.remove('is-gated');
    if (openedByGuest) hero.querySelector('h1').focus({ preventScroll: true });
    autoScroll.setActive(true, openedByGuest);
  }

  gateButton.addEventListener('click', () => {
    if (state !== 'closed') return;
    state = 'opening';
    playMusic?.();
    gate.inert = true;
    if (reducedMotion.matches) {
      showInvitation(true);
      finishOpening();
      return;
    }
    hero.classList.add('is-entering');
    gate.classList.add('is-leaving');
    showInvitation(true);
    openingTimer = window.setTimeout(finishOpening, 1200);
  });
  gate.addEventListener('animationend', (event) => {
    if (state === 'opening' && event.target === gate && event.animationName === 'gate-veil-away') finishOpening();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && state === 'opening') finishOpening();
  });

  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) target.classList.toggle('is-in-viewport', isIntersecting);
    });
    sections.forEach((section) => visibility.observe(section));
  }
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('is-paused', document.hidden));

  function sectionFromUrl() {
    const hash = location.hash.slice(1);
    return sections.find((section) => section.dataset.anchor === hash)
      || document.getElementById(hash)?.closest('[data-anchor]')
      || (new URLSearchParams(location.search).get('open') === '1' ? sections[1] : hero);
  }

  invitation.querySelector('#back-to-cover').addEventListener('click', () => {
    hero.scrollIntoView({ block: 'start', behavior: 'instant' });
    closeGate();
    gateButton.focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', () => {
    const destination = sectionFromUrl();
    autoScroll.pause();
    if (destination !== hero && state !== 'opened') {
      if (state === 'closed') showInvitation();
      finishOpening();
    }
    destination.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });

  const startingTarget = sectionFromUrl();
  if (startingTarget === hero) closeGate();
  else {
    showInvitation();
    finishOpening();
  }
  startingTarget.scrollIntoView({ block: 'start', behavior: 'instant' });
  wireScrollReveals(invitation, reducedMotion);
}
