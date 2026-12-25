/*
 * OMR worker for the supplied Vietnamese answer sheet.
 * Runs outside the UI thread. Geometry is based on the user's 2025 form.
 * The worker uses a perspective homography, local square anchors, per-bubble
 * ring snapping, illumination-normalized fill scoring and 3-state decisions.
 */
'use strict';

const FORM = { w: 1863, h: 2705, outW: 1100, outH: 1598 };
const SX = FORM.outW / FORM.w;
const SY = FORM.outH / FORM.h;
const LARGE_MARKERS = [
  [61.5, 73], [1796.5, 73],
  [61.5, 832.5], [1796.5, 832.5],
  [61.5, 2637.5], [1796.5, 2637.5]
];
const INTERNAL_ANCHORS = [
  [1588.5, 509], [1588.5, 781.5],
  [521, 956.5], [928.5, 956.5], [1337.5, 956.5],
  [521, 1443], [928.5, 1443], [1337.5, 1443],
  [521, 1513], [928.5, 1513], [1337.5, 1513],
  [521, 1799], [928.5, 1799], [1337.5, 1799],
  [405.5, 1834.5], [667.5, 1834.5], [1189.5, 1834.5], [1450.5, 1834.5],
  [405.5, 2571.5], [667.5, 2571.5], [928.5, 2571.5], [1189.5, 2571.5], [1450.5, 2571.5]
];
const ID_X = [1276, 1314, 1353, 1391, 1429, 1466, 1503, 1541];
const CODE_X = [1635, 1673, 1711, 1749];
const ID_Y = [264, 319, 373, 427, 482, 536, 591, 645, 699, 754];
const P1_X = [
  [214, 296, 378, 459], [622, 705, 787, 867],
  [1030, 1112, 1193, 1274], [1438, 1520, 1601, 1682]
];
const P1_Y = [1023, 1065, 1107, 1149, 1191, 1235, 1277, 1318, 1360, 1403];
const P2_X = [
  [214, 296], [378, 459], [623, 705], [787, 868],
  [1031, 1112], [1196, 1277], [1441, 1522], [1604, 1685]
];
const P2_Y = [1634, 1675, 1717, 1759];
const P3_X = [
  [201, 257, 314, 370], [463, 518, 574, 631],
  [723, 778, 835, 891], [983, 1041, 1097, 1154],
  [1246, 1301, 1359, 1415], [1507, 1562, 1619, 1675]
];
const P3_Y = [2097, 2139, 2183, 2227, 2270, 2311, 2355, 2397, 2441, 2486];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function median(a) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

function makeRotatedData(bitmap, angle, maxWidth) {
  const swap = angle === 90 || angle === 270;
  const rawW = swap ? bitmap.height : bitmap.width;
  const rawH = swap ? bitmap.width : bitmap.height;
  const scale = Math.min(1, maxWidth / rawW);
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.save();
  if (angle === 0) {
    ctx.drawImage(bitmap, 0, 0, w, h);
  } else if (angle === 90) {
    ctx.translate(w, 0); ctx.rotate(Math.PI / 2);
    ctx.drawImage(bitmap, 0, 0, h, w);
  } else if (angle === 180) {
    ctx.translate(w, h); ctx.rotate(Math.PI);
    ctx.drawImage(bitmap, 0, 0, w, h);
  } else {
    ctx.translate(0, h); ctx.rotate(-Math.PI / 2);
    ctx.drawImage(bitmap, 0, 0, h, w);
  }
  ctx.restore();
  return { canvas, image: ctx.getImageData(0, 0, w, h), w, h };
}

function grayscale(imageData) {
  const { data, width, height } = imageData;
  const g = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < g.length; p++, i += 4) {
    g[p] = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) | 0;
  }
  return g;
}

