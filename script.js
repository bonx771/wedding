import { wedding } from './config.js';
import { wireInvitation } from './pager.js';
import { createCoverflow, setCoverflowGeometry } from './album-coverflow.js?v=2';
import { connectGuestbook, createWishId } from './guestbook-store.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const formatDate = (value, options) => new Intl.DateTimeFormat(wedding.locale, { timeZone: wedding.timezone, ...options }).format(new Date(value));
const pad = (value) => String(value).padStart(2, '0');
const isDateOnly = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);
const receptions = [...(wedding.events.receptions ?? [wedding.events.reception])]
  .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const firstReception = receptions[0].at;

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

function whenNearViewport(element, start, margin = 260) {
  if (!('IntersectionObserver' in window)) {
    start();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    start();
  }, { rootMargin: `${margin}px 0px` });
  observer.observe(element);
}

function renderText() {
  document.title = wedding.groom.shortName + ' & ' + wedding.bride.shortName + ' — Thiệp cưới';
  $('meta[name="description"]').content = 'Thiệp cưới của ' + wedding.groom.fullName + ' và ' + wedding.bride.fullName;
  $$('[data-groom-name]').forEach((name) => { name.textContent = wedding.groom.shortName; });
  $$('[data-bride-name]').forEach((name) => { name.textContent = wedding.bride.shortName; });
  const dates = new Intl.DateTimeFormat(wedding.locale, {
    timeZone: wedding.timezone, day: 'numeric', month: 'long', year: 'numeric'
  });
  const firstDay = new Date(firstReception);
  const lastDay = new Date(receptions.at(-1).at);
  const openingDates = receptions.length === 1 ? dates.format(firstDay)
    : dates.formatRange?.(firstDay, lastDay) ?? `${dates.format(firstDay)} – ${dates.format(lastDay)}`;
  setText('#opening-date', openingDates);
  $$('[data-invitation-date]').forEach((date) => { date.textContent = openingDates; });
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
  $$('[data-cover-photo]').forEach((photo) => {
    setImageFallback(photo, photo.alt);
    photo.src = wedding.coverPhotos[photo.dataset.coverPhoto];
  });
  if (wedding.heroPhoto?.trim()) {
    const photo = $('#hero-photo');
    photo.addEventListener('load', () => { photo.hidden = false; }, { once: true });
    photo.src = wedding.heroPhoto.trim();
  }
  const closingPhoto = $('#thank-you-photo');
  setImageFallback(closingPhoto, closingPhoto.alt);
  closingPhoto.src = wedding.cover;
}

function wireVenue() {
  const choices = $$('[data-venue-choice]');
  const map = $('#venue-map');
  const directions = $('#directions-link');
  const pin = $('.venue-map-label .icon-pin');
  let selected;
  let mapSource;
  let pinMotion;

  function select(choice) {
    if (choice === selected) return;
    const changing = Boolean(selected);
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
    if (changing && !reducedMotion.matches) {
      pinMotion?.cancel();
      pinMotion = pin.animate?.([
        { translate: '0 -7px', opacity: .35 },
        { translate: '0 2px', opacity: 1, offset: .66 },
        { translate: '0 0', opacity: 1 }
      ], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
  }
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) pinMotion?.cancel(); });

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
  const dates = $('#reception-dates');
  dates.replaceChildren(...receptions.map((event) => {
    const block = makeDateBlock({ ...event, label: '' }, 'date-block--reception');
    block.dataset.reveal = 'event';
    const welcome = eventTime(event.welcomeAt);
    if (welcome) {
      const text = document.createElement('p');
      text.className = 'date-block__venue';
      text.textContent = 'Đón khách ' + welcome;
      block.append(text);
    }
    return block;
  }));
}

