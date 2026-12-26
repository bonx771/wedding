function wireScrollReveals(invitation, reducedMotion) {
  if (!('IntersectionObserver' in window)) return;

  const items = [...invitation.querySelectorAll('[data-reveal]')];
  const orderByRegion = new Map();
  for (const item of items) {
    if (item.matches('[aria-hidden="true"]')) continue;
    const region = item.closest('section, footer');
    const order = orderByRegion.get(region) || 0;
    item.style.setProperty('--reveal-delay', `${Math.min(3, order) * 120}ms`);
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
  }, { rootMargin: '0px 0px -16% 0px', threshold: .08 });
  const end = invitation.querySelector('.invitation-end');
  const endObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    // The last viewport cannot scroll far enough to clear the stricter reveal margin.
    const viewportHeight = document.documentElement.clientHeight;
    const visible = items.filter((item) => {
      if (item.classList.contains('is-revealed')) return false;
      const rect = item.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < viewportHeight;
    });
    visible.forEach(reveal);
  });

  let failed = false;
  function stopObserving() {
    observer.disconnect();
    endObserver.disconnect();
    invitation.classList.remove('has-scroll-reveals');
  }

  const syncMotion = () => {
    stopObserving();
    if (failed || reducedMotion.matches) return;
    for (const item of items) {
      if (!item.classList.contains('is-revealed')) observer.observe(item);
    }
    endObserver.observe(end);
    invitation.classList.add('has-scroll-reveals');
  };
  invitation.addEventListener('focusin', (event) => {
    const item = event.target.closest('[data-reveal]');
    if (item) reveal(item);
  });
  window.addEventListener('error', () => {
    failed = true;
    stopObserving();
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

function scatterGateParticles(field, count, spread, wax = false) {
  const particles = document.createDocumentFragment();
  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement('i');
    const angle = wax ? Math.PI * (1.04 + .92 * index / (count - 1)) : index / count * Math.PI * 2 - .18;
    const radius = spread * (.69 + (index * 7 % 11) * .037);
    piece.style.setProperty('--burst-x', `${Math.round(Math.cos(angle) * radius)}px`);
    piece.style.setProperty('--burst-y', `${Math.round(Math.sin(angle) * radius * 1.18)}px`);
    piece.style.setProperty('--burst-turn', `${index % 2 ? 142 : -171}deg`);
    piece.style.setProperty('--burst-delay', `${index * (wax ? 13 : 23) % 170}ms`);
    piece.style.setProperty('--burst-size', `${wax ? 4 + index % 4 : 9 + index * 7 % 12}px`);
    particles.append(piece);
  }
  field.replaceChildren(particles);
}

function wireAutoScroll(invitation, button, reducedMotion) {
  const label = button.querySelector('.auto-scroll-toggle__label');
  const page = document.scrollingElement;
  const scrollLimit = () => page.scrollHeight - page.clientHeight;
  const atEnd = () => scrollLimit() - page.scrollTop <= 1;
  let active = false;
  let playing = false;
  let pendingStart;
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

  function cancelPendingStart() {
    if (!pendingStart) return;
    clearTimeout(pendingStart.timer);
    pendingStart = undefined;
  }

  function pause() {
    cancelPendingStart();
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
    cancelPendingStart();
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
    if (pendingStart || !button.contains(event.target)) pause();
  }, { passive: true });
  document.addEventListener('wheel', pause, { passive: true });
  document.addEventListener('keydown', (event) => {
    if (pendingStart || (event.target !== button && ['Tab', ' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key))) pause();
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
    setActive(value, introAnimations) {
      active = value;
      pause();
      updateVisibility();
      if (!active || !introAnimations || reducedMotion.matches || document.hidden) return;
      const request = { timer: undefined };
      pendingStart = request;
      if (!introAnimations.length) {
        request.timer = window.setTimeout(start, 5000);
        return;
      }
      Promise.allSettled(introAnimations.map(animation => animation.finished)).then(() => {
        if (pendingStart === request) request.timer = window.setTimeout(start, 1500);
      });
    }
  };
}

export function wireInvitation(invitation, { reducedMotion }) {
  const sections = [...invitation.querySelectorAll('[data-anchor]')];
  const hero = invitation.querySelector('.hero');
  const gate = document.querySelector('.invitation-gate');
  const gateButton = gate.querySelector('[data-open-cover]');
  const flecks = gate.querySelector('.gate-flecks');
  const bloom = gate.querySelector('.gate-bloom');
  const gatePetals = gate.querySelector('.petal-field');
  const heroPetals = hero.querySelector('.petal-field');
  const autoScroll = wireAutoScroll(invitation, document.querySelector('#auto-scroll-toggle'), reducedMotion);
  let state = 'opened';
  let openingTimer;
  let flapTimer;
  let bloomTimer;

  function clearOpening() {
    clearTimeout(openingTimer);
    clearTimeout(flapTimer);
    clearTimeout(bloomTimer);
    gate.classList.remove('is-leaving', 'is-flap-raised');
    flecks.replaceChildren();
    bloom.replaceChildren();
  }

  function closeGate() {
    clearOpening();
    state = 'closed';
    gate.hidden = false;
    gate.inert = false;
    hero.classList.remove('is-entering');
    heroPetals.replaceChildren();
    if (!gatePetals.childElementCount) fillPetalField(gatePetals, 15);
    invitation.inert = true;
    document.body.classList.add('is-gated');
    autoScroll.setActive(false);
  }

  function finishOpening() {
    state = 'opened';
    gate.hidden = true;
    clearOpening();
    gatePetals.replaceChildren();
    if (!heroPetals.childElementCount) fillPetalField(heroPetals, 7);
  }

  function showInvitation(openedByGuest = false) {
    invitation.inert = false;
    document.body.classList.remove('is-gated');
    if (openedByGuest) hero.querySelector('h1').focus({ preventScroll: true });
    let introAnimations;
    if (openedByGuest && !reducedMotion.matches) {
      // Ambient petal motion repeats indefinitely and must not delay auto-scroll.
      introAnimations = [...(gate.getAnimations?.() ?? []), ...(hero.getAnimations?.({ subtree: true }) ?? [])]
        .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    }
    autoScroll.setActive(true, introAnimations);
  }

  window.addEventListener('error', () => {
    if (state !== 'opened') {
      showInvitation();
      finishOpening();
    }
  });

  gateButton.addEventListener('click', () => {
    if (state !== 'closed') return;
    state = 'opening';
    gate.inert = true;
    if (reducedMotion.matches) {
      showInvitation(true);
      finishOpening();
      return;
    }
    hero.classList.add('is-entering');
    gatePetals.replaceChildren();
    scatterGateParticles(flecks, 6, 72, true);
    gate.classList.add('is-leaving');
    showInvitation(true);
    flapTimer = window.setTimeout(() => gate.classList.add('is-flap-raised'), 600);
    bloomTimer = window.setTimeout(() => scatterGateParticles(bloom, 24, Math.min(255, gate.clientWidth * .49)), 1700);
    openingTimer = window.setTimeout(finishOpening, 2950);
  });
  gate.addEventListener('animationend', (event) => {
    if (event.animationName === 'gate-fleck' || event.animationName === 'gate-bloom-flight') event.target.remove();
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
    visibility.observe(invitation.querySelector('.calendar-paper'));
    visibility.observe(invitation.querySelector('.gift-display'));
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