function connectedSquareComponents(gray, w, h, threshold, minSide, maxSide) {
  const n = w * h;
  const seen = new Uint8Array(n);
  const queue = new Int32Array(n); 
  const out = [];
  for (let start = 0; start < n; start++) {
    if (seen[start] || gray[start] >= threshold) continue;
    let head = 0, tail = 0;
    queue[tail++] = start; seen[start] = 1;
    let minX = w, minY = h, maxX = -1, maxY = -1, area = 0;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w, y = (idx / w) | 0;
      area++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      let ni;
      if (x > 0) { ni = idx - 1; if (!seen[ni] && gray[ni] < threshold) { seen[ni] = 1; if (tail < queue.length) queue[tail++] = ni; } }
      if (x + 1 < w) { ni = idx + 1; if (!seen[ni] && gray[ni] < threshold) { seen[ni] = 1; if (tail < queue.length) queue[tail++] = ni; } }
      if (y > 0) { ni = idx - w; if (!seen[ni] && gray[ni] < threshold) { seen[ni] = 1; if (tail < queue.length) queue[tail++] = ni; } }
      if (y + 1 < h) { ni = idx + w; if (!seen[ni] && gray[ni] < threshold) { seen[ni] = 1; if (tail < queue.length) queue[tail++] = ni; } }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (area > maxSide * maxSide * 2.5 || bw < minSide || bh < minSide || bw > maxSide || bh > maxSide) continue;
    const ratio = bw / bh;
    const density = area / (bw * bh);
    if (ratio < 0.74 || ratio > 1.28 || density < 0.68) continue;
    out.push({ x: minX + bw / 2, y: minY + bh / 2, w: bw, h: bh, area, density });
  }
  return out;
}

function clusterBySize(items) {
  const sorted = [...items].sort((a, b) => b.w - a.w);
  const clusters = [];
  for (const item of sorted) {
    let best = null, bestDiff = Infinity;
    for (const c of clusters) {
      const diff = Math.abs(item.w - c.mean);
      if (diff <= Math.max(3, c.mean * 0.23) && diff < bestDiff) { best = c; bestDiff = diff; }
    }
    if (!best) clusters.push({ items: [item], mean: item.w });
    else { best.items.push(item); best.mean = best.items.reduce((s, z) => s + z.w, 0) / best.items.length; }
  }
  return clusters.sort((a, b) => b.mean - a.mean);
}

function detectFiducials(imageData) {
  const g = grayscale(imageData), w = imageData.width, h = imageData.height;
  const components = connectedSquareComponents(g, w, h, 105, 6, Math.max(60, Math.round(w * 0.065)));
  const clusters = clusterBySize(components).filter(c => c.items.length >= 4);
  if (!clusters.length) return { gray: g, markers: [], components };
  // On this form, the eight outer fiducials are roughly twice the side of the inner anchors.
  // Select the largest coherent square-size cluster, not printed bubble rings or text.
  const best = clusters[0];
  const markers = best.items.slice(0, 12);
  return { gray: g, markers, components };
}

function orientationScore(markers, w, h) {
  if (markers.length < 4) return -100;
  const xs = markers.map(m => m.x), ys = markers.map(m => m.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = maxX - minX, sy = maxY - minY;
  if (sx < w * 0.20 || sy < h * 0.20) return -100;
  const ratio = sx / sy;
  const top = markers.filter(m => m.y < minY + sy * 0.14);
  const mid = markers.filter(m => m.y > minY + sy * 0.20 && m.y < minY + sy * 0.48);
  const bottom = markers.filter(m => m.y > minY + sy * 0.78);
  return 12 - Math.abs(ratio - 0.677) * 22
    - Math.abs(top.length - 3) * 3.2
    - Math.abs(mid.length - 3) * 2.1
    - Math.abs(bottom.length - 2) * 3.2
    + Math.min(markers.length, 8) * 0.5;
}

function chooseOrientation(bitmap, maxWidth, angles = [0, 90, 180, 270]) {
  let best = null;
  for (const angle of angles) {
    const item = makeRotatedData(bitmap, angle, maxWidth);
    const detected = detectFiducials(item.image);
    const score = orientationScore(detected.markers, item.w, item.h);
    if (!best || score > best.score) best = { ...item, ...detected, angle, score };
  }
  return best;
}

function solveLinear(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[maxRow][i])) maxRow = r;
    [A[i], A[maxRow]] = [A[maxRow], A[i]]; [b[i], b[maxRow]] = [b[maxRow], b[i]];
    const pivot = A[i][i];
    if (Math.abs(pivot) < 1e-9) throw new Error('Không giải được homography');
    for (let c = i; c < n; c++) A[i][c] /= pivot;
    b[i] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = A[r][i];
      if (!f) continue;
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  return b;
}