const cinematicEase = 'cubic-bezier(.22, 1, .36, 1)';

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
  const viewer = stage.closest('.gallery-viewer');
  const photos = wedding.gallery.map((item, index) => ({
    src: typeof item === 'string' ? item : item.src,
    alt: (typeof item === 'object' && item.alt) || 'Ảnh cưới ' + (index + 1),
    image: null
  }));
  const total = photos.length;
  const dialog = $('#gallery-dialog');
  const dialogShell = $('.dialog-shell', dialog);
  const lightboxImage = $('#lightbox-image');
  const lightboxPhoto = lightboxImage.parentElement;
  const lightboxThumbs = $('#lightbox-thumbnails');
  const previous = $('#lightbox-prev');
  const next = $('#lightbox-next');
  const canAnimate = typeof Element.prototype.animate === 'function';
  let displayed = -1;
  let lightboxRequest = 0;
  let flight = null;
  let crossfade = null;
  let closing = false;

  const coverflow = createCoverflow(viewer, photos, { options: wedding.albumOptions, reducedMotion, openPhoto });
  const thumbs = photos.map((photo, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Chọn ảnh ' + (index + 1));
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'lazy';
    if (!('IntersectionObserver' in window)) image.src = photo.src;
    button.append(image);
    button.addEventListener('click', () => selectLightbox(index));
    lightboxThumbs.append(button);
    return button;
  });
  if ('IntersectionObserver' in window) {
    const thumbObserver = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        $('img', target).src = photos[thumbs.indexOf(target)].src;
        thumbObserver.unobserve(target);
      }
    }, { root: lightboxThumbs, rootMargin: '0px 72px' });
    thumbs.forEach((thumb) => thumbObserver.observe(thumb));
  }

  function loadPhoto(index) {
    const photo = photos[coverflow.indexAt(index)];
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

  function updateLightboxSelection() {
    const index = coverflow.index;
    setText('#lightbox-count', (index + 1) + ' / ' + total);
    previous.disabled = coverflow.indexAt(index - 1) === index;
    next.disabled = coverflow.indexAt(index + 1) === index;
    lightboxThumbs.hidden = total < 2;
    thumbs.forEach((button, i) => {
      button.classList.toggle('is-active', i === index);
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function selectLightbox(index, direction = Math.sign(index - coverflow.index)) {
    if (closing || !dialog.open || coverflow.indexAt(index) === coverflow.index) return;
    clearFlight();
    coverflow.show(index);
    updateLightboxSelection();
    syncLightbox(direction);
  }

  function displayLightbox(index) {
    displayed = index;
    lightboxImage.classList.remove('image-fallback');
    lightboxImage.alt = photos[index].alt;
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
    const index = coverflow.index;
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

  function galleryPhotoRect(image = coverflow.activeCard.image) {
    const rect = photoRect(image.parentElement, image, false);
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

  function openPhoto(button, image) {
    const source = galleryPhotoRect(image);
    if (!openDialog(dialog, button)) return;
    coverflow.setLightboxOpen(true);
    updateLightboxSelection();
    syncLightbox();
    animateLightbox(source, photoRect(lightboxPhoto, image, true), image, false);
  }

  async function requestClose() {
    if (!dialog.open || closing) return;
    closing = true;
    lightboxRequest += 1;
    clearCrossfade();
    const origin = clearFlight() || photoRect(lightboxPhoto, lightboxImage, true);
    const destination = displayed === coverflow.index ? galleryPhotoRect() : null;
    dialog.classList.add('is-closing');
    await animateLightbox(origin, destination, lightboxImage, true);
    closeDialog(dialog);
    dialog.classList.remove('is-closing');
    closing = false;
    displayed = -1;
    coverflow.activeCard.button.focus({ preventScroll: true });
    coverflow.setLightboxOpen(false);
  }

  setImageFallback(lightboxImage, 'Ảnh trong album');
  previous.addEventListener('click', () => selectLightbox(coverflow.index - 1, -1));
  next.addEventListener('click', () => selectLightbox(coverflow.index + 1, 1));
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    selectLightbox(coverflow.index + direction, direction);
  });

  let lightboxDrag;
  lightboxPhoto.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    lightboxDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    lightboxPhoto.setPointerCapture(event.pointerId);
  });
  lightboxPhoto.addEventListener('pointerup', (event) => {
    if (event.pointerId !== lightboxDrag?.id) return;
    const dx = event.clientX - lightboxDrag.x;
    if (Math.abs(dx) > Math.max(45, Math.abs(event.clientY - lightboxDrag.y))) {
      const direction = dx < 0 ? 1 : -1;
      selectLightbox(coverflow.index + direction, direction);
    }
    lightboxDrag = null;
  });
  lightboxPhoto.addEventListener('lostpointercapture', () => { lightboxDrag = null; });
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    clearFlight();
    clearCrossfade();
  });

  return requestClose;
}

