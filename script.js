import { wedding } from './config.js';
import { wireInvitation } from './pager.js';
import { fitAlbumBook, paintAlbumLeaf, positionTableArt } from './album-book.js';
import { connectGuestbook, createWishId } from './guestbook-store.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const formatDate = (value, options) => new Intl.DateTimeFormat(wedding.locale, { timeZone: wedding.timezone, ...options }).format(new Date(value));
const pad = (value) => String(value).padStart(2, '0');
const isDateOnly = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);

const invitation = $('#invitation');
const music = $('#music');
const musicToggle = $('#music-toggle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let dialogSession = null;

function eventTime(value) {
  if (!value || isDateOnly(value)) return '';
  if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return value;
  return Number.isFinite(Date.parse(value)) ? formatDate(value, { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
}

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value || '';
}

function setImageFallback(image, label) {
  image.onerror = () => {
    image.removeAttribute('src');
    image.classList.add('image-fallback');
    image.setAttribute('aria-label', label);
  };
}

function whenNearViewport(element, start) {
  if (!('IntersectionObserver' in window)) {
    start();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    start();
  }, { rootMargin: '260px 0px' });
  observer.observe(element);
}

function renderText() {
  document.title = wedding.groom.shortName + ' & ' + wedding.bride.shortName + ' — Thiệp cưới';
  $('meta[name="description"]').content = 'Thiệp cưới của ' + wedding.groom.fullName + ' và ' + wedding.bride.fullName;
  $$('[data-groom-name]').forEach((name) => { name.textContent = wedding.groom.shortName; });
  $$('[data-bride-name]').forEach((name) => { name.textContent = wedding.bride.shortName; });
  const openingDate = $('#opening-date');
  openingDate.dateTime = wedding.events.reception.at;
  openingDate.textContent = formatDate(wedding.events.reception.at, { day: 'numeric', month: 'long', year: 'numeric' });
  setText('[data-invitation-date]', openingDate.textContent);
  const initials = [wedding.groom, wedding.bride].map(({ shortName }) => shortName.split(/\s+/).at(-1)[0]);
  const seal = $('.gate-card__seal');
  seal.firstChild.textContent = initials[0];
  seal.lastChild.textContent = initials[1];
  for (const side of ['bride', 'groom']) {
    const family = wedding[side];
    const names = family.parents.map((name) => {
      const line = document.createElement('li');
      line.textContent = name;
      return line;
    });
    $('#' + side + '-parents').replaceChildren(...names);
    const addressParts = family.address.split(/,\s*/);
    const address = addressParts.map((part, index) => {
      const line = document.createElement('span');
      line.textContent = part + (index < addressParts.length - 1 ? ', ' : '');
      return line;
    });
    $('#' + side + '-address').replaceChildren(...address);
  }
  setText('#groom-full-name', wedding.groom.fullName);
  setText('#bride-full-name', wedding.bride.fullName);
  for (const [role, selector] of [['groom', '#hero-image'], ['bride', '#hero-secondary-image']]) {
    const portrait = $(selector);
    setImageFallback(portrait, portrait.alt);
    portrait.src = wedding.portraits?.[role] || wedding.gallery[wedding.portraitIndices?.[role]] || wedding.cover;
  }
  const closingPhoto = $('#thank-you-photo');
  setImageFallback(closingPhoto, closingPhoto.alt);
  closingPhoto.src = wedding.cover;
}

function wireVenue() {
  const choices = $$('[data-venue-choice]');
  const map = $('#venue-map');
  const directions = $('#directions-link');
  let selected;
  let mapSource;

  function select(choice) {
    if (choice === selected) return;
    selected = choice;
    const side = choice.dataset.venueChoice;
    const name = choice.textContent.trim();
    const { lat, lng } = wedding.location[side];
    const destination = `${lat},${lng}`;
    const mapParams = new URLSearchParams({ q: destination, z: '17', output: 'embed', hl: 'vi' });
    const directionsParams = new URLSearchParams({ api: '1', destination });
    choices.forEach((button) => button.setAttribute('aria-pressed', String(button === choice)));
    setText('#venue-map-label', name);
    setText('#venue-address', wedding[side].address);
    map.title = 'Bản đồ ' + name;
    mapSource = 'https://maps.google.com/maps?' + mapParams;
    if (map.hasAttribute('src')) map.src = mapSource;
    directions.href = 'https://www.google.com/maps/dir/?' + directionsParams;
    directions.setAttribute('aria-label', 'Chỉ đường đến ' + name + ' bằng Google Maps');
  }

  for (const choice of choices) {
    choice.addEventListener('click', () => select(choice));
    const shortcut = $(`[data-venue-shortcut="${choice.dataset.venueChoice}"]`);
    shortcut.addEventListener('click', () => select(choice));
  }
  function selectFromHash() {
    const choice = choices.find((button) => location.hash === '#' + button.id);
    if (choice) select(choice);
  }
  window.addEventListener('hashchange', selectFromHash);
  selectFromHash();
  if (!selected) select(choices[0]);
  whenNearViewport(map, () => { map.src = mapSource; });
}

function makeDateBlock(event, className = '') {
  const time = eventTime(event.at);
  const weekday = formatDate(event.at, { weekday: 'long' });
  const month = formatDate(event.at, { month: '2-digit' });
  const year = formatDate(event.at, { year: 'numeric' });
  const block = document.createElement('div');
  block.className = `date-block ${className}`.trim();
  block.dataset.reveal = '';
  block.innerHTML = `
    <p class="date-block__label"></p>
    <p class="date-block__venue"></p>
    <p class="date-block__time"></p>
    <div class="date-block__date" aria-label="Ngày sự kiện">
      <span class="date-block__day"></span>
      <div class="date-block__month-year">
        <span class="date-block__month"></span>
        <span class="date-block__year"></span>
      </div>
    </div>
    <p class="date-block__lunar"></p>`;
  $('.date-block__label', block).textContent = event.label;
  $('.date-block__time', block).textContent = time ? time + ' · ' + weekday : weekday;
  $('.date-block__month', block).textContent = `THÁNG ${month}`;
  $('.date-block__day', block).textContent = formatDate(event.at, { day: '2-digit' });
  $('.date-block__year', block).textContent = year;
  $('.date-block__lunar', block).textContent = event.lunar || '';
  $('.date-block__venue', block).textContent = event.venue || '';
  return block;
}

function renderCeremonies() {
  const list = $('#ceremony-list');
  list.replaceChildren();
  for (const [side, event, reveal] of [['bride', wedding.events.brideCeremony, 'left'], ['groom', wedding.events.groomCeremony, 'right']]) {
    const wrapper = document.createElement('article');
    wrapper.className = 'ceremony-item';
    const block = makeDateBlock(event);
    block.dataset.reveal = reveal;
    const choice = $(`[data-venue-choice="${side}"]`);
    const shortcut = document.createElement('a');
    shortcut.className = 'venue-shortcut';
    shortcut.dataset.venueShortcut = side;
    shortcut.href = '#' + choice.id;
    shortcut.textContent = 'Xem bản đồ ' + choice.textContent.trim();
    block.append(shortcut);
    wrapper.append(block);
    list.append(wrapper);
  }
  const dateBlock = makeDateBlock(wedding.events.reception, 'date-block--reception');
  dateBlock.id = 'reception-date-block';
  $('.date-block__label', dateBlock).textContent = isDateOnly(wedding.events.reception.at)
    ? 'Tiệc cưới sẽ diễn ra vào ngày'
    : 'Tiệc cưới sẽ diễn ra vào lúc';
  $('#reception-date-block').replaceWith(dateBlock);

  const reception = wedding.events.reception;
  const hours = $('#reception-hours');
  for (const [label, value] of [['Đón khách', reception.welcomeAt], ['Khai tiệc', reception.at]]) {
    const time = eventTime(value);
    if (!time) continue;
    const entry = document.createElement('div');
    const title = document.createElement('dt');
    const description = document.createElement('dd');
    title.textContent = label;
    description.textContent = time;
    entry.append(title, description);
    hours.append(entry);
  }
  hours.hidden = !hours.childElementCount;
}

const cinematicEase = 'cubic-bezier(.22, 1, .36, 1)';

function pageTurnEase(progress) {
  // Solve the CSS timing curve's x coordinate before evaluating y.
  if (progress <= 0 || progress >= 1) return progress;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i += 1) {
    const t = (low + high) / 2;
    const s = 1 - t;
    const x = 3 * s * s * t * .42 + 3 * s * t * t * .37 + t ** 3;
    if (x < progress) low = t;
    else high = t;
  }
  const t = (low + high) / 2;
  return 3 * (1 - t) * t * t + t ** 3;
}