function homographyFromFour(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return solveLinear(A, b);
}

function getCornerMarkers(markers, w, h) {
  if (markers.length < 4) return null;
  const xs = markers.map(m => m.x), ys = markers.map(m => m.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanY = maxY - minY;
  const top = markers.filter(m => m.y < minY + spanY * 0.14);
  const bottom = markers.filter(m => m.y > minY + spanY * 0.78);
  if (top.length < 2 || bottom.length < 2) return null;
  const tl = top.reduce((a, b) => a.x < b.x ? a : b);
  const tr = top.reduce((a, b) => a.x > b.x ? a : b);
  const bl = bottom.reduce((a, b) => a.x < b.x ? a : b);
  const br = bottom.reduce((a, b) => a.x > b.x ? a : b);
  return [tl, tr, br, bl];
}

function getCameraGuideTargets(w, h) {
  // The target boxes are centred on the actual four outer black-marker
  // centres of the supplied sheet (not on the paper's outer edge).
  const ratio = FORM.w / FORM.h;
  const guideW = Math.min(w * 0.90, h * 0.90 * ratio);
  const guideH = guideW / ratio;
  const left = (w - guideW) / 2, top = (h - guideH) / 2;
  return [
    [61.5, 73], [1796.5, 73], [1796.5, 2637.5], [61.5, 2637.5]
  ].map(([x, y]) => ({ x: left + guideW * x / FORM.w, y: top + guideH * y / FORM.h }));
}

function matchCameraCorners(corners, w, h) {
  if (!corners) return [false, false, false, false];
  const targets = getCameraGuideTargets(w, h);
  const guideW = targets[1].x - targets[0].x;
  const guideH = targets[3].y - targets[0].y;
  const toleranceX = Math.max(13, guideW * 0.055);
  const toleranceY = Math.max(13, guideH * 0.04);
  return corners.map((corner, index) => {
    const target = targets[index];
    return Math.abs(corner.x - target.x) <= toleranceX
      && Math.abs(corner.y - target.y) <= toleranceY;
  });
}

function warpToTemplate(input, corners) {
  const outW = FORM.outW, outH = FORM.outH;
  const target = [
    [61.5 * SX, 73 * SY], [1796.5 * SX, 73 * SY],
    [1796.5 * SX, 2637.5 * SY], [61.5 * SX, 2637.5 * SY]
  ];
  const source = corners.map(c => [c.x, c.y]);
  const H = homographyFromFour(target, source);
  const src = input.data, inW = input.width, inH = input.height;
  const out = new ImageData(outW, outH);
  const dst = out.data;
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const den = H[6] * x + H[7] * y + 1;
      const sx = (H[0] * x + H[1] * y + H[2]) / den;
      const sy = (H[3] * x + H[4] * y + H[5]) / den;
      const di = (y * outW + x) * 4;
      if (sx < 0 || sy < 0 || sx >= inW - 1 || sy >= inH - 1) {
        dst[di] = dst[di + 1] = dst[di + 2] = 255; dst[di + 3] = 255; continue;
      }
      const x0 = sx | 0, y0 = sy | 0, dx = sx - x0, dy = sy - y0;
      const i00 = (y0 * inW + x0) * 4, i10 = i00 + 4, i01 = i00 + inW * 4, i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        const a = src[i00 + c] * (1 - dx) + src[i10 + c] * dx;
        const b = src[i01 + c] * (1 - dx) + src[i11 + c] * dx;
        dst[di + c] = a * (1 - dy) + b * dy;
      }
      dst[di + 3] = 255;
    }
  }
  return out;
}

