const modulo = (value, total) => ((value % total) + total) % total;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, progress) => a.map((value, i) => value + (b[i] - value) * progress);

export function setCoverflowGeometry(viewer, options) {
  viewer.style.setProperty('--card-width', `clamp(${options.minWidth}px, ${options.widthRatio}cqw, ${options.maxWidth}px)`);
  viewer.style.setProperty('--card-ratio', String(options.aspectRatio));
  viewer.style.setProperty('--card-height-ratio', String(1 / options.aspectRatio));
  viewer.style.setProperty('--stage-padding', `${options.stagePadding}px`);
  viewer.style.setProperty('--coverflow-perspective', `${options.perspective}px`);
  viewer.style.setProperty('--coverflow-easing', `cubic-bezier(${options.easing.join(',')})`);
}

function getSlidePose(offset, poses) {
  const distance = Math.abs(offset);
  const last = poses.at(-1);
  const upper = poses.findIndex(([key], i) => i > 0 && key >= distance);
  if (upper < 0) return [last[1] * Math.sign(offset), last[2], -last[3] * Math.sign(offset), last[4], 0];
  const [from, x, z, angle, scale, opacity] = poses[upper - 1];
  const [to, nextX, nextZ, nextAngle, nextScale, nextOpacity] = poses[upper];
  const t = (distance - from) / (to - from);
  const curve = t * t * (3 - 2 * t);
  return [
    (x + (nextX - x) * t) * Math.sign(offset),
    z + (nextZ - z) * curve,
    -(angle + (nextAngle - angle) * t) * Math.sign(offset),
    scale + (nextScale - scale) * curve,
    opacity + (nextOpacity - opacity) * curve
  ];
}

// Evaluate the same cubic Bézier as CSS when a drag interrupts a running transition.
function easedProgress(progress, [x1, y1, x2, y2]) {
  const coordinate = (t, a, b) => ((1 - 3 * b + 3 * a) * t + 3 * (b - 2 * a)) * t * t + 3 * a * t;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 17; i++) {
    const middle = (low + high) / 2;
    if (coordinate(middle, x1, x2) < progress) low = middle;
    else high = middle;
  }
  return coordinate((low + high) / 2, y1, y2);
}

