const sceneSize = 1024;
const pageWidth = 420;
const pageHeight = 446;

// Page corners in the supplied photograph, clockwise from the top left.
// The two planes share a spine but have different perspective and outer edges.
const leftCorners = [[81, 519], [474, 478], [545, 898], [88, 978]];
const rightCorners = [[474, 478], [853, 452], [966, 852], [545, 898]];

// Keep the original white borders by replacing only the printed areas.
const tabletopPrints = {
  back: { width: 250, height: 150, corners: [[789, 252], [1027, 279], [1004, 429], [759, 354]] },
  middle: { width: 305, height: 175, corners: [[763, 367], [1060, 448], [977, 628], [688, 529]] },
  front: { width: 200, height: 286, corners: [[908, 625], [1105, 681], [1005, 988], [818, 904]] }
};
const middlePrintMask = [[763, 365], [1024, 450], [1024, 529], [978, 628], [724, 537], [712, 449]];
const frontPrintMask = [[908, 625], [1024, 666], [1024, 975], [818, 904]];

function projection(corners) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < .001) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / determinant;
  const h = (dx1 * dy3 - dx3 * dy1) / determinant;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}

function projectPoint([a, b, c, d, e, f, g, h], u, v) {
  const weight = g * u + h * v + 1;
  return [(a * u + b * v + c) / weight, (d * u + e * v + f) / weight];
}

function transformFor([a, b, c, d, e, f, g, h], width, height = pageHeight) {
  const matrix = [a / width, d / width, 0, g / width, b / height, e / height, 0, h / height, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${matrix.join(',')})`;
}

const leftPlane = projection(leftCorners);
const rightPlane = projection(rightCorners);

function liftedPoint(across, v, rise) {
  // Use the right-hand plane along the spine so every strip shares its hinge.
  const plane = across < 0 ? leftPlane : rightPlane;
  const u = plane === leftPlane ? across + 1 : across;
  const [x, y] = projectPoint(plane, u, v);
  const scale = 1 / (1 - rise * .12);
  return [512 + (x - 512) * scale - rise * 9, 520 + (y - 520) * scale - rise * (212 - 23 * v)];
}

export function fitAlbumBook(stage, book, left, right) {
  stage.style.setProperty('--scene-scale', String(stage.clientWidth / sceneSize));
  book.style.setProperty('--page-width', `${pageWidth}px`);
  book.style.setProperty('--page-height', `${pageHeight}px`);
  left.style.transform = transformFor(leftPlane, pageWidth);
  right.style.transform = transformFor(rightPlane, pageWidth);
}

export function positionTableArt(stage) {
  function place(element, width, height, corners) {
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    element.style.transform = transformFor(projection(corners), width, height);
  }

  for (const [position, { width, height, corners }] of Object.entries(tabletopPrints)) {
    const mount = stage.querySelector(`[data-table-photo="${position}"]`);
    const mask = position === 'middle' ? middlePrintMask : position === 'front' ? frontPrintMask : corners;
    mount.style.clipPath = `polygon(${mask.map(([x, y]) => `${x}px ${y}px`).join(',')})`;
    place(mount.querySelector('img'), width, height, corners);
  }
  place(stage.querySelector('.table-box-name'), 260, 45, [[251, 353], [501, 398], [500, 442], [250, 397]]);
  place(stage.querySelector('.table-box-monogram'), 58, 47, [[403, 216], [451, 223], [434, 271], [389, 262]]);
}

export function paintAlbumLeaf(book, strips, angleProgress) {
  const shadow = Math.sin(Math.PI * angleProgress);
  const bend = shadow * .82;
  const base = -Math.PI * angleProgress;
  const interval = 1 / strips.length;
  let x = 0;
  let lift = 0;
  let top = leftCorners[1];
  let bottom = leftCorners[2];
  for (const [index, { strip }] of strips.entries()) {
    const angle = base - bend * ((index + .5) * interval - .46);
    const advance = Math.cos(angle) * interval;
    const rise = -Math.sin(angle) * interval;
    x += advance;
    lift += rise;
    // Overlap the strip edges by a fraction of a pixel on small screens.
    const overlap = index === strips.length - 1 ? 0 : .047;
    const edgeX = x + advance * overlap;
    const edgeLift = lift + rise * overlap;
    const edgeTop = liftedPoint(edgeX, 0, edgeLift);
    const edgeBottom = liftedPoint(edgeX, 1, edgeLift);
    const area = (edgeTop[0] - top[0]) * (bottom[1] - top[1]) - (edgeTop[1] - top[1]) * (bottom[0] - top[0]);
    const plane = Math.abs(area) > 40 ? projection([top, edgeTop, edgeBottom, bottom]) : null;
    strip.style.visibility = plane ? 'visible' : 'hidden';
    if (plane) {
      strip.classList.toggle('is-back', area < 0);
      strip.style.transform = transformFor(plane, pageWidth * interval);
      strip.style.zIndex = String(Math.round(lift * 1000));
      strip.style.setProperty('--fold-shadow', String(Math.abs(Math.sin(angle)) * (.065 + .06 * index * interval)));
    }
    top = liftedPoint(x, 0, lift);
    bottom = liftedPoint(x, 1, lift);
  }
  book.style.setProperty('--left-shadow', String(shadow * angleProgress * .25));
  book.style.setProperty('--right-shadow', String(shadow * (1 - angleProgress) * .25));
}