function renderCalendar() {
  const calendar = $('#calendar');
  const year = Number(formatDate(firstReception, { year: 'numeric' }));
  const month = Number(formatDate(firstReception, { month: 'numeric' })) - 1;
  setText('#calendar-title', 'Tháng ' + (month + 1) + ' · ' + year);
  const monthFormat = { month: 'numeric', year: 'numeric' };
  const calendarMonth = formatDate(firstReception, monthFormat);
  const daysInCalendar = (events) => events
    .filter(({ at }) => formatDate(at, monthFormat) === calendarMonth)
    .map(({ at }) => Number(formatDate(at, { day: 'numeric' })));
  const receptionDays = daysInCalendar(receptions);
  const ceremonyDays = daysInCalendar([wedding.events.brideCeremony, wedding.events.groomCeremony]);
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
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const heartOutline = 'M16 28C12.2 25.2 3.2 18.6 3.2 10.7 3.2 3.2 12.3 1.8 16 8.1 19.6 1.8 28.8 3.2 28.8 10.7 28.8 18.6 19.8 25.2 16 28Z';
  let markedCount = 0;
  for (let index = 0; index < mondayOffset; index += 1) {
    const empty = document.createElement('span');
    empty.className = 'calendar__day is-empty';
    days.append(empty);
  }
  for (let date = 1; date <= daysInMonth; date += 1) {
    const cell = document.createElement('span');
    cell.className = 'calendar__day';
    if (receptionDays.includes(date)) cell.classList.add('is-reception');
    if (ceremonyDays.includes(date)) cell.classList.add('is-ceremony');
    if (cell.classList.contains('is-reception') || cell.classList.contains('is-ceremony')) {
      const heart = document.createElementNS(svgNamespace, 'svg');
      heart.classList.add('calendar__heart');
      heart.setAttribute('viewBox', '0 0 32 32');
      heart.setAttribute('aria-hidden', 'true');
      heart.setAttribute('focusable', 'false');
      heart.style.setProperty('--heart-delay', `${220 + markedCount++ * 190}ms`);
      for (const part of ['fill', 'outline', 'ripple', 'ripple', 'ripple']) {
        const path = document.createElementNS(svgNamespace, 'path');
        path.classList.add(`calendar__heart-${part}`);
        path.setAttribute('d', heartOutline);
        path.setAttribute('pathLength', '1');
        heart.append(path);
      }
      cell.append(heart);
    }
    const number = document.createElement('span');
    number.textContent = date;
    cell.append(number);
    days.append(cell);
  }
  wrapper.append(week, days);
  calendar.replaceChildren(wrapper);
  $('#calendar-links').replaceChildren(...receptions.map(makeReceptionCalendarLink));
}