export function createCoverflow(viewer, photos, { options, reducedMotion, openPhoto }) {
  const viewport = viewer.querySelector('#gallery-stage');
  const scene = viewport.querySelector('.coverflow__scene');
  const prev = viewer.querySelector('#gallery-prev');
  const next = viewer.querySelector('#gallery-next');
  const counter = viewer.querySelector('#gallery-count');
  const play = viewer.querySelector('#gallery-autoplay');
  const progress = viewer.querySelector('.gallery-progress');
  const total = photos.length;
  const loop = options.loop !== false && total >= Math.ceil(options.poses.at(-1)[0] * 2 + 1);
  const indexAt = (position) => loop ? modulo(position, total) : clamp(position, 0, total - 1);
  const bound = (position) => loop ? position : indexAt(position);
  const offsetAt = (index, position) => loop ? modulo(index - position + total / 2, total) - total / 2 : index - position;
  const poseAt = (offset) => getSlidePose(offset, options.poses);
  const listeners = new AbortController();
  const on = (target, type, callback, settings) => target.addEventListener(type, callback, { ...settings, signal: listeners.signal });
  let state = 'idle';
  let settled = 0;
  let visual = 0;
  let selected = 0;
  let pendingNavigation;
  let motion;
  let prepareId = 0;
  let preparing = false;
  let resumePreparation;
  let drag;
  let dragFrame;
  let suppressClick = false;
  let autoplay = Boolean(options.autoplay) || window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  let hoverAllowed = true;
  let hovering = false;
  let hoverFirst = false;
  let inView = !('IntersectionObserver' in window);
  let introPlayed = false;
  let autoplayTimer;
  let holdUntil = 0;
  let cardWidth = options.minWidth;

  const cards = photos.map((photo, index) => {
    const button = document.createElement('button');
    button.className = 'coverflow__card';
    button.type = 'button';
    button.tabIndex = -1;
    const print = document.createElement('span');
    print.className = 'coverflow__print';
    const initialDistance = Math.abs(offsetAt(index, 0));
    if (initialDistance < 3) {
      button.classList.add('is-opening-print');
      print.style.setProperty('--print-delay', `${initialDistance * 75}ms`);
    }
    const image = document.createElement('img');
    image.alt = photo.alt;
    image.draggable = false;
    image.decoding = 'async';
    print.append(image);
    button.append(print);
    on(button, 'click', (event) => {
      if ((suppressClick && event.detail !== 0) || state === 'dragging') return;
      if (index === selected && state === 'idle' && visual === settled) openPhoto(button, image);
      else {
        const reference = motion?.to ?? Math.round(visual);
        navigate(reference + offsetAt(index, reference));
      }
    });
    scene.append(button);
    return { button, image, ready: false, visible: false };
  });

  function loadCard(position, priority = 'low') {
    const index = indexAt(position);
    const card = cards[index];
    if (priority === 'high' || !card.loaded) card.image.fetchPriority = priority;
    if (!card.loaded) {
      const image = card.image;
      const request = new Promise(resolve => {
        on(image, 'load', resolve, { once: true });
        on(image, 'error', resolve, { once: true });
      });
      image.src = photos[index].src;
      const decoded = image.decode ? image.decode().catch(() => request) : request;
      card.loaded = decoded.then(() => {
        if (!image.naturalWidth) image.hidden = true;
        card.ready = true;
      });
    }
    return card;
  }

  function preload(position) {
    for (const offset of [0, -1, 1]) loadCard(position + offset, 'high');
    for (let distance = 2; distance <= options.preloadRange; distance++) {
      loadCard(position - distance);
      loadCard(position + distance);
    }
  }

  function showCard(card, visible) {
    if (visible === card.visible) return;
    card.visible = visible;
    card.button.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) card.button.style.pointerEvents = 'none';
  }

  function paintCard(card, [x, z, angle, scale, opacity]) {
    const { style } = card.button;
    style.transform = `translate3d(${x * 100 - 50}%, -50%, ${z}px) rotateY(${angle}deg) scale(${scale})`;
    style.opacity = String(clamp(opacity, 0, 1));
    card.image.style.setProperty('--print-x', `${x * -1.85}%`);
    card.image.style.setProperty('--print-y', `${z * .004}%`);
  }

  function paintPosition(position, frozen, weight = 0) {
    cards.forEach((card, index) => {
      const offset = offsetAt(index, position);
      let pose = poseAt(offset);
      const correction = frozen?.get(index);
      if (correction && weight > 0) {
        pose = pose.map((value, i) => value + correction[i] * weight);
      }
      showCard(card, pose[4] > 0);
      if (card.visible) {
        paintCard(card, pose);
        card.button.style.pointerEvents = Math.abs(offset) < 2.5 ? 'auto' : 'none';
      }
    });
  }

  function updateButtons(position) {
    prev.disabled = !loop && position === 0;
    next.disabled = !loop && position === total - 1;
  }

  function commit(position) {
    settled = visual = bound(position);
    const index = indexAt(settled);
    const shiftFocus = index !== selected && cards[selected].button.matches(':focus-visible');
    selected = index;
    const count = `${index + 1} / ${total}`;
    if (counter.textContent !== count) counter.textContent = count;
    progress.style.setProperty('--album-progress', (index + 1) / total);
    cards.forEach(({ button }, i) => {
      const current = i === index;
      button.tabIndex = current ? 0 : -1;
      if (current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.setAttribute('aria-label', `${current ? 'Mở ảnh' : 'Chọn ảnh'} ${i + 1} trên ${total}`);
      button.style.zIndex = String(100 - Math.round(Math.abs(offsetAt(i, settled)) * 10));
    });
    updateButtons(settled);
    paintPosition(settled);
    if (shiftFocus) cards[index].button.focus({ preventScroll: true });
  }

  function autoplayEnabled() {
    return autoplay || (hoverAllowed && hovering);
  }

  function refreshAutoplay() {
    clearTimeout(autoplayTimer);
    const focused = document.activeElement;
    if (!autoplayEnabled() || total < 2 || !inView || document.hidden || reducedMotion.matches
        || state !== 'idle' || drag || preparing || pendingNavigation != null
        || (focused !== play && viewer.contains(focused) && focused.matches(':focus-visible'))) return;
    const delay = !autoplay && hoverFirst ? options.hoverDelay : options.autoplayDelay;
    autoplayTimer = setTimeout(() => {
      hoverFirst = false;
      if (!loop && settled === total - 1) {
        autoplay = false;
        hoverAllowed = false;
        syncAutoplay();
        return;
      }
      navigate(settled + 1, false);
    }, Math.max(delay, holdUntil - performance.now()));
  }

  function syncAutoplay() {
    const playing = autoplayEnabled() && !reducedMotion.matches;
    const label = playing ? 'Tạm dừng trình chiếu' : 'Tự động chuyển ảnh';
    play.hidden = total < 2 || reducedMotion.matches;
    play.classList.toggle('is-paused', !playing);
    play.setAttribute('aria-label', label);
    play.title = label;
    counter.setAttribute('aria-live', playing ? 'off' : 'polite');
    refreshAutoplay();
  }

  function clearMotion() {
    if (!motion) return;
    clearTimeout(motion.fallback);
    viewport.classList.remove('is-shifting', 'is-reversing');
    motion.anchor.button.classList.remove('is-arriving');
    motion.entries.forEach(({ card }) => card.button.classList.remove('is-transitioning'));
    motion = null;
  }

  function finishMotion() {
    const destination = motion.to;
    clearMotion();
    state = 'idle';
    commit(destination);
    runPending();
  }

  function freezeMotion() {
    if (!motion) return null;
    const { from, to, entries, anchor, duration, startedAt } = motion;
    const transition = anchor.button.getAnimations?.().find(item => item.transitionProperty === 'transform');
    const elapsed = transition?.currentTime ?? performance.now() - startedAt;
    const progress = easedProgress(clamp(elapsed / duration, 0, 1), options.easing);
    visual = from + (to - from) * progress;
    clearMotion();
    return new Map(entries.map(({ index, start, end }) => {
      const pose = mix(start, end, progress);
      const reference = poseAt(offsetAt(index, visual));
      return [index, pose.map((value, i) => value - reference[i])];
    }));
  }

  function beginMotion(to, duration, frozen, weight) {
    const from = visual;
    viewport.classList.remove('is-unfolding');
    if (reducedMotion.matches || document.hidden || Math.abs(to - from) < .002) {
      commit(to);
      runPending();
      return;
    }
    const entries = [];
    cards.forEach((card, index) => {
      let fromOffset = offsetAt(index, from);
      let toOffset = offsetAt(index, to);
      if (loop && Math.abs(toOffset - fromOffset) > total / 2) {
        // Change sides only while a card is offscreen.
        if (poseAt(fromOffset)[4] > 0) toOffset = fromOffset - (to - from);
        else fromOffset = toOffset + (to - from);
      }
      let start = poseAt(fromOffset);
      const correction = frozen?.get(index);
      if (correction && weight > 0) start = start.map((value, i) => value + correction[i] * weight);
      const end = poseAt(toOffset);
      const visible = start[4] > 0 || end[4] > 0;
      showCard(card, visible);
      if (!visible) return;
      paintCard(card, start);
      card.button.style.pointerEvents = Math.min(Math.abs(fromOffset), Math.abs(toOffset)) < 2.5 ? 'auto' : 'none';
      // Keep layer order steady during the transition. The 3D scene sorts by depth.
      card.button.style.zIndex = String(100 - Math.floor(Math.min(Math.abs(fromOffset), Math.abs(toOffset)) * 10));
      entries.push({ index, card, start, end });
    });

    const anchor = cards[indexAt(to)];
    viewport.style.setProperty('--coverflow-duration', `${duration}ms`);
    // Commit the starting styles once before assigning all destinations together.
    void getComputedStyle(anchor.button).transform;
    state = 'animating';
    motion = { from, to, entries, anchor, duration, startedAt: performance.now(), fallback: setTimeout(finishMotion, duration + 110) };
    if (indexAt(to) !== selected) {
      const direction = Math.sign(to - settled);
      viewport.style.setProperty('--gallery-direction', direction);
      viewport.classList.toggle('is-reversing', direction < 0);
      viewport.classList.add('is-shifting');
      anchor.button.classList.add('is-arriving');
    }
    entries.forEach(({ card, end }) => {
      card.button.classList.add('is-transitioning');
      paintCard(card, end);
    });
    refreshAutoplay();
  }

  function requestMotion(to, duration, frozen, weight = 0) {
    preload(Math.round(to));
    const id = ++prepareId;
    const target = loadCard(to, 'high');
    const begin = () => {
      if (id !== prepareId) return;
      if (drag) {
        resumePreparation = begin;
        return;
      }
      resumePreparation = undefined;
      preparing = false;
      if (state === 'idle') beginMotion(to, duration, frozen, weight);
    };
    if (target.ready || reducedMotion.matches) begin();
    else {
      preparing = true;
      target.loaded.then(begin);
      refreshAutoplay();
    }
  }

  function runPending() {
    if (state !== 'idle' || drag) return;
    if (resumePreparation) {
      resumePreparation();
      return;
    }
    if (preparing) return;
    if (pendingNavigation == null || pendingNavigation.position === settled) {
      pendingNavigation = null;
      refreshAutoplay();
      return;
    }
    const { position, duration } = pendingNavigation;
    const to = settled + Math.sign(position - settled);
    requestMotion(reducedMotion.matches ? position : to, duration);
  }

  function navigate(position, manual = true) {
    if (state === 'dragging' || state === 'lightbox-open' || state === 'destroyed') return;
    if (manual) holdUntil = performance.now() + options.interactionDelay;
    const origin = motion?.to ?? settled;
    const max = options.maxQueued;
    const target = bound(clamp(position, origin - max, origin + max));
    pendingNavigation = { position: target, duration: manual ? options.buttonDuration : options.autoplayDuration };
    updateButtons(target);
    if (state === 'idle' && preparing) {
      prepareId++;
      preparing = false;
      resumePreparation = undefined;
    }
    runPending();
  }

  const navigationPosition = () => pendingNavigation?.position ?? motion?.to ?? settled;

  function paintDrag() {
    dragFrame = 0;
    if (drag?.active && !reducedMotion.matches) paintPosition(visual, drag.frozen, drag.weight);
  }

  on(viewport, 'pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (total < 2) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, samples: [{ dx: 0, time: event.timeStamp }], active: false };
    refreshAutoplay();
  }, { passive: true });

  on(window, 'pointermove', (event) => {
    if (event.pointerId !== drag?.id) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      endDrag(event);
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const samples = drag.samples;
    samples.push({ dx, time: event.timeStamp });
    while (samples.length > 2 && samples[1].time < event.timeStamp - options.velocityWindow) samples.shift();
    if (!drag.active) {
      if (Math.abs(dy) >= options.directionThreshold && Math.abs(dy) >= Math.abs(dx)) {
        drag = null;
        if (state === 'idle') runPending();
        return;
      }
      if (Math.abs(dx) < options.directionThreshold || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
      drag.frozen = freezeMotion();
      pendingNavigation = null;
      preparing = false;
      resumePreparation = undefined;
      prepareId++;
      state = 'dragging';
      viewport.classList.remove('is-unfolding');
      drag.active = true;
      drag.origin = visual;
      drag.anchor = bound(Math.round(visual));
      drag.distance = cardWidth * .86 / options.dragSensitivity;
      drag.weight = 1;
      preload(drag.anchor);
      if (event.pointerType !== 'mouse') viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    const position = clamp(drag.origin - dx / drag.distance, drag.anchor - 1.12, drag.anchor + 1.12);
    const edge = bound(position);
    visual = edge + (position - edge) * .22;
    drag.weight = Math.max(0, 1 - Math.abs(visual - drag.origin) / .36);
    if (!dragFrame) dragFrame = requestAnimationFrame(paintDrag);
  }, { passive: true });

  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const { active, anchor, origin, distance, samples, frozen, weight } = drag;
    cancelAnimationFrame(dragFrame);
    if (active) paintDrag();
    else dragFrame = 0;
    drag = null;
    if (!active) {
      if (state === 'idle') runPending();
      return;
    }
    state = 'idle';
    suppressClick = true;
    viewport.classList.remove('is-dragging');
    const first = samples[0];
    const last = samples.at(-1);
    const travel = -last.dx / distance;
    const flick = event.timeStamp - last.time < options.velocityWindow
      ? (first.dx - last.dx) / Math.max(1, last.time - first.time) : 0;
    const direction = Math.sign(travel);
    const advance = event.type === 'pointerup' && (Math.abs(travel) >= options.swipeThreshold
      || (Math.abs(travel) > .055 && flick * direction >= options.velocityThreshold));
    // An interrupted transition may already have travelled across the halfway point.
    const destination = bound(advance ? (direction > 0 ? Math.floor(origin) + 1 : Math.ceil(origin) - 1) : anchor);
    const [min, max] = options.snapDuration;
    const duration = Math.round(clamp(min + Math.abs(destination - visual) * (max - min), min, max));
    holdUntil = performance.now() + options.interactionDelay;
    requestMotion(destination, duration, frozen, weight);
  }

  on(window, 'pointerup', endDrag);
  on(window, 'pointercancel', endDrag);
  on(window, 'blur', (event) => {
    if (drag) endDrag({ pointerId: drag.id, type: event.type, timeStamp: event.timeStamp });
  });
  on(viewport, 'lostpointercapture', (event) => {
    if (event.target === viewport) endDrag(event);
  });
  on(viewport, 'pointerleave', () => {
    if (!drag?.active && drag) {
      drag = null;
      if (state === 'idle') runPending();
    }
  });
  on(scene, 'transitionend', (event) => {
    if (event.propertyName === 'transform' && event.target === motion?.anchor.button) finishMotion();
  });

  on(prev, 'click', () => navigate(navigationPosition() - 1));
  on(next, 'click', () => navigate(navigationPosition() + 1));
  on(viewer, 'keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    navigate(navigationPosition() + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  on(viewer, 'focusin', refreshAutoplay);
  on(viewer, 'focusout', () => queueMicrotask(refreshAutoplay));
  on(viewer, 'pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = hoverFirst = true;
    if (!autoplay) syncAutoplay();
  });
  on(viewer, 'pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    if (!autoplay) syncAutoplay();
  });
  on(play, 'click', () => {
    const wasPlaying = autoplayEnabled();
    autoplay = hoverAllowed = !wasPlaying;
    holdUntil = 0;
    syncAutoplay();
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden && motion) {
      pendingNavigation = null;
      finishMotion();
    }
    refreshAutoplay();
  });
  on(reducedMotion, 'change', () => {
    if (reducedMotion.matches && motion) finishMotion();
    if (reducedMotion.matches) viewport.classList.remove('is-unfolding');
    syncAutoplay();
  });
  function revealAlbum() {
    if (!inView || introPlayed || !cards[0].ready) return;
    introPlayed = true;
    if (!reducedMotion.matches && state === 'idle' && settled === 0) viewport.classList.add('is-unfolding');
  }
  const visibility = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= options.visibleThreshold;
    revealAlbum();
    refreshAutoplay();
  }, { threshold: options.visibleThreshold }) : null;
  visibility?.observe(viewport);
  const fit = () => { cardWidth = clamp(viewport.clientWidth * options.widthRatio / 100, options.minWidth, options.maxWidth); };
  const resize = 'ResizeObserver' in window ? new ResizeObserver(fit) : null;
  if (resize) resize.observe(viewport);
  else on(window, 'resize', fit, { passive: true });

  on(window, 'pagehide', (event) => {
    if (event.persisted) return;
    state = 'destroyed';
    prepareId++;
    listeners.abort();
    visibility?.disconnect();
    resize?.disconnect();
    cancelAnimationFrame(dragFrame);
    clearTimeout(autoplayTimer);
    clearMotion();
  });

  preload(0);
  cards[0].loaded.then(revealAlbum);
  fit();
  commit(0);
  prev.hidden = next.hidden = total < 2;
  progress.hidden = total < 2;
  syncAutoplay();

  return {
    get index() { return selected; },
    get activeCard() { return cards[selected]; },
    indexAt,
    show(index) {
      prepareId++;
      preparing = false;
      resumePreparation = undefined;
      pendingNavigation = null;
      clearMotion();
      preload(index);
      commit(indexAt(index));
    },
    setLightboxOpen(open) {
      if (open) {
        viewport.classList.remove('is-unfolding');
        prepareId++;
        preparing = false;
        resumePreparation = undefined;
        pendingNavigation = null;
        updateButtons(settled);
      }
      state = open ? 'lightbox-open' : 'idle';
      holdUntil = performance.now() + options.interactionDelay;
      refreshAutoplay();
    }
  };
}