function findLocalAnchorOffsets(warped) {
  const g = grayscale(warped);
  const comps = connectedSquareComponents(g, warped.width, warped.height, 105, 7, 23)
    .filter(c => c.w <= 20 && c.h <= 20);
  const offsets = [];
  for (const [nx, ny] of INTERNAL_ANCHORS) {
    const ex = nx * SX, ey = ny * SY;
    let best = null, bestD = Infinity;
    for (const c of comps) {
      const d = Math.hypot(c.x - ex, c.y - ey);
      if (d < bestD) { best = c; bestD = d; }
    }
    if (best && bestD <= 12) offsets.push({ x: ex, y: ey, dx: best.x - ex, dy: best.y - ey });
  }
  return { gray: g, offsets };
}

function localCorrection(x, y, offsets) {
  if (!offsets.length) return [0, 0];
  const nearest = offsets.map(o => ({ o, d2: (o.x - x) ** 2 + (o.y - y) ** 2 })).sort((a, b) => a.d2 - b.d2).slice(0, 4);
  let sx = 0, sy = 0, sw = 0;
  for (const item of nearest) {
    const w = 1 / (item.d2 + 100);
    sx += item.o.dx * w; sy += item.o.dy * w; sw += w;
  }
  return [clamp(sx / sw, -7, 7), clamp(sy / sw, -7, 7)];
}

function ringEdgeScore(gray, w, h, x, y, radius) {
  let total = 0, count = 0;
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10;
    const dx = Math.cos(a), dy = Math.sin(a);
    const x1 = Math.round(x + dx * (radius - 1.2)), y1 = Math.round(y + dy * (radius - 1.2));
    const x2 = Math.round(x + dx * (radius + 1.2)), y2 = Math.round(y + dy * (radius + 1.2));
    if (x1 < 1 || y1 < 1 || x2 >= w - 1 || y2 >= h - 1) continue;
    total += Math.abs(gray[y1 * w + x1] - gray[y2 * w + x2]); count++;
  }
  return count ? total / count : 0;
}

function measureBubble(gray, w, h, nativeX, nativeY, offsets) {
  const baseX = nativeX * SX, baseY = nativeY * SY;
  const [corrX, corrY] = localCorrection(baseX, baseY, offsets);
  const px = baseX + corrX, py = baseY + corrY;
  const radius = 8.7;
  let best = { x: px, y: py, edge: -1 };
  // Individual ring snapping is the final row/column drift correction.
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const edge = ringEdgeScore(gray, w, h, px + dx, py + dy, radius);
    if (edge > best.edge) best = { x: px + dx, y: py + dy, edge };
  }
  // Estimate local illumination from the annulus, rather than using one global threshold.
  const bgSamples = [];
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const x = Math.round(best.x + Math.cos(a) * 11.1), y = Math.round(best.y + Math.sin(a) * 11.1);
    if (x >= 0 && y >= 0 && x < w && y < h) bgSamples.push(gray[y * w + x]);
  }
  const bg = Math.max(90, median(bgSamples));
  let sum = 0, darkCount = 0, n = 0, variance = 0;
  const vals = [];
  const r = 5.8;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    if (dx * dx + dy * dy > r * r) continue;
    const x = Math.round(best.x + dx), y = Math.round(best.y + dy);
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const val = clamp((bg - gray[y * w + x]) / bg, 0, 1);
    vals.push(val); sum += val; n++;
    if (val > 0.20) darkCount++;
  }
  const mean = n ? sum / n : 0;
  for (const v of vals) variance += (v - mean) ** 2;
  const texture = n ? Math.sqrt(variance / n) : 0;
  const coverage = n ? darkCount / n : 0;
  // Soft score combines mean darkness and the share of dark pixels.
  const score = mean * 0.62 + coverage * 0.38;
  return { x: best.x, y: best.y, score, mean, coverage, texture, edge: best.edge };
}