function photoRect(element, image, contain) {
  const box = element.getBoundingClientRect();
  if (!box.width || !box.height || !image.complete || !image.naturalWidth) return null;
  if (!contain) return box;
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  return {
    left: box.left + (box.width - width) / 2,
    top: box.top + (box.height - height) / 2,
    width,
    height
  };
}

function renderGallery() {
  const stage = $('#gallery-stage');
  const book = $('.photo-book', stage);
  const leaf = $('.book-leaf', book);
  const leftPage = $('.book-page--left', book);
  const rightPage = $('.book-page--right', book);
  const photoButton = $('.book-photo', book);
  const bookImage = $('img', photoButton);
  const bookDate = $('.book-date', rightPage);
  const viewer = stage.closest('.gallery-viewer');
  const progressBar = $('.gallery-progress span', viewer);
  const dialog = $('#gallery-dialog');
  const dialogShell = $('.dialog-shell', dialog);
  const lightboxImage = $('#lightbox-image');
  const lightboxPhoto = lightboxImage.parentElement;
  const lightboxThumbs = $('#lightbox-thumbnails');
  const autoplay = $('#gallery-autoplay');
  const previousButton = $('#gallery-prev');
  const nextButton = $('#gallery-next');
  const total = wedding.gallery.length;
  if (!total) {
    viewer.hidden = true;
    return;
  }

  const autoDuration = 5500;
  const stripCount = 8;
  const canAnimate = typeof Element.prototype.animate === 'function';
  const wrap = (index) => ((index % total) + total) % total;
  const shortestDistance = (distance) => wrap(distance + total / 2) - total / 2;
  let current = 0;
  let frame = 0;
  let wakeTimer = 0;
  let turn = null;
  let move = null;
  let drag = null;
  let dragDirty = false;
  let suppressClick = false;
  let inView = !('IntersectionObserver' in window);
  let autoPaused = true;
  let holdUntil = 0;
  let elapsed = 0;
  let clock = null;
  let displayed = -1;
  let lightboxRequest = 0;
  let flight = null;
  let crossfade = null;
  let closing = false;

  for (const image of $$('.book-scene, .book-foreground-scene', stage)) image.src = wedding.albumScene;
  for (const [position, index] of Object.entries(wedding.albumTablePhotos)) {
    $(`[data-table-photo="${position}"] img`, stage).src = wedding.gallery[index];
  }
  const initials = [wedding.groom, wedding.bride].map(({ shortName }) => shortName.split(/\s+/).at(-1)[0]);
  $('.table-box-monogram', stage).textContent = initials.join(' & ');
  positionTableArt(stage);
  bookDate.dateTime = wedding.events.reception.at;
  bookDate.textContent = formatDate(bookDate.dateTime, { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', ' · ');
  const photos = wedding.gallery.map((src) => ({ src, image: null }));
  setImageFallback(bookImage, 'Ảnh trong album');
  bookImage.addEventListener('load', () => sizeInk(photoButton, bookImage));

  const strips = Array.from({ length: stripCount }, (_, index) => {
    const strip = document.createElement('div');
    strip.className = 'book-strip';
    const front = document.createElement('div');
    front.className = 'book-face';
    front.style.setProperty('--slice', index);
    const back = document.createElement('div');
    back.className = 'book-face book-face--back';
    back.style.setProperty('--slice', stripCount - index - 1);
    strip.append(front, back);
    leaf.append(strip);
    return { strip, front, back };
  });
  leaf.style.setProperty('--strips', stripCount);

  const thumbs = wedding.gallery.map((src, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    button.setAttribute('aria-label', 'Chọn ảnh ' + (index + 1));
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'lazy';
    setImageFallback(image, 'Ảnh thu nhỏ');
    if (!('IntersectionObserver' in window)) image.src = src;
    button.append(image);
    button.addEventListener('click', () => select(index));
    lightboxThumbs.append(button);
    return button;
  });

  function loadPhoto(index) {
    const photo = photos[wrap(index)];
    if (!photo.image) {
      photo.image = new Image();
      photo.image.decoding = 'async';
      photo.image.src = photo.src;
    }
    return photo.image;
  }

  function preloadNearby(index) {
    for (const offset of [-1, 0, 1]) loadPhoto(index + offset);
  }

  function sizeInk(mount, image) {
    const ratio = image?.naturalWidth / image?.naturalHeight;
    if (!Number.isFinite(ratio) || ratio <= 0) return;
    const width = Math.min(90, Math.max(72, ratio * 86));
    const height = Math.min(76, Math.max(61, width / ratio));
    mount.style.setProperty('--ink-width', `${width}%`);
    mount.style.setProperty('--ink-height', `${height}%`);
  }

  function showSpread(left) {
    if (bookImage.getAttribute('src') !== photos[left].src) {
      bookImage.classList.remove('image-fallback');
      bookImage.src = photos[left].src;
    }
    sizeInk(photoButton, photos[left].image);
    photoButton.setAttribute('aria-label', 'Mở ảnh lớn ' + (left + 1) + ' trên ' + total);
    $('.book-folio', leftPage).textContent = pad(left + 1);
  }

  function makePageArt(type, index) {
    const art = document.createElement('div');
    art.className = 'book-art book-art--' + type;
    if (type !== 'photo') {
      art.append($('.book-imprint', rightPage).cloneNode(true));
      return art;
    }
    const folio = document.createElement('span');
    folio.className = 'book-folio';
    folio.textContent = pad(index + 1);
    const mount = document.createElement('div');
    mount.className = 'book-photo-print';
    sizeInk(mount, photos[index].image);
    const image = document.createElement('img');
    image.alt = '';
    image.src = photos[index].src;
    mount.append(image);
    art.append(mount, folio);
    return art;
  }

  function paintLeaf(progress) {
    turn.progress = progress;
    const angleProgress = turn.direction > 0 ? progress : 1 - progress;
    paintAlbumLeaf(book, strips, angleProgress);
  }

  function startTurn(next, direction) {
    turn = { next, direction, progress: 0 };
    const front = makePageArt('title');
    const back = makePageArt('photo', direction > 0 ? next : current);
    for (const strip of strips) {
      strip.front.replaceChildren(front.cloneNode(true));
      strip.back.replaceChildren(back.cloneNode(true));
    }
    showSpread(direction > 0 ? current : next);
    book.classList.add('is-turning');
    leaf.hidden = false;
    paintLeaf(0);
  }

  function finishTurn(commit) {
    if (!turn) return;
    if (commit) current = turn.next;
    move = null;
    turn = null;
    leaf.hidden = true;
    book.classList.remove('is-turning');
    showSpread(current);
    updateSelection();
    refreshMotion();
  }

  function autoplayAllowed() {
    const focused = document.activeElement;
    return total > 1 && inView && !document.hidden && !reducedMotion.matches && !autoPaused
      && !drag && !turn && !dialogSession
      && (!viewer.contains(focused) || focused === autoplay || !focused.matches(':focus-visible'));
  }

  function paintProgress() {
    progressBar.style.transform = 'scaleX(' + Math.min(1, elapsed / autoDuration) + ')';
  }

  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function refreshMotion() {
    autoplay.hidden = reducedMotion.matches || total < 2;
    window.clearTimeout(wakeTimer);
    const now = performance.now();
    const allowed = autoplayAllowed();
    if (!allowed || now < holdUntil) clock = null;
    if (allowed && now < holdUntil) {
      wakeTimer = window.setTimeout(refreshMotion, holdUntil - now + 1);
    }
    if (inView && !document.hidden && (move || dragDirty || (allowed && now >= holdUntil))) requestFrame();
  }

  function tick(now) {
    frame = 0;
    if (!inView || document.hidden) return;
    if (dragDirty) renderDrag();
    if (move) {
      const progress = Math.max(0, Math.min(1, (now - move.start) / move.duration));
      paintLeaf(move.from + (move.end - move.from) * pageTurnEase(progress));
      if (progress === 1) finishTurn(move.end === 1);
    }
    const allowed = autoplayAllowed() && performance.now() >= holdUntil;
    if (allowed) {
      elapsed += clock === null ? 0 : now - clock;
      clock = now;
      if (elapsed >= autoDuration) select(current + 1, { manual: false, direction: 1 });
      else paintProgress();
    } else clock = null;
    if (move || dragDirty || allowed) requestFrame();
  }

  function settleTurn(commit, duration) {
    if (!turn) return;
    if (!inView || document.hidden || reducedMotion.matches) {
      finishTurn(commit);
      return;
    }
    move = { from: turn.progress, end: Number(commit), start: performance.now(), duration };
    requestFrame();
  }

  function resetClock(manual) {
    elapsed = 0;
    clock = null;
    if (manual) holdUntil = performance.now() + 8000;
    paintProgress();
  }

  function updateSelection() {
    const count = (current + 1) + ' / ' + total;
    setText('#gallery-count', count);
    setText('#lightbox-count', count);
    thumbs.forEach((button, i) => {
      const selected = i === current;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-current', String(selected));
    });
    previousButton.hidden = nextButton.hidden = total < 2;
    rightPage.disabled = total < 2;
  }

  function select(index, { manual = true, direction = Math.sign(shortestDistance(index - current)) } = {}) {
    if (closing || turn) return;
    const next = wrap(index);
    if (next === current) return;
    resetClock(manual);
    preloadNearby(next);
    if (dialog.open || reducedMotion.matches) {
      current = next;
      showSpread(current);
      updateSelection();
      if (dialog.open) syncLightbox(direction);
    } else {
      startTurn(next, direction);
      settleTurn(true, manual ? 820 : 920);
    }
    refreshMotion();
  }

  function displayLightbox(index) {
    displayed = index;
    lightboxImage.classList.remove('image-fallback');
    lightboxImage.alt = 'Ảnh cưới ' + (index + 1) + ' trên ' + total;
    lightboxImage.src = photos[index].src;
  }

  function clearCrossfade() {
    if (!crossfade) return;
    const { old, enter, exit } = crossfade;
    crossfade = null;
    old.remove();
    enter.cancel();
    exit.cancel();
  }

  async function syncLightbox(direction = 0) {
    const index = current;
    const request = ++lightboxRequest;
    const active = thumbs[index];
    lightboxThumbs.scrollLeft += active.getBoundingClientRect().left - lightboxThumbs.getBoundingClientRect().left
      - (lightboxThumbs.clientWidth - active.offsetWidth) / 2;
    preloadNearby(index);
    if (index === displayed) return;
    if (!direction || displayed < 0 || !canAnimate || reducedMotion.matches) {
      clearCrossfade();
      displayLightbox(index);
      return;
    }

    const next = loadPhoto(index);
    if (typeof next.decode === 'function') await next.decode().catch(() => {});
    if (request !== lightboxRequest || !dialog.open || closing) return;
    clearCrossfade();
    const old = lightboxImage.cloneNode(false);
    old.removeAttribute('id');
    old.alt = '';
    old.setAttribute('aria-hidden', 'true');
    lightboxPhoto.append(old);
    displayLightbox(index);
    const timing = { duration: 250, easing: cinematicEase, fill: 'both' };
    const enter = lightboxImage.animate([
      { opacity: 0, transform: 'translateX(' + direction * 14 + 'px)' },
      { opacity: 1, transform: 'translateX(0)' }
    ], timing);
    const exit = old.animate([
      { opacity: 1, transform: 'translateX(0)' },
      { opacity: 0, transform: 'translateX(' + direction * -11 + 'px)' }
    ], timing);
    crossfade = { old, enter, exit };
    exit.finished.then(() => {
      if (crossfade?.exit === exit) clearCrossfade();
    }, () => {});
  }

  function galleryPhotoRect() {
    const rect = photoRect(bookImage, bookImage, false);
    return rect && rect.top < window.innerHeight && rect.top + rect.height > 0 ? rect : null;
  }

  function clearFlight() {
    if (!flight) return null;
    const { image, animation } = flight;
    const bounds = image?.getBoundingClientRect() || null;
    flight = null;
    animation.cancel();
    image?.remove();
    lightboxPhoto.classList.remove('is-in-flight');
    return bounds;
  }

  function animateLightbox(from, to, image, leaving) {
    if (!canAnimate || reducedMotion.matches) return Promise.resolve();
    const timing = { duration: 270, easing: cinematicEase, fill: 'both' };
    let clone;
    let animation;
    if (from && to) {
      // The clone lives inside the top-layer dialog so the backdrop never covers it.
      clone = new Image();
      clone.src = image.currentSrc || image.src;
      clone.alt = '';
      clone.className = 'lightbox-flight';
      clone.style.left = to.left + 'px';
      clone.style.top = to.top + 'px';
      clone.style.width = to.width + 'px';
      clone.style.height = to.height + 'px';
      dialog.append(clone);
      lightboxPhoto.classList.add('is-in-flight');
      const transform = 'translate3d(' + (from.left - to.left) + 'px, ' + (from.top - to.top) + 'px, 0) '
        + 'scale(' + from.width / to.width + ', ' + from.height / to.height + ')';
      animation = clone.animate([
        { transform, borderRadius: '8px' },
        { transform: 'none', borderRadius: leaving ? '8px' : '4px' }
      ], timing);
    } else {
      animation = dialogShell.animate(
        leaving ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }],
        timing
      );
    }
    flight = { image: clone, animation };
    return animation.finished.then(() => {
      if (flight?.animation === animation) clearFlight();
    }, () => {});
  }

  setImageFallback(lightboxImage, 'Ảnh trong album');
  rightPage.addEventListener('click', (event) => {
    if (!suppressClick || event.detail === 0) select(current + 1, { direction: 1 });
  });
  photoButton.addEventListener('click', (event) => {
    if ((suppressClick && event.detail !== 0) || turn || dialog.open) return;
    const source = galleryPhotoRect();
    resetClock(true);
    if (!openDialog(dialog, photoButton)) return;
    syncLightbox();
    const destination = photoRect(lightboxPhoto, bookImage, true);
    animateLightbox(source, destination, bookImage, false);
    refreshMotion();
  });

  async function requestClose() {
    if (!dialog.open || closing) return;
    closing = true;
    lightboxRequest += 1;
    clearCrossfade();
    const origin = clearFlight() || photoRect(lightboxPhoto, lightboxImage, true);
    const destination = displayed === current ? galleryPhotoRect() : null;
    dialog.classList.add('is-closing');
    await animateLightbox(origin, destination, lightboxImage, true);
    closeDialog(dialog);
    dialog.classList.remove('is-closing');
    closing = false;
    displayed = -1;
    if (stage.contains(document.activeElement)) photoButton.focus({ preventScroll: true });
    refreshMotion();
  }

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (turn || total < 2 || !event.target.closest('.book-page')) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0,
      lastTime: event.timeStamp, velocity: 0, active: false
    };
    refreshMotion();
  }, { passive: true });

  function renderDrag() {
    dragDirty = false;
    if (!drag?.active || !turn || reducedMotion.matches) return;
    paintLeaf(Math.max(0, Math.min(.97, -drag.dx * drag.direction / drag.width)));
  }

  stage.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = drag.velocity * .45 + (dx - drag.dx) / elapsed * .55;
    drag.dx = dx;
    drag.lastTime = event.timeStamp;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        refreshMotion();
        return;
      }
      if (Math.abs(dx) < 8) return;
      const direction = dx < 0 ? 1 : -1;
      stage.setPointerCapture(event.pointerId);
      drag.active = true;
      drag.direction = direction;
      drag.width = stage.clientWidth * .42;
      if (!reducedMotion.matches) {
        const next = wrap(current + direction);
        preloadNearby(next);
        startTurn(next, direction);
      }
      stage.classList.add('is-dragging');
    }
    dragDirty = true;
    requestFrame();
  }, { passive: true });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { active, dx, direction, velocity, lastTime } = drag;
    const flick = event.timeStamp - lastTime < 85 ? velocity * 85 : 0;
    if (dragDirty) renderDrag();
    suppressClick = active;
    drag = null;
    stage.classList.remove('is-dragging');
    if (!active) {
      refreshMotion();
      return;
    }
    const travel = -(dx + flick) * direction;
    const commit = event.type === 'pointerup' && -dx * direction >= 32
      && travel >= Math.max(50, stage.clientWidth * .12);
    resetClock(true);
    if (turn) settleTurn(commit, commit ? 340 + (1 - turn.progress) * 200 : 390);
    else if (commit) select(current + direction, { direction });
    refreshMotion();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', (event) => {
    if (event.target === stage) endDrag(event);
  });
  stage.addEventListener('pointerleave', () => {
    if (drag && !drag.active) {
      drag = null;
      refreshMotion();
    }
  });

  for (const [selector, direction] of [['#gallery-prev', -1], ['#gallery-next', 1], ['#lightbox-prev', -1], ['#lightbox-next', 1]]) {
    $(selector).addEventListener('click', () => select(current + direction, { direction }));
  }

  let lightboxDrag;
  lightboxPhoto.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    lightboxDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    lightboxPhoto.setPointerCapture(event.pointerId);
  });
  lightboxPhoto.addEventListener('pointerup', (event) => {
    if (event.pointerId !== lightboxDrag?.id) return;
    const dx = event.clientX - lightboxDrag.x;
    if (Math.abs(dx) > Math.max(45, Math.abs(event.clientY - lightboxDrag.y))) select(current + (dx < 0 ? 1 : -1));
    lightboxDrag = null;
  });
  lightboxPhoto.addEventListener('lostpointercapture', () => { lightboxDrag = null; });

  const useArrows = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    select(current + direction, { direction });
  };
  viewer.addEventListener('keydown', useArrows);
  dialog.addEventListener('keydown', useArrows);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .48;
      if (entry.isIntersecting) preloadNearby(current);
      if (!inView && move) finishTurn(move.end === 1);
      refreshMotion();
    }, { threshold: [0, .48] }).observe(stage);

    const thumbObserver = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        $('img', target).src = photos[Number(target.dataset.index)].src;
        thumbObserver.unobserve(target);
      }
    }, { root: lightboxThumbs, rootMargin: '0px 72px' });
    thumbs.forEach((thumb) => thumbObserver.observe(thumb));
  } else preloadNearby(current);

  const fitScene = () => fitAlbumBook(stage, book, leftPage, rightPage);
  if ('ResizeObserver' in window) new ResizeObserver(fitScene).observe(stage);
  else window.addEventListener('resize', fitScene, { passive: true });

  const syncAutoplay = () => {
    const label = autoPaused ? 'Tự động lật trang' : 'Tạm dừng lật trang';
    autoplay.classList.toggle('is-paused', autoPaused);
    autoplay.setAttribute('aria-label', label);
    autoplay.title = label;
    if (reducedMotion.matches) {
      if (turn) finishTurn(move?.end === 1);
      clearFlight();
      clearCrossfade();
    }
    refreshMotion();
  };
  autoplay.addEventListener('click', () => {
    autoPaused = !autoPaused;
    syncAutoplay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && move) finishTurn(move.end === 1);
    refreshMotion();
  });
  viewer.addEventListener('focusin', refreshMotion);
  viewer.addEventListener('focusout', () => queueMicrotask(refreshMotion));
  reducedMotion.addEventListener('change', syncAutoplay);
  fitScene();
  showSpread(current);
  updateSelection();
  syncAutoplay();
  return requestClose;
}