function makeReceptionCalendarLink({ at, end, venue, label }) {
  const start = new Date(at);
  let dates;
  if (isDateOnly(at)) {
    const nextDay = new Date(start);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    dates = at.replaceAll('-', '') + '/' + nextDay.toISOString().slice(0, 10).replaceAll('-', '');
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
  const link = document.createElement('a');
  link.className = 'calendar-link';
  link.href = 'https://calendar.google.com/calendar/render?' + params;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const icon = document.createElement('span');
  icon.className = 'icon-calendar';
  icon.setAttribute('aria-hidden', 'true');
  const date = formatDate(at, { day: '2-digit', month: '2-digit' });
  link.append(icon, 'Thêm vào lịch ' + date);
  return link;
}

function startCountdown() {
  const sessions = receptions.map(({ at }) => {
    const allDay = isDateOnly(at);
    return {
      allDay,
      target: Date.parse(allDay ? at + 'T00:00:00+07:00' : at),
      heading: 'Đếm ngược đến tiệc ' + formatDate(at, { day: '2-digit', month: '2-digit' })
    };
  });
  const countdown = $('#countdown');
  const panel = $('.countdown-panel');
  const heading = $('#countdown-label');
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
    const session = sessions.find(({ target }) => target > now);
    const seconds = session ? Math.ceil((session.target - now) / 1000) : 0;
    const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    values.forEach((value, index) => {
      const next = index ? pad(value) : String(value);
      if (numbers[index].textContent !== next) numbers[index].textContent = next;
    });
    if (session) {
      if (heading.textContent !== session.heading) heading.textContent = session.heading;
      return true;
    }
    const today = sessions.some(({ allDay, target }) => allDay && now < target + 86400000);
    panel.classList.add('is-past');
    setText('#countdown-label', today ? 'Hôm nay là ngày tiệc cưới' : 'Ngày vui đã diễn ra');
    setText('#countdown-message', today ? 'Cảm ơn bạn đã đến chung vui.' : 'Cảm ơn bạn đã cùng lưu giữ kỷ niệm này.');
    clearInterval(timer);
    return false;
  }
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
  const placements = [[12, 14, 11, -17, 1], [77, 8, 13, 14, 1], [7, 47, 9, -14, 1], [84, 45, 9, 16, 1], [14, 67, 12, 13, 3], [22, 76, 9, -12, 3], [71, 73, 11, -12, 3]];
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
  const firstInteraction = new AbortController();
  const syncToggle = () => {
    const active = !music.paused && !music.ended && !music.error;
    musicToggle.setAttribute('aria-pressed', String(active));
    musicToggle.title = active ? 'Tắt nhạc' : 'Bật nhạc';
  };
  const play = () => music.play().catch(syncToggle);
  const playAfterInteraction = (event) => {
    if (event.isTrusted && music.paused && !musicToggle.contains(event.target)) play();
  };
  for (const event of ['touchend', 'click']) {
    document.addEventListener(event, playAfterInteraction, { capture: true, passive: true, signal: firstInteraction.signal });
  }
  musicToggle.addEventListener('click', () => {
    firstInteraction.abort();
    if (music.paused) play();
    else music.pause();
  });
  for (const event of ['play', 'pause', 'ended', 'error']) music.addEventListener(event, syncToggle);
  music.addEventListener('playing', () => {
    firstInteraction.abort();
    musicToggle.classList.add('is-playing');
  });
  for (const event of ['waiting', 'pause', 'ended', 'error']) {
    music.addEventListener(event, () => musicToggle.classList.remove('is-playing'));
  }
  syncToggle();
  play();
}

function init() {
  wireAudio();
  renderText();
  renderCeremonies();
  wireVenue();
  let closeGallery;
  if (wedding.gallery.length) {
    const stage = $('#gallery-stage');
    setCoverflowGeometry(stage.closest('.gallery-viewer'), wedding.albumOptions);
    whenNearViewport(stage, () => { closeGallery = renderGallery(); }, wedding.albumOptions.preloadMargin);
  } else $('#gallery').hidden = true;
  renderCalendar();
  startCountdown();
  wireRsvp();
  wireGuestbook();
  renderGift();
  wireDialogs(() => closeGallery?.());
  wireInvitation(invitation, { reducedMotion });
}

init();