function classifyChoice(scores) {
  const sorted = scores.map((s, i) => ({ ...s, i })).sort((a, b) => b.score - a.score);
  const first = sorted[0] || { score: 0, i: -1 };
  const second = sorted[1] || { score: 0, i: -1 };
  let status = 'EMPTY', selected = null;
  if (first.score >= 0.23 && second.score >= 0.20 && first.score - second.score < 0.13) {
    status = 'DOUBLE';
  } else if (first.score >= 0.23 && first.score - second.score >= 0.11) {
    selected = first.i;
    status = second.score >= 0.10 ? 'RESIDUE' : 'MARKED';
  } else if (first.score >= 0.11) {
    status = 'UNCERTAIN';
  }
  return { selected, status, top: first.score, second: second.score, margin: first.score - second.score };
}

function readDigitColumns(gray, w, h, xs, ys, offsets) {
  return xs.map(x => {
    const scores = ys.map(y => measureBubble(gray, w, h, x, y, offsets));
    const choice = classifyChoice(scores);
    return { value: choice.selected == null ? null : String(choice.selected), ...choice, bubbles: scores };
  });
}

function scoreSingleGroup(gray, w, h, xs, y, offsets) {
  const scores = xs.map(x => measureBubble(gray, w, h, x, y, offsets));
  return { ...classifyChoice(scores), bubbles: scores };
}

// Part III has four digit columns, but the last one or more columns may be
// intentionally blank. Only a blank inside the digit sequence is invalid.
function readShortAnswer(gray, w, h, xs, ys, offsets) {
  const digitColumns = readDigitColumns(gray, w, h, xs, ys, offsets);
  const sign = scoreSingleGroup(gray, w, h, [xs[0]], 2010, offsets);
  const decimal = scoreSingleGroup(gray, w, h, [xs[1], xs[2]], 2050, offsets);

  const uncertainColumn = digitColumns.some(d => d.status === 'DOUBLE' || d.status === 'UNCERTAIN');
  const selectedPositions = digitColumns
    .map((d, i) => d.value == null ? -1 : i)
    .filter(i => i >= 0);
  const lastSelected = selectedPositions.length ? Math.max(...selectedPositions) : -1;
  const hasDigitGap = lastSelected >= 0 && digitColumns
    .slice(0, lastSelected + 1).some(d => d.value == null);
  const hasAmbiguousSign = sign.status === 'DOUBLE' || sign.status === 'UNCERTAIN';
  const hasAmbiguousDecimal = decimal.status === 'DOUBLE' || decimal.status === 'UNCERTAIN';

  let answer = '';
  let invalidReason = '';
  if (uncertainColumn || hasAmbiguousSign || hasAmbiguousDecimal) {
    invalidReason = 'có cột chữ số, dấu âm hoặc dấu phẩy chưa rõ';
  } else if (hasDigitGap) {
    invalidReason = 'có cột chữ số bị bỏ trống ở giữa';
  } else if (lastSelected >= 0) {
    const digits = digitColumns.slice(0, lastSelected + 1).map(d => d.value).join('');
    const decimalPosition = decimal.selected == null ? null : decimal.selected === 0 ? 1 : 2;
    if (decimalPosition != null && digits.length <= decimalPosition) {
      invalidReason = 'vị trí dấu phẩy không phù hợp với số chữ số đã tô';
    } else {
      answer = decimalPosition == null
        ? digits
        : digits.slice(0, decimalPosition) + ',' + digits.slice(decimalPosition);
      if (sign.selected === 0) answer = '-' + answer;
    }
  } else if (sign.selected != null || decimal.selected != null) {
    invalidReason = 'đã tô dấu âm/dấu phẩy nhưng chưa tô chữ số';
  }

  const activeStatuses = lastSelected >= 0
    ? digitColumns.slice(0, lastSelected + 1).map(d => d.status)
    : [];
  const statusPool = [...activeStatuses, sign.status, decimal.status];
  let status = 'EMPTY';
  if (invalidReason) status = 'UNCERTAIN';
  else if (statusPool.includes('DOUBLE')) status = 'DOUBLE';
  else if (statusPool.includes('UNCERTAIN')) status = 'UNCERTAIN';
  else if (statusPool.includes('RESIDUE')) status = 'RESIDUE';
  else if (answer) status = 'MARKED';

  return {
    answer, status, invalidReason,
    digits: digitColumns.map(d => d.value),
    digitStatuses: digitColumns.map(d => d.status),
    signSelected: sign.selected != null,
    signStatus: sign.status,
    decimalSelected: decimal.selected,
    decimalStatus: decimal.status
  };
}