function renderCalendar() {
  const calendar = $('#calendar');
  const reception = wedding.events.reception.at;
  const year = Number(formatDate(reception, { year: 'numeric' }));
  const month = Number(formatDate(reception, { month: 'numeric' })) - 1;
  const receptionDay = Number(formatDate(reception, { day: 'numeric' }));
  setText('#calendar-title', 'Tháng ' + (month + 1) + ' · ' + year);
  const ceremonyDays = [wedding.events.brideCeremony, wedding.events.groomCeremony]
    .filter(({ at }) => formatDate(at, { month: 'numeric', year: 'numeric' }) === formatDate(reception, { month: 'numeric', year: 'numeric' }))
    .map(({ at }) => Number(formatDate(at, { day: 'numeric' })));
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const mondayOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const wrapper = document.createElement('div');
  wrapper.className = 'calendar__inner';
  const week = document.createElement('div');
  week.className = 'calendar__week';
  ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].forEach((day) => {
    const item = document.createElement('span');
    item.textContent = day;
    week.append(item);
  });
  const days = document.createElement('div');
  days.className = 'calendar__days';
  for (let index = 0; index < mondayOffset; index += 1) {
    const empty = document.createElement('span');
    empty.className = 'calendar__day is-empty';
    days.append(empty);
  }
  for (let date = 1; date <= daysInMonth; date += 1) {
    const cell = document.createElement('span');
    cell.className = 'calendar__day';
    if (date === receptionDay) cell.classList.add('is-reception');
    if (ceremonyDays.includes(date)) cell.classList.add('is-ceremony');
    const number = document.createElement('span');
    number.textContent = date;
    cell.append(number);
    days.append(cell);
  }
  wrapper.append(week, days);
  calendar.replaceChildren(wrapper);
  const start = new Date(reception);
  const { end, venue, label } = wedding.events.reception;
  let dates;
  if (isDateOnly(reception)) {
    const nextDay = new Date(start);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    dates = reception.replaceAll('-', '') + '/' + nextDay.toISOString().slice(0, 10).replaceAll('-', '');
  } else {
    const toCalendarTime = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const eventEnd = new Date(end);
    dates = toCalendarTime(start) + '/' + toCalendarTime(eventEnd >= start ? eventEnd : start);
  }
  const couple = wedding.groom.shortName + ' & ' + wedding.bride.shortName;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: couple + ' — ' + label,
    dates,
    ctz: wedding.timezone,
    details: 'Thiệp cưới ' + couple
  });
  params.set('location', venue || wedding.groom.address);
  $('#calendar-link').href = `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function startCountdown() {
  const reception = wedding.events.reception.at;
  const allDay = isDateOnly(reception);
  const target = Date.parse(allDay ? reception + 'T00:00:00+07:00' : reception);
  const countdown = $('#countdown');
  const panel = $('.countdown-panel');
  const numbers = ['Ngày', 'Giờ', 'Phút', 'Giây'].map((label) => {
    const item = document.createElement('span');
    item.className = 'countdown__item';
    const value = document.createElement('b');
    value.className = 'countdown__value';
    const caption = document.createElement('small');
    caption.className = 'countdown__label';
    caption.textContent = label;
    item.append(value, caption);
    countdown.append(item);
    return value;
  });
  let timer;
  function update() {
    const now = Date.now();
    const diff = Math.max(0, target - now);
    const seconds = Math.floor(diff / 1000);
    const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    values.forEach((value, index) => {
      const next = index ? pad(value) : String(value);
      if (numbers[index].textContent !== next) numbers[index].textContent = next;
    });
    if (diff !== 0) return true;
    const today = allDay && now < target + 86400000;
    panel.classList.add('is-past');
    setText('#countdown-label', today ? 'Hôm nay là ngày tiệc cưới' : 'Ngày vui đã diễn ra');
    setText('#countdown-message', today ? 'Cảm ơn bạn đã đến chung vui.' : 'Cảm ơn bạn đã cùng lưu giữ kỷ niệm này.');
    clearInterval(timer);
    return false;
  }
  setText('#countdown-label', allDay ? 'Đếm ngược đến ngày tiệc' : 'Đếm ngược đến giờ tiệc');
  if (update()) timer = window.setInterval(update, 1000);
}

function getStored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function setStored(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

function wireRsvp() {
  const form = $('#rsvp-form');
  const status = $('#rsvp-status');
  const trigger = $('#rsvp-open');
  const dialog = $('#rsvp-dialog');
  trigger.addEventListener('click', () => openDialog(dialog, trigger));
  const saved = getStored(`${wedding.storage.key}:rsvp`, null);
  if (saved) {
    $('#rsvp-name').value = saved.name || '';
    form.elements.attendance.value = saved.attendance || '';
    status.textContent = 'Xác nhận của bạn đã được lưu trên trình duyệt này.';
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    status.className = 'form-status';
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const attendance = data.get('attendance');
    if (!name || name.length > 80 || !['attending', 'declined'].includes(attendance)) {
      status.className = 'form-status is-error';
      status.textContent = 'Vui lòng nhập tên và chọn một phương án tham dự.';
      return;
    }
    const savedOk = setStored(`${wedding.storage.key}:rsvp`, { name, attendance, timestamp: new Date().toISOString() });
    status.classList.toggle('is-error', !savedOk);
    status.textContent = savedOk ? 'Đã lưu xác nhận trên trình duyệt này. Cảm ơn bạn!' : 'Không thể lưu trên trình duyệt này. Bạn hãy thử lại sau.';
  });
}

function renderWishes(wishes, emptyMessage = 'Những lời chúc đầu tiên sẽ được lưu lại ở đây.') {
  const list = $('#wish-list');
  list.replaceChildren();
  if (!wishes.length) {
    const empty = document.createElement('p');
    empty.className = 'wish-empty';
    empty.textContent = emptyMessage;
    list.append(empty);
    return;
  }
  wishes.forEach((wish) => {
    const card = document.createElement('article');
    card.className = 'wish-card';
    const name = document.createElement('p');
    name.className = 'wish-card__name';
    name.textContent = wish.name;
    const time = document.createElement('p');
    time.className = 'wish-card__time';
    time.textContent = new Date(wish.timestamp).toLocaleString(wedding.locale);
    const message = document.createElement('p');
    message.className = 'wish-card__message';
    message.textContent = wish.message;
    card.append(name, time, message);
    list.append(card);
  });
}

function wireGuestbook() {
  const form = $('#guestbook-form');
  const status = $('#guestbook-status');
  const button = $('button[type="submit"]', form);
  const storageKey = `${wedding.storage.key}:wishes`;
  const { supabaseUrl, publishableKey } = wedding.guestbook;
  const useSharedStorage = Boolean(supabaseUrl.trim() || publishableKey.trim());
  let store;
  let sending = false;
  let pendingWish;
  let readVersion = 0;
  let lastList;

  function showStatus(message, error = false) {
    status.classList.toggle('is-error', error);
    status.textContent = message;
  }

  async function refreshWishes() {
    const version = ++readVersion;
    try {
      const wishes = await store.read();
      if (version !== readVersion) return;
      const currentList = JSON.stringify(wishes);
      if (lastList === currentList) return;
      lastList = currentList;
      renderWishes(wishes);
    } catch {
      if (version === readVersion && lastList === undefined) {
        renderWishes([], 'Chưa tải được lời chúc. Bạn hãy thử tải lại trang.');
      }
    }
  }

  $('#wish-suggest').addEventListener('click', () => {
    const index = Math.floor(Math.random() * wedding.suggestedWishes.length);
    $('#wish-message').value = wedding.suggestedWishes[index];
    $('#wish-message').focus();
  });

  if (useSharedStorage) {
    try {
      store = connectGuestbook(wedding.guestbook);
    } catch {
      showStatus('Sổ lưu bút chưa được kết nối.', true);
      button.disabled = true;
      form.addEventListener('submit', (event) => event.preventDefault());
      renderWishes([], 'Chưa tải được lời chúc.');
      return;
    }
    renderWishes([], 'Đang tải lời chúc…');
    whenNearViewport(form, () => {
      refreshWishes();
      window.addEventListener('focus', refreshWishes);
    });
  } else {
    renderWishes(getStored(storageKey, []).slice().reverse());
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const message = String(data.get('message') || '').trim();
    if (!name || name.length > 80 || !message || message.length > 500) {
      showStatus('Vui lòng nhập tên và lời chúc hợp lệ.', true);
      return;
    }

    if (!store) {
      const wishes = getStored(storageKey, []);
      wishes.push({ name, message, timestamp: new Date().toISOString() });
      if (!setStored(storageKey, wishes)) {
        showStatus('Không thể lưu lời chúc trên trình duyệt này.', true);
        return;
      }
      form.reset();
      showStatus('Đã lưu lời chúc trên trình duyệt này (bản thử nghiệm).');
      renderWishes(wishes.slice().reverse());
      return;
    }

    sending = true;
    button.disabled = true;
    showStatus('Đang gửi lời chúc…');
    try {
      if (pendingWish?.name !== name || pendingWish?.message !== message) {
        pendingWish = { id: createWishId(), name, message };
      }
      await store.write(pendingWish);
      pendingWish = null;
      const draft = new FormData(form);
      if (draft.get('name') === data.get('name') && draft.get('message') === data.get('message')) form.reset();
      showStatus('Đã gửi lời chúc. Cảm ơn bạn!');
      refreshWishes();
    } catch {
      showStatus('Chưa gửi được lời chúc. Bạn hãy bấm gửi lại.', true);
    } finally {
      sending = false;
      button.disabled = false;
    }
  });
}

function renderGift() {
  const minis = $('#gift-minis');
  const trigger = $('#gift-open');
  const dialog = $('#gift-dialog');
  const placements = [[12, 14, 11, -17, 1], [77, 8, 13, 14, 1], [7, 47, 9, -14, 1], [84, 45, 9, 16, 1], [16, 68, 12, 13, 3], [28, 77, 9, -12, 3], [71, 73, 11, -12, 3]];
  wedding.theme.giftMini.forEach((src, index) => {
    const [x, y, width, angle, layer] = placements[index % placements.length];
    const image = document.createElement('img');
    image.className = 'gift-mini';
    image.alt = '';
    image.loading = 'lazy';
    image.setAttribute('aria-hidden', 'true');
    image.style.setProperty('--gift-x', `${x}%`);
    image.style.setProperty('--gift-y', `${y}%`);
    image.style.setProperty('--gift-width', `${width}%`);
    image.style.setProperty('--gift-angle', `${angle}deg`);
    image.style.setProperty('--gift-layer', layer);
    image.onerror = () => image.remove();
    image.src = src;
    minis.append(image);
  });
  const { enabled, recipients = [{ ...wedding.gift, side: 'groom' }] } = wedding.gift;
  const cards = enabled ? recipients.filter(({ qr }) => qr).map(makeGiftCard) : [];
  if (!cards.length) {
    trigger.hidden = true;
    return;
  }
  $('#gift-dialog-content').append(...cards.map(({ card }) => card));
  trigger.addEventListener('click', () => {
    if (!openDialog(dialog, trigger)) return;
    dialog.scrollTop = 0;
    cards.forEach(({ show }) => show());
  });
}

function makeGiftCard({ side, qr, bank, account, preview, recipient = wedding[side].fullName }) {
  const role = side === 'bride' ? 'Cô dâu' : 'Chú rể';
  const card = document.createElement('article');
  card.className = 'gift-recipient';
  const heading = document.createElement('h3');
  heading.textContent = role;
  const details = document.createElement('dl');
  details.className = 'gift-details';
  for (const [label, value] of [['Người nhận', recipient], ['Ngân hàng', bank], ['Số tài khoản', account]]) {
    if (!value) continue;
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    details.append(row);
  }
  const status = document.createElement('p');
  status.className = 'gift-status';
  status.setAttribute('aria-live', 'polite');
  const frame = document.createElement('div');
  frame.className = 'gift-qr';
  const image = document.createElement('img');
  image.alt = 'Mã QR mừng cưới của ' + recipient;
  image.addEventListener('load', () => {
    frame.hidden = false;
    if (!preview || image.naturalWidth < preview.x + preview.width || image.naturalHeight < preview.y + preview.height) return;
    // The preview removes the exterior of the original screenshot while keeping the complete QR and its margins.
    frame.style.aspectRatio = `${preview.width} / ${preview.height}`;
    image.style.width = `${image.naturalWidth / preview.width * 100}%`;
    image.style.left = `${-preview.x / preview.width * 100}%`;
    image.style.top = `${-preview.y / preview.height * 100}%`;
    frame.classList.add('is-cropped');
  });
  image.addEventListener('error', () => {
    frame.hidden = true;
    status.textContent = 'Ảnh QR chưa tải được. Bạn thử mở lại hộp quà nhé.';
    image.removeAttribute('src');
  });
  frame.append(image);

  const actions = document.createElement('div');
  actions.className = 'gift-dialog-actions';
  if (account) {
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'button button--wine';
    copy.textContent = 'Sao chép số tài khoản';
    copy.setAttribute('aria-label', 'Sao chép số tài khoản của ' + recipient);
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(account);
        status.textContent = 'Đã sao chép số tài khoản.';
      } catch {
        const value = details.lastElementChild.lastElementChild;
        const range = document.createRange();
        range.selectNodeContents(value);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Giữ hoặc nhấn Ctrl+C để sao chép số tài khoản đã chọn.';
      }
    });
    actions.append(copy);
  }
  const download = document.createElement('a');
  download.className = 'button button--outline';
  download.href = qr;
  const filename = side === 'bride' ? 'qr-mung-cuoi-co-dau' : 'qr-mung-cuoi-chu-re';
  download.download = filename + (qr.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg');
  download.textContent = 'Lưu ảnh QR';
  download.setAttribute('aria-label', 'Lưu ảnh QR của ' + recipient);
  actions.append(download);
  card.append(heading, details, frame, actions, status);
  return {
    card,
    show() {
      status.textContent = '';
      if (!image.hasAttribute('src')) image.src = qr;
    }
  };
}

function openDialog(dialog, trigger = document.activeElement) {
  if (dialogSession) return false;
  dialogSession = { dialog, trigger, scroll: window.scrollY };
  document.body.classList.add('is-locked');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  $('.dialog-close', dialog)?.focus({ preventScroll: true });
  return true;
}

function restoreDialog(dialog) {
  if (dialogSession?.dialog !== dialog) return;
  const { trigger, scroll } = dialogSession;
  dialogSession = null;
  document.body.classList.remove('is-locked');
  window.scrollTo({ top: scroll, behavior: 'instant' });
  trigger?.focus({ preventScroll: true });
}

function closeDialog(dialog) {
  if (dialog.open && typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
  restoreDialog(dialog);
}

function wireDialogs(closeGallery) {
  $$('dialog').forEach((dialog) => {
    const close = dialog.id === 'gallery-dialog' && closeGallery ? closeGallery : () => closeDialog(dialog);
    $('.dialog-close', dialog).addEventListener('click', close);
    dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
    dialog.addEventListener('close', () => restoreDialog(dialog));
    dialog.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const focusable = $$('button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', dialog)
        .filter((element) => element.getClientRects().length);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  });
}

function wireAudio() {
  if (!wedding.audio.enabled || !wedding.audio.src) return;
  music.src = wedding.audio.src;
  musicToggle.hidden = false;
  const setState = (playing) => {
    musicToggle.setAttribute('aria-pressed', String(playing));
    musicToggle.setAttribute('aria-label', playing ? 'Tắt nhạc' : 'Bật nhạc');
    musicToggle.textContent = playing ? '♫' : '♩';
  };
  const play = async () => {
    try { await music.play(); } catch { setState(false); }
  };
  musicToggle.addEventListener('click', () => {
    if (music.paused) play();
    else music.pause();
  });
  music.addEventListener('play', () => setState(true));
  music.addEventListener('pause', () => setState(false));
  music.addEventListener('ended', () => setState(false));
  music.addEventListener('error', () => setState(false));
  setState(!music.paused);
  let opened = false;
  return () => {
    if (opened) return;
    opened = true;
    play();
  };
}

function init() {
  renderText();
  renderCeremonies();
  wireVenue();
  let closeGallery;
  whenNearViewport($('#gallery-stage'), () => { closeGallery = renderGallery(); });
  renderCalendar();
  startCountdown();
  wireRsvp();
  wireGuestbook();
  renderGift();
  wireDialogs(() => closeGallery?.());
  const playMusic = wireAudio();
  wireInvitation(invitation, { playMusic, reducedMotion });
}

init();
