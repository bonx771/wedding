const poses = [
  { distance: 0, x: 0, z: 0, angle: 0, scale: 1, opacity: 1 },
  { distance: 1, x: .79, z: -100, angle: 39, scale: .95, opacity: .85 },
  { distance: 2, x: 1.31, z: -201, angle: 55, scale: .87, opacity: .54 },
  { distance: 3, x: 1.88, z: -322, angle: 64, scale: .79, opacity: .15 },
  { distance: 3.5, x: 2.12, z: -397, angle: 68, scale: .75, opacity: 0 }
];
const visibleDistance = poses.at(-1).distance;
// The closed-form solution uses stiffness 196 and critical damping 28.
const springRate = 14;
const modulo = (value, total) => ((value % total) + total) % total;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, ratio) => a + (b - a) * ratio;

export function createCoverflow(viewer, photos, { options = {}, reducedMotion, openPhoto }) {
  const viewport = viewer.querySelector('#gallery-stage');
  const scene = viewport.querySelector('.coverflow__scene');
  const prev = viewer.querySelector('#gallery-prev');
  const next = viewer.querySelector('#gallery-next');
  const counter = viewer.querySelector('#gallery-count');
  const autoplayButton = viewer.querySelector('#gallery-autoplay');
  const total = photos.length;
  const loop = options.loop !== false && total >= 8;
  const interval = clamp(Number(options.interval) || 4000, 3500, 4500);
  const indexAt = (value) => loop ? modulo(value, total) : clamp(value, 0, total - 1);
  let cardWidth = 124;
  let phase = 0;
  let targetPhase = 0;
  let velocity = 0;
  let frame = 0;
  let previousTime;
  let current = 0;
  let drag;
  let suppressClick = false;
  let autoplay = Boolean(options.autoplay);
  let hoverMode = 'outside';
  let timer;
  let holdUntil = 0;
  let inView = !('IntersectionObserver' in window);
  let lightboxOpen = false;

  function offsetAt(index, position) {
    const offset = index - position;
    return loop ? modulo(offset + total / 2, total) - total / 2 : offset;
  }

  const cards = photos.map((photo, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coverflow__card';
    button.tabIndex = -1;
    const image = document.createElement('img');
    image.alt = photo.alt;
    image.decoding = 'async';
    image.draggable = false;
    image.addEventListener('error', () => { image.hidden = true; });
    button.append(image);
    button.addEventListener('click', (event) => {
      if (suppressClick && event.detail !== 0) return;
      if (index === current && phase === targetPhase && !frame && !drag) openPhoto(button, image);
      else moveTo(Math.round(phase + offsetAt(index, phase)));
    });
    scene.append(button);
    return { button, image, visible: false };
  });

  function loadCard(position, priority = 'low') {
    const index = indexAt(position);
    const { image } = cards[index];
    if (priority === 'high' || !image.hasAttribute('src')) image.fetchPriority = priority;
    if (!image.hasAttribute('src')) image.src = photos[index].src;
  }

  function prepare(from, to = from) {
    const center = Math.round(to);
    loadCard(center, 'high');
    loadCard(center - 1, 'high');
    loadCard(center + 1, 'high');
    for (let step = Math.floor(Math.min(from, to)) - 3; step <= Math.ceil(Math.max(from, to)) + 3; step += 1) {
      loadCard(step);
    }
  }

  function paint() {
    cards.forEach((card, index) => {
      const offset = offsetAt(index, phase);
      const distance = Math.abs(offset);
      const { button } = card;
      const visible = distance < visibleDistance;
      if (card.visible !== visible) {
        card.visible = visible;
        button.style.visibility = visible ? 'visible' : 'hidden';
      }
      if (!visible) return;

      const upper = poses.findIndex((pose, i) => i > 0 && distance <= pose.distance);
      const a = poses[upper - 1];
      const b = poses[upper];
      const ratio = (distance - a.distance) / (b.distance - a.distance);
      const side = Math.sign(offset);
      const x = side * cardWidth * lerp(a.x, b.x, ratio);
      const z = lerp(a.z, b.z, ratio);
      const angle = -side * lerp(a.angle, b.angle, ratio);
      const scale = lerp(a.scale, b.scale, ratio);
      button.style.transform = `translate(-50%, -50%) translate3d(${x}px, 0, ${z}px) rotateY(${angle}deg) scale(${scale})`;
      button.style.opacity = String(lerp(a.opacity, b.opacity, ratio));
      button.style.zIndex = String(500 - Math.round(distance * 100));
      button.style.pointerEvents = distance < 2.5 ? 'auto' : 'none';
    });
  }

  function updateSelection(index) {
    const shiftFocus = index !== current && cards[current].button.matches(':focus-visible');
    current = index;
    const count = `${index + 1} / ${total}`;
    if (counter.textContent !== count) counter.textContent = count;
    cards.forEach(({ button }, i) => {
      const selected = i === index;
      button.tabIndex = selected ? 0 : -1;
      if (selected) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.setAttribute('aria-label', `${selected ? 'Mở ảnh' : 'Chọn ảnh'} ${i + 1} trên ${total}`);
    });
    prev.disabled = !loop && index === 0;
    next.disabled = !loop && index === total - 1;
    if (shiftFocus) cards[index].button.focus({ preventScroll: true });
  }

  function autoplayEnabled() {
    return autoplay || hoverMode === 'starting' || hoverMode === 'playing';
  }

  function pauseAutoplay() {
    autoplay = false;
    if (hoverMode !== 'outside') hoverMode = 'paused';
  }

  function refreshAutoplay() {
    clearTimeout(timer);
    const focused = document.activeElement;
    if (!autoplayEnabled() || total < 2 || !inView || document.hidden || reducedMotion.matches || drag || frame || lightboxOpen
        || (focused !== autoplayButton && viewer.contains(focused) && focused.matches(':focus-visible'))) return;
    const delay = !autoplay && hoverMode === 'starting' ? 850 : interval;
    timer = window.setTimeout(() => {
      if (!loop && current === total - 1) {
        pauseAutoplay();
        syncAutoplay();
      } else {
        if (hoverMode === 'starting') hoverMode = 'playing';
        moveTo(current + 1, false);
      }
    }, Math.max(delay, holdUntil - performance.now()));
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    phase = targetPhase = indexAt(targetPhase);
    previousTime = undefined;
    velocity = 0;
    paint();
    updateSelection(phase);
    refreshAutoplay();
  }

  function tick(time) {
    frame = 0;
    if (drag?.active) {
      paint();
      return;
    }
    const dt = Math.min(1 / 30, Math.max(0, (time - (previousTime ?? time)) / 1000));
    previousTime = time;
    const displacement = phase - targetPhase;
    const slope = velocity + springRate * displacement;
    const decay = Math.exp(-springRate * dt);
    const remaining = (displacement + slope * dt) * decay;
    velocity = (velocity - springRate * slope * dt) * decay;
    phase = targetPhase + remaining;
    if (displacement * remaining < 0 || (Math.abs(remaining) < .0025 && Math.abs(velocity) < .024)) finish();
    else {
      paint();
      requestFrame();
    }
  }

  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function moveTo(position, manual = true, releaseVelocity = velocity) {
    if (drag?.active) return;
    const center = Math.round(phase);
    const queued = clamp(position, center - 3, center + 3);
    targetPhase = loop ? queued : indexAt(queued);
    prev.disabled = !loop && targetPhase === 0;
    next.disabled = !loop && targetPhase === total - 1;
    if (manual) holdUntil = performance.now() + 6500;
    prepare(phase, targetPhase);
    if (reducedMotion.matches || document.hidden || phase === targetPhase) finish();
    else {
      velocity = clamp(releaseVelocity, -5, 5);
      requestFrame();
      refreshAutoplay();
    }
  }

  viewport.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (total < 2) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, samples: [{ dx: 0, time: event.timeStamp }], active: false };
    refreshAutoplay();
  }, { passive: true });

  viewport.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const samples = drag.samples;
    samples.push({ dx, time: event.timeStamp });
    while (samples.length > 2 && samples[1].time < event.timeStamp - 85) samples.shift();
    if (!drag.active) {
      const dy = event.clientY - drag.y;
      if (Math.abs(dy) >= 9 && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        refreshAutoplay();
        return;
      }
      if (Math.abs(dx) < 9) return;
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
      drag.active = true;
      drag.origin = phase;
      drag.anchor = Math.round(phase);
      drag.distance = cardWidth * .86;
      velocity = 0;
      prepare(drag.anchor - 1, drag.anchor + 1);
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    if (reducedMotion.matches) return;
    const position = clamp(drag.origin - dx / drag.distance, drag.anchor - 1.1, drag.anchor + 1.1);
    const edge = clamp(position, 0, total - 1);
    phase = loop ? position : edge + (position - edge) * .22;
    requestFrame();
  }, { passive: true });

  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const { active, anchor, distance, samples } = drag;
    drag = null;
    if (!active) {
      refreshAutoplay();
      return;
    }
    suppressClick = true;
    viewport.classList.remove('is-dragging');
    const first = samples[0];
    const last = samples.at(-1);
    const travel = -last.dx / distance;
    const flick = event.timeStamp - last.time < 95 ? (first.dx - last.dx) / Math.max(1, last.time - first.time) : 0;
    const direction = Math.sign(travel);
    const commit = event.type === 'pointerup' && (Math.abs(travel) >= .3
      || (Math.abs(travel) >= .07 && flick * direction >= .45));
    const destination = anchor + (commit ? direction : 0);
    moveTo(destination, true, commit ? flick * 1000 / distance : 0);
  }
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('lostpointercapture', (event) => {
    if (event.target === viewport) endDrag(event);
  });
  viewport.addEventListener('pointerleave', () => {
    if (drag && !drag.active) {
      drag = null;
      refreshAutoplay();
    }
  });

  prev.addEventListener('click', () => moveTo(targetPhase - 1));
  next.addEventListener('click', () => moveTo(targetPhase + 1));
  viewer.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    moveTo(targetPhase + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  viewer.addEventListener('focusin', refreshAutoplay);
  viewer.addEventListener('focusout', () => queueMicrotask(refreshAutoplay));
  viewer.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hoverMode = 'starting';
    if (!autoplay) syncAutoplay();
  });
  viewer.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hoverMode = 'outside';
    if (!autoplay) syncAutoplay();
  });

  function syncAutoplay() {
    const playing = autoplayEnabled();
    const label = playing ? 'Tạm dừng trình chiếu' : 'Tự động chuyển ảnh';
    autoplayButton.hidden = total < 2 || reducedMotion.matches;
    autoplayButton.classList.toggle('is-paused', !playing);
    autoplayButton.setAttribute('aria-label', label);
    autoplayButton.title = label;
    refreshAutoplay();
  }
  autoplayButton.addEventListener('click', () => {
    if (autoplayEnabled()) pauseAutoplay();
    else autoplay = true;
    holdUntil = 0;
    syncAutoplay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && frame && !drag) finish();
    else refreshAutoplay();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && frame && !drag) finish();
    syncAutoplay();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .45;
      refreshAutoplay();
    }, { threshold: .45 }).observe(viewport);
  }
  const fit = () => {
    cardWidth = clamp(viewport.clientWidth * .43, 124, 202);
    viewport.style.setProperty('--card-width', `${cardWidth}px`);
    paint();
  };
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(viewport);
  else window.addEventListener('resize', fit, { passive: true });

  prepare(0);
  fit();
  updateSelection(0);
  prev.hidden = next.hidden = total < 2;
  syncAutoplay();

  return {
    get index() { return current; },
    get activeCard() { return cards[current]; },
    indexAt,
    show(index) {
      targetPhase = indexAt(index);
      prepare(targetPhase);
      finish();
    },
    setLightboxOpen(open) {
      lightboxOpen = open;
      holdUntil = performance.now() + 6500;
      refreshAutoplay();
    }
  };
}