function analyzeBlur(gray, w, h) {
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 2; y < h - 2; y += 3) for (let x = 2; x < w - 2; x += 3) {
    const i = y * w + x;
    const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
    sum += lap; sum2 += lap * lap; n++;
  }
  const mean = sum / Math.max(1, n);
  return sum2 / Math.max(1, n) - mean * mean;
}

function qualityForBitmap(bitmap) {
  // Camera streams are often landscape even when the phone is held upright.
  // Choose the two rotations that can make the form portrait, then refine 0/90/180/270 during full scan.
  const angles = bitmap.width >= bitmap.height ? [90, 270] : [0, 180];
  const best = chooseOrientation(bitmap, 720, angles);
  const blur = analyzeBlur(best.gray, best.w, best.h);
  const corners = getCornerMarkers(best.markers, best.w, best.h);
  const orientedMatches = matchCameraCorners(corners, best.w, best.h);
  // Translate the matches back to the four visible corners of the camera
  // preview (the guide itself is not rotated with the worker image).
  // The preview is rotated to this detected orientation by the UI, so the
  // guide indicators use the same portrait-oriented corner order.
  const cornerMatches = orientedMatches;
  const matchedCornerCount = cornerMatches.filter(Boolean).length;
  const allCornersMatched = matchedCornerCount === 4;
  const enoughCornersMatched = matchedCornerCount >= 3;
  const markerCount = best.markers.length;
  const ratio = corners ? Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y)
    / Math.hypot(corners[3].x - corners[0].x, corners[3].y - corners[0].y) : 0;
  const ok = !!corners && enoughCornersMatched && markerCount >= 4 && best.score > 5 && blur > 16 && ratio > 0.48 && ratio < 0.88;
  return {
    ok, markerCount, sharpness: Math.round(blur), orientation: best.angle,
    cornerMatches, matchedCornerCount, allCornersMatched, enoughCornersMatched,
    reason: !corners ? 'Không nhận đủ mốc vuông ở mép phiếu'
      : !enoughCornersMatched ? `Canh ít nhất 3/4 ô vuông · hiện khớp ${matchedCornerCount}/4`
      : blur <= 16 ? 'Đã khớp ít nhất 3 góc nhưng ảnh chưa đủ nét, giữ máy chắc hơn'
      : markerCount < 4 ? 'Thiếu mốc đen để hiệu chỉnh, cần đặt trọn phiếu vào khung'
      : best.score <= 5 || ratio <= 0.48 || ratio >= 0.88 ? 'Phiếu chưa nằm đúng khung, hãy căn chỉnh lại'
      : `Đã khớp ${matchedCornerCount}/4 góc · phiếu sẵn sàng`
  };
}

function addWarning(warnings, message) {
  if (!warnings.includes(message)) warnings.push(message);
}

async function scanBitmap(bitmap) {
  const best = chooseOrientation(bitmap, 1400);
  const warnings = [];
  const corners = getCornerMarkers(best.markers, best.w, best.h);
  if (!corners || best.markers.length < 4 || best.score < 1) {
    addWarning(warnings, 'Không nhận diện đủ 4 mốc góc; cần chụp lại hoặc kiểm tra thủ công.');
    return { valid: false, warnings, markerCount: best.markers.length, orientation: best.angle, answers: null, overlayBlob: null, warpedBlob: null };
  }
  let warped;
  try { warped = warpToTemplate(best.image, corners); }
  catch (err) {
    addWarning(warnings, 'Không hiệu chỉnh được phối cảnh: ' + err.message);
    return { valid: false, warnings, markerCount: best.markers.length, orientation: best.angle, answers: null, overlayBlob: null, warpedBlob: null };
  }
  const { gray, offsets } = findLocalAnchorOffsets(warped);
  const w = warped.width, h = warped.height;
  if (offsets.length < 5) addWarning(warnings, 'Ít mốc neo nội bộ được nhận diện; độ tin cậy căn chỉnh cục bộ giảm.');

  const sbdDigits = readDigitColumns(gray, w, h, ID_X, ID_Y, offsets);
  const codeDigits = readDigitColumns(gray, w, h, CODE_X, ID_Y, offsets);
  const sbd = sbdDigits.map(d => d.value == null ? '?' : d.value).join('');
  const examCode = codeDigits.map(d => d.value == null ? '?' : d.value).join('');
  if (!/^[0-9]{8}$/.test(sbd) || sbdDigits.some(d => ['DOUBLE', 'UNCERTAIN'].includes(d.status))) addWarning(warnings, 'Số báo danh chưa đủ 8 số, có ô chưa đọc rõ hoặc tô nhiều đáp án.');
  if (!/^[0-9]{4}$/.test(examCode) || codeDigits.some(d => ['DOUBLE', 'UNCERTAIN'].includes(d.status))) addWarning(warnings, 'Mã đề chưa đủ 4 số, có ô chưa đọc rõ hoặc tô nhiều đáp án.');

  const p1 = [], p1Status = [];
  for (let q = 0; q < 40; q++) {
    const block = Math.floor(q / 10), row = q % 10;
    const g = scoreSingleGroup(gray, w, h, P1_X[block], P1_Y[row], offsets);
    p1.push(g.selected == null ? null : 'ABCD'[g.selected]);
    p1Status.push(g.status);
    if (g.status === 'RESIDUE') addWarning(warnings, `Phần I câu ${q + 1}: có dấu vết tẩy ở ô lựa chọn khác.`);
    if (g.status === 'DOUBLE' || g.status === 'UNCERTAIN') addWarning(warnings, `Phần I câu ${q + 1}: cần xác nhận lại lựa chọn.`);
  }

  const p2 = [], p2Status = [];
  for (let q = 0; q < 8; q++) {
    const rowAnswers = [], rowStates = [];
    for (let part = 0; part < 4; part++) {
      const g = scoreSingleGroup(gray, w, h, P2_X[q], P2_Y[part], offsets);
      rowAnswers.push(g.selected == null ? null : g.selected === 0);
      rowStates.push(g.status);
      if (g.status === 'RESIDUE') addWarning(warnings, `Phần II câu ${q + 1}${'abcd'[part]}: có dấu vết tẩy.`);
      if (g.status === 'DOUBLE' || g.status === 'UNCERTAIN') addWarning(warnings, `Phần II câu ${q + 1}${'abcd'[part]}: cần xác nhận Đúng/Sai.`);
    }
    p2.push(rowAnswers); p2Status.push(rowStates);
  }

  const p3 = [], p3Status = [], p3Meta = [];
  for (let q = 0; q < 6; q++) {
    const decoded = readShortAnswer(gray, w, h, P3_X[q], P3_Y, offsets);
    p3.push(decoded.answer);
    p3Status.push(decoded.status);
    p3Meta.push(decoded);
    if (decoded.status === 'RESIDUE') addWarning(warnings, `Phần III câu ${q + 1}: có dấu vết tẩy, cần rà soát.`);
    if (decoded.status === 'DOUBLE' || decoded.status === 'UNCERTAIN') {
      addWarning(warnings, `Phần III câu ${q + 1}: ${decoded.invalidReason || 'cần xác nhận đáp án ngắn.'}`);
    }
  }

  const answers = { sbd, examCode, p1, p1Status, p2, p2Status, p3, p3Status, p3Meta,
    idStates: { sbd: sbdDigits.map(d => d.status), code: codeDigits.map(d => d.status) },
    diagnostics: { markerCount: best.markers.length, localAnchors: offsets.length, orientation: best.angle, sharpness: Math.round(analyzeBlur(gray, w, h)) } };

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.putImageData(warped, 0, 0);
  const drawBubble = (x, y, color, r = 10) => {
    ctx.beginPath(); ctx.arc(x * SX, y * SY, r, 0, Math.PI * 2);
    ctx.strokeStyle = color; ctx.lineWidth = 2.3; ctx.stroke();
  };
  // Only the selected bubble is green; other alternatives stay neutral.
  const colorFor = status => status === 'RESIDUE' || status === 'UNCERTAIN' ? '#e58a18'
    : status === 'MARKED' ? '#aab5ae' : '#d74343';
  for (let col = 0; col < sbdDigits.length; col++) {
    for (let digit = 0; digit < 10; digit++) {
      const selected = sbdDigits[col].status === 'MARKED' && sbdDigits[col].value === String(digit);
      drawBubble(ID_X[col], ID_Y[digit], selected ? '#16834a' : colorFor(sbdDigits[col].status), 7.5);
    }
  }
  for (let col = 0; col < codeDigits.length; col++) {
    for (let digit = 0; digit < 10; digit++) {
      const selected = codeDigits[col].status === 'MARKED' && codeDigits[col].value === String(digit);
      drawBubble(CODE_X[col], ID_Y[digit], selected ? '#16834a' : colorFor(codeDigits[col].status), 7.5);
    }
  }
  for (let q = 0; q < 40; q++) {
    const b = Math.floor(q / 10), r = q % 10;
    for (let c = 0; c < 4; c++) drawBubble(P1_X[b][c], P1_Y[r], p1Status[q] === 'MARKED' && p1[q] === 'ABCD'[c] ? '#16834a' : colorFor(p1Status[q]), 10);
  }
  for (let q = 0; q < 8; q++) for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const st = p2Status[q][r];
    drawBubble(P2_X[q][c], P2_Y[r], p2[q][r] != null && (p2[q][r] === (c === 0)) ? '#16834a' : colorFor(st), 10);
  }
  for (let q = 0; q < 6; q++) {
    const meta = p3Meta[q];
    for (let c = 0; c < 4; c++) for (let r = 0; r < 10; r++) {
      const isChosen = meta?.digits?.[c] === String(r);
      const colStatus = meta?.digitStatuses?.[c] || 'EMPTY';
      drawBubble(P3_X[q][c], P3_Y[r], isChosen ? '#16834a' : colorFor(colStatus), 9.5);
    }
    drawBubble(P3_X[q][0], 2010, meta?.signSelected ? '#16834a' : colorFor(meta?.signStatus || 'EMPTY'), 9.5);
    for (let c = 0; c < 2; c++) {
      const chosen = meta?.decimalSelected === c;
      drawBubble(P3_X[q][c + 1], 2050, chosen ? '#16834a' : colorFor(meta?.decimalStatus || 'EMPTY'), 9.5);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(24, 12, 490, 42);
  ctx.fillStyle = '#122033'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`SBD: ${sbd}   Mã đề: ${examCode}`, 36, 40);
  const overlayBlob = await canvas.convertToBlob({ type: 'image/png' });
  const warpedCanvas = new OffscreenCanvas(w, h);
  warpedCanvas.getContext('2d').putImageData(warped, 0, 0);
  const warpedBlob = await warpedCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  return { valid: true, warnings, markerCount: best.markers.length, orientation: best.angle, answers, overlayBlob, warpedBlob };
}

self.onmessage = async (event) => {
  const { id, type, bitmap } = event.data || {};
  try {
    if (!bitmap) throw new Error('Thiếu dữ liệu ảnh');
    if (type === 'quality') {
      const result = qualityForBitmap(bitmap);
      bitmap.close?.();
      self.postMessage({ id, type, result });
    } else if (type === 'scan') {
      const result = await scanBitmap(bitmap);
      bitmap.close?.();
      self.postMessage({ id, type, result });
    } else {
      bitmap.close?.();
      throw new Error('Loại tác vụ không hợp lệ');
    }
  } catch (error) {
    bitmap?.close?.();
    self.postMessage({ id, type, error: error?.message || String(error) });
  }
};
