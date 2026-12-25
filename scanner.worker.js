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
// The supplied form has eight large outer fiducials: three along the top,
// three along the SBD/ID band, and two at the bottom. Use all of them for
// camera alignment and a multi-point homography (not only the four corners).
const LARGE_MARKERS = [
  [61.5, 73], [1235, 73], [1796.5, 73],
  [61.5, 832.5], [1227, 832.5], [1796.5, 832.5],
  [61.5, 2637.5], [1796.5, 2637.5]
];
// Internal black squares are grouped by the physical block they calibrate.
// The zone keeps a bubble close to the anchors of its own section and avoids
// borrowing an offset from a distant block.
const INTERNAL_ANCHORS = [
  [1588.5, 509, 'id'], [1588.5, 781.5, 'id'],
  [521, 956.5, 'p1'], [928.5, 956.5, 'p1'], [1337.5, 956.5, 'p1'],
  [521, 1443, 'p1'], [928.5, 1443, 'p1'], [1337.5, 1443, 'p1'],
  [521, 1513, 'p2'], [928.5, 1513, 'p2'], [1337.5, 1513, 'p2'],
  [521, 1799, 'p2'], [928.5, 1799, 'p2'], [1337.5, 1799, 'p2'],
  [405.5, 1834.5, 'p3'], [667.5, 1834.5, 'p3'], [1189.5, 1834.5, 'p3'], [1450.5, 1834.5, 'p3'],
  [405.5, 2571.5, 'p3'], [667.5, 2571.5, 'p3'], [928.5, 2571.5, 'p3'], [1189.5, 2571.5, 'p3'], [1450.5, 2571.5, 'p3']
];
const OUTER_FIDUCIALS = LARGE_MARKERS.map(([x, y], index) => ({
  index, x, y,
  corner: index === 0 ? 0 : index === 2 ? 1 : index === 7 ? 2 : index === 6 ? 3 : null
}));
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

function connectedSquareComponents(gray, w, h, threshold, minSide, maxSide, minRatio = 0.74, maxRatio = 1.28) {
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
    if (ratio < minRatio || ratio > maxRatio || density < 0.68) continue;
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
  // The outer black squares are larger than the small block anchors. A scale-
  // relative minimum separates them even when the phone image is downsized.
  const minOuterSide = Math.max(8, Math.round(w * 0.017));
  const components = connectedSquareComponents(g, w, h, 105, minOuterSide, Math.max(60, Math.round(w * 0.065)), 0.58, 1.58);
  const clusters = clusterBySize(components);
  if (!clusters.length) return { gray: g, markers: [], components };
  // Perspective makes the far-side fiducials smaller. Merge nearby size bands
  // instead of keeping only the largest band (which previously discarded the
  // opposite side of a tilted sheet). Inner anchors are normally < 62% of the
  // largest outer-marker side and are excluded.
  const largestMean = clusters[0].mean;
  const markerCandidates = clusters
    .filter(c => c.mean >= largestMean * 0.62)
    .flatMap(c => c.items)
    .sort((a, b) => b.w - a.w);
  const markers = markerCandidates.slice(0, 16);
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

function homographyFromMany(src, dst) {
  if (src.length !== dst.length || src.length < 4) throw new Error('Cần ít nhất 4 mốc tương ứng để nắn phiếu');
  const n = 8;
  const normal = Array.from({ length: n }, () => Array(n).fill(0));
  const rhs = Array(n).fill(0);
  for (let i = 0; i < src.length; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    const rows = [
      { a: [x, y, 1, 0, 0, 0, -u * x, -u * y], b: u },
      { a: [0, 0, 0, x, y, 1, -v * x, -v * y], b: v }
    ];
    for (const row of rows) {
      for (let r = 0; r < n; r++) {
        rhs[r] += row.a[r] * row.b;
        for (let c = 0; c < n; c++) normal[r][c] += row.a[r] * row.a[c];
      }
    }
  }
  // A very small diagonal term stabilizes the normal equations for phone
  // frames whose points are close to a perfect rectangle.
  for (let i = 0; i < n; i++) normal[i][i] += 1e-10;
  return solveLinear(normal, rhs);
}

function getOuterFiducialPairs(markers) {
  if (!markers || markers.length < 4) return [];
  const xs = markers.map(m => m.x), ys = markers.map(m => m.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = maxX - minX, spanY = maxY - minY;
  if (spanX < 20 || spanY < 20) return [];
  const target = OUTER_FIDUCIALS.map(f => ({
    ...f,
    u: (f.x - LARGE_MARKERS[0][0]) / (LARGE_MARKERS[2][0] - LARGE_MARKERS[0][0]),
    v: (f.y - LARGE_MARKERS[0][1]) / (LARGE_MARKERS[6][1] - LARGE_MARKERS[0][1])
  }));
  const edges = [];
  markers.forEach((m, markerIndex) => {
    const u = (m.x - minX) / spanX, v = (m.y - minY) / spanY;
    target.forEach(t => {
      const d = Math.hypot((u - t.u) * 0.82, v - t.v);
      edges.push({ markerIndex, target: t, distance: d, marker: m });
    });
  });
  edges.sort((a, b) => a.distance - b.distance);
  const usedMarkers = new Set(), usedTargets = new Set(), pairs = [];
  for (const edge of edges) {
    if (edge.distance > 0.18) break;
    if (usedMarkers.has(edge.markerIndex) || usedTargets.has(edge.target.index)) continue;
    usedMarkers.add(edge.markerIndex); usedTargets.add(edge.target.index);
    pairs.push({
      index: edge.target.index, corner: edge.target.corner,
      templateX: edge.target.x, templateY: edge.target.y,
      x: edge.marker.x, y: edge.marker.y, distance: edge.distance
    });
  }
  return pairs.sort((a, b) => a.index - b.index);
}

function matchCameraCorners(pairs, w, h) {
  const targets = getCameraGuideTargets(w, h);
  const byCorner = new Map(pairs.filter(p => p.corner != null).map(p => [p.corner, p]));
  const toleranceX = Math.max(13, (targets[1].x - targets[0].x) * 0.055);
  const toleranceY = Math.max(13, (targets[3].y - targets[0].y) * 0.04);
  return [0, 1, 2, 3].map(index => {
    const pair = byCorner.get(index);
    if (!pair) return false;
    const target = targets[index];
    return Math.abs(pair.x - target.x) <= toleranceX
      && Math.abs(pair.y - target.y) <= toleranceY;
  });
}

function warpToTemplate(input, pairs) {
  const outW = FORM.outW, outH = FORM.outH;
  const sourceNormalized = pairs.map(p => [p.templateX * SX / outW, p.templateY * SY / outH]);
  const destinationNormalized = pairs.map(p => [p.x / input.width, p.y / input.height]);
  const H = homographyFromMany(sourceNormalized, destinationNormalized);
  const src = input.data, inW = input.width, inH = input.height;
  const out = new ImageData(outW, outH);
  const dst = out.data;
  for (let y = 0; y < outH; y++) {
    const yn = y / outH;
    for (let x = 0; x < outW; x++) {
      const xn = x / outW;
      const den = H[6] * xn + H[7] * yn + 1;
      const sx = ((H[0] * xn + H[1] * yn + H[2]) / den) * inW;
      const sy = ((H[3] * xn + H[4] * yn + H[5]) / den) * inH;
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

function findLocalAnchorOffsets(warped) {
  const g = grayscale(warped);
  const comps = connectedSquareComponents(g, warped.width, warped.height, 105, 7, 23)
    .filter(c => c.w <= 20 && c.h <= 20);
  const offsets = [];
  const used = new Set();
  const groupCounts = { id: 0, p1: 0, p2: 0, p3: 0 };
  for (const [nx, ny, zone] of INTERNAL_ANCHORS) {
    const ex = nx * SX, ey = ny * SY;
    let bestIndex = -1, bestD = Infinity;
    for (let i = 0; i < comps.length; i++) {
      if (used.has(i)) continue;
      const c = comps[i];
      const d = Math.hypot(c.x - ex, c.y - ey);
      if (d < bestD) { bestIndex = i; bestD = d; }
    }
    if (bestIndex >= 0 && bestD <= 12) {
      used.add(bestIndex);
      const best = comps[bestIndex];
      offsets.push({ x: ex, y: ey, dx: best.x - ex, dy: best.y - ey, zone });
      groupCounts[zone]++;
    }
  }
  return { gray: g, offsets, groupCounts };
}

function localCorrection(x, y, offsets, zone = '') {
  if (!offsets.length) return [0, 0];
  const zoneOffsets = zone ? offsets.filter(o => o.zone === zone) : [];
  const pool = zoneOffsets.length ? zoneOffsets : offsets;
  const nearest = pool.map(o => ({ o, d2: (o.x - x) ** 2 + (o.y - y) ** 2 }))
    .sort((a, b) => a.d2 - b.d2).slice(0, Math.min(4, pool.length));
  let sx = 0, sy = 0, sw = 0;
  for (const item of nearest) {
    const weight = 1 / (item.d2 + 100);
    sx += item.o.dx * weight; sy += item.o.dy * weight; sw += weight;
  }
  return [clamp(sx / Math.max(sw, 1e-9), -7, 7), clamp(sy / Math.max(sw, 1e-9), -7, 7)];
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

function measureBubble(gray, w, h, nativeX, nativeY, offsets, zone = '') {
  const baseX = nativeX * SX, baseY = nativeY * SY;
  const [corrX, corrY] = localCorrection(baseX, baseY, offsets, zone);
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

function classifyDigitColumn(scores) {
  // Ten digits are alternatives in one column. Use both absolute ink and
  // separation from the other nine bubbles. Pencil marks are often lighter
  // than pen marks, so a clear, unique mid-strength mark is retained as
  // RESIDUE (readable but flagged) instead of being discarded as no answer.
  const ranked = scores.map((score, i) => ({ ...score, i })).sort((a, b) => b.score - a.score);
  const first = ranked[0] || { score: 0, i: -1, coverage: 0, mean: 0 };
  const second = ranked[1] || { score: 0, i: -1 };
  const values = scores.map(s => s.score);
  const baseline = median(values);
  const deviations = values.map(v => Math.abs(v - baseline));
  const noise = median(deviations);
  const contrast = first.score - baseline;
  const margin = first.score - second.score;
  const candidate = first.score >= 0.075 && contrast >= Math.max(0.04, noise * 2.2)
    ? first.i : null;
  let selected = null, status = 'EMPTY';

  // Two comparably dark bubbles are a genuine double response.
  if (first.score >= 0.22 && second.score >= 0.16 && margin < 0.075) {
    status = 'DOUBLE';
  } else if (first.score >= 0.17 && contrast >= 0.095 && margin >= 0.055) {
    selected = first.i;
    status = second.score >= 0.095 ? 'RESIDUE' : 'MARKED';
  } else if (first.score >= 0.11 && contrast >= 0.065 && margin >= 0.04 && first.coverage >= 0.07) {
    // Unique but lighter fill: keep its digit, mark orange for a quick review.
    selected = first.i;
    status = 'RESIDUE';
  } else if (candidate != null) {
    status = 'UNCERTAIN';
  }
  return {
    selected, candidate, status, top: first.score, second: second.score,
    margin, baseline, contrast, noise,
    confidence: first.score > 0 ? clamp((contrast / Math.max(0.08, first.score)) * (margin / Math.max(0.08, first.score)), 0, 1) : 0
  };
}

function classifyShortControl(scores) {
  // The minus and decimal bubbles are smaller/less heavily shaded in many
  // phone photos than the digit bubbles. Use a dedicated, lower threshold.
  // A clear relative winner is retained as RESIDUE (the answer is still
  // decoded and scored, while the teacher gets an orange audit mark).
  const ranked = scores.map((score, i) => ({ ...score, i }))
    .sort((a, b) => b.score - a.score);
  const first = ranked[0] || { score: 0, i: -1, mean: 0, coverage: 0 };
  const second = ranked[1] || { score: 0, i: -1, mean: 0, coverage: 0 };
  const hasInkEvidence = (item, minScore) =>
    item.score >= minScore && (item.mean >= 0.045 || item.coverage >= 0.035);

  // The minus control is a single optional bubble. Since there is no second
  // alternative, require actual center ink; lighter but visible marks are
  // decoded as RESIDUE instead of silently becoming a positive number.
  if (scores.length === 1) {
    if (hasInkEvidence(first, 0.115) && (first.mean >= 0.075 || first.coverage >= 0.075)) {
      return { selected: 0, candidate: 0, status: 'MARKED', top: first.score,
        second: 0, margin: first.score, baseline: 0, contrast: first.score };
    }
    if (hasInkEvidence(first, 0.065)) {
      return { selected: 0, candidate: 0, status: 'RESIDUE', top: first.score,
        second: 0, margin: first.score, baseline: 0, contrast: first.score };
    }
    if (hasInkEvidence(first, 0.035)) {
      return { selected: null, candidate: 0, status: 'UNCERTAIN', top: first.score,
        second: 0, margin: first.score, baseline: 0, contrast: first.score };
    }
    return { selected: null, candidate: null, status: 'EMPTY', top: first.score,
      second: 0, margin: first.score, baseline: 0, contrast: first.score };
  }

  // The two comma bubbles encode “comma after digit 1” and “comma after
  // digit 2”. Compare them directly. The previous 0.14 absolute / 0.07
  // margin threshold missed light pencil marks and caused e.g. 7,5 -> 75.
  const baseline = Math.min(...scores.map(s => s.score));
  const contrast = first.score - baseline;
  const margin = first.score - second.score;
  const firstHasInk = hasInkEvidence(first, 0.065);

  // If both comma bubbles contain substantial ink, it is a double response
  // even when one is darker. Do not let a 0.05–0.08 score gap hide a second
  // clearly filled bubble.
  if (first.score >= 0.19 && second.score >= 0.13) {
    return { selected: null, candidate: first.i, status: 'DOUBLE', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  if (first.score >= 0.19 && second.score >= 0.15 && margin < 0.075) {
    return { selected: null, candidate: first.i, status: 'DOUBLE', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  // Two similarly shaded lighter comma bubbles must not be mistaken for
  // “no comma”. Strong evidence is DOUBLE; faint evidence is UNCERTAIN.
  if (firstHasInk && hasInkEvidence(second, 0.055) && margin < 0.035) {
    return { selected: null, candidate: first.i,
      status: first.score >= 0.12 ? 'DOUBLE' : 'UNCERTAIN', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  if (firstHasInk && contrast >= 0.065 && margin >= 0.055) {
    return { selected: first.i, candidate: first.i,
      status: second.score >= 0.085 ? 'RESIDUE' : 'MARKED', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  // A distinct medium/light fill still selects the correct comma position;
  // RESIDUE keeps the result reviewable without dropping the punctuation.
  if (firstHasInk && contrast >= 0.025 && margin >= 0.025) {
    return { selected: first.i, candidate: first.i, status: 'RESIDUE', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  if (hasInkEvidence(first, 0.035) && contrast >= 0.012 && margin >= 0.012) {
    return { selected: null, candidate: first.i, status: 'UNCERTAIN', top: first.score,
      second: second.score, margin, baseline, contrast };
  }
  return { selected: null, candidate: null, status: 'EMPTY', top: first.score,
    second: second.score, margin, baseline, contrast };
}

function readDigitColumns(gray, w, h, xs, ys, offsets, zone = 'id', classifier = classifyChoice) {
  return xs.map(x => {
    const scores = ys.map(y => measureBubble(gray, w, h, x, y, offsets, zone));
    const choice = classifier(scores);
    return { value: choice.selected == null ? null : String(choice.selected), ...choice, bubbles: scores };
  });
}

function scoreSingleGroup(gray, w, h, xs, y, offsets, zone = '', classifier = classifyChoice) {
  const scores = xs.map(x => measureBubble(gray, w, h, x, y, offsets, zone));
  return { ...classifier(scores), bubbles: scores };
}

// Part III: four digit columns (0-9), one optional minus bubble and one
// optional decimal-position bubble. Students fill digit columns continuously
// from left to right; blank columns to the right are unused, not wrong.
function readShortAnswer(gray, w, h, xs, ys, offsets) {
  const digitColumns = readDigitColumns(gray, w, h, xs, ys, offsets, 'p3', classifyDigitColumn);
  const sign = scoreSingleGroup(gray, w, h, [xs[0]], 2010, offsets, 'p3', classifyShortControl);
  const decimal = scoreSingleGroup(gray, w, h, [xs[1], xs[2]], 2050, offsets, 'p3', classifyShortControl);

  const selectedPositions = digitColumns.map((d, i) => d.value == null ? -1 : i).filter(i => i >= 0);
  const lastSelected = selectedPositions.length ? Math.max(...selectedPositions) : -1;
  const activeColumns = lastSelected >= 0 ? digitColumns.slice(0, lastSelected + 1) : [];
  const trailingColumns = lastSelected >= 0 ? digitColumns.slice(lastSelected + 1) : digitColumns;
  const activeUncertain = activeColumns.some(d => d.status === 'DOUBLE' || d.status === 'UNCERTAIN');
  const trailingResidue = trailingColumns.some(d => ['DOUBLE', 'UNCERTAIN', 'RESIDUE'].includes(d.status));
  const trailingAmbiguous = trailingColumns.some(d => ['DOUBLE', 'UNCERTAIN'].includes(d.status));
  const hasDigitGap = lastSelected >= 0 && activeColumns.some(d => d.value == null);
  const hasAmbiguousSign = sign.status === 'DOUBLE' || sign.status === 'UNCERTAIN';
  const hasAmbiguousDecimal = decimal.status === 'DOUBLE' || decimal.status === 'UNCERTAIN';

  let answer = '';
  let invalidReason = '';
  let digits = '';
  let decimalPosition = null;
  if (activeUncertain || trailingAmbiguous || hasAmbiguousSign || hasAmbiguousDecimal) {
    invalidReason = trailingAmbiguous ? 'có cột bên phải có dấu tô chưa rõ; cần xác nhận trước khi ghép số' : 'có cột chữ số đang dùng, dấu âm hoặc dấu phẩy chưa rõ';
  } else if (hasDigitGap) {
    invalidReason = 'có cột chữ số bị bỏ trống ở giữa';
  } else if (lastSelected >= 0) {
    digits = activeColumns.map(d => d.value).join('');
    // Physical form provides two comma positions: after digit 1 or digit 2.
    decimalPosition = decimal.selected == null ? null : decimal.selected + 1;
    if (digits.length < 1 || digits.length > 4) {
      invalidReason = 'cần tô liên tiếp từ 1 đến 4 chữ số';
    } else if (decimalPosition != null && digits.length <= decimalPosition) {
      invalidReason = 'vị trí dấu phẩy không phù hợp với số chữ số đã tô';
    } else {
      answer = decimalPosition == null
        ? digits
        : digits.slice(0, decimalPosition) + ',' + digits.slice(decimalPosition);
      if (sign.selected === 0) answer = '-' + answer;
    }
  } else if (sign.selected != null || decimal.selected != null || trailingResidue) {
    invalidReason = 'có dấu hoặc vết tô nhưng chưa có chữ số';
  }

  const activeStatuses = activeColumns.map(d => d.status);
  const statusPool = [...activeStatuses, sign.status, decimal.status];
  const candidateDigitsByColumn = digitColumns.map(d => d.value ?? (d.candidate == null ? null : String(d.candidate)));
  const candidateLast = candidateDigitsByColumn.reduce((lastIndex, value, i) => value == null ? lastIndex : i, -1);
  let candidateAnswer = '';
  if (candidateLast >= 0 && !answer && statusPool.some(s => ['UNCERTAIN', 'DOUBLE'].includes(s))) {
    const candidateDigits = candidateDigitsByColumn.slice(0, candidateLast + 1);
    if (candidateDigits.every(v => v != null)) {
      const candidateComma = decimal.selected != null ? decimal.selected + 1 : (decimal.candidate != null && decimal.status === 'UNCERTAIN' ? decimal.candidate + 1 : null);
      candidateAnswer = candidateDigits.join('');
      if (candidateComma != null && candidateDigits.length > candidateComma) {
        candidateAnswer = candidateAnswer.slice(0, candidateComma) + ',' + candidateAnswer.slice(candidateComma);
      }
      if (sign.selected === 0 || (sign.candidate === 0 && sign.status === 'UNCERTAIN')) candidateAnswer = '-' + candidateAnswer;
      if (statusPool.some(s => ['UNCERTAIN', 'DOUBLE'].includes(s))) candidateAnswer += '?';
    }
  }
  let status = 'EMPTY';
  if (invalidReason) status = 'UNCERTAIN';
  else if (statusPool.includes('DOUBLE')) status = 'DOUBLE';
  else if (statusPool.includes('UNCERTAIN')) status = 'UNCERTAIN';
  else if (statusPool.includes('RESIDUE') || trailingResidue) status = 'RESIDUE';
  else if (answer) status = 'MARKED';

  return {
    answer, digits, candidateAnswer, status, invalidReason, lastSelected,
    digitsByColumn: digitColumns.map(d => d.value),
    candidateDigitsByColumn,
    digitStatuses: digitColumns.map(d => d.status),
    digitConfidenceByColumn: digitColumns.map(d => Number((d.confidence || 0).toFixed(3))),
    digitScoreByColumn: digitColumns.map(d => Number((d.top || 0).toFixed(3))),
    signSelected: sign.selected != null, signStatus: sign.status, signCandidate: sign.candidate,
    decimalSelected: decimal.selected, decimalCandidate: decimal.candidate, decimalPosition, decimalStatus: decimal.status,
    signScore: Number((sign.top || 0).toFixed(3)), decimalScores: decimal.bubbles.map(b => Number((b.score || 0).toFixed(3)))
  };
}

function p3ColumnOverlayMode(meta, columnIndex) {
  const digits = meta?.digitsByColumn || [];
  const candidates = meta?.candidateDigitsByColumn || [];
  const statuses = meta?.digitStatuses || [];
  const last = Number.isInteger(meta?.lastSelected) ? meta.lastSelected : digits.reduce((lastIndex, value, i) => value == null ? lastIndex : i, -1);
  const value = digits[columnIndex] ?? null;
  const candidate = candidates[columnIndex] ?? null;
  const status = statuses[columnIndex] || 'EMPTY';
  if (last < 0) {
    if (columnIndex !== 0) return candidate != null && ['DOUBLE', 'UNCERTAIN', 'RESIDUE'].includes(status) ? 'CANDIDATE' : 'UNUSED';
    if (value != null) return 'ANSWER';
    return candidate != null || ['DOUBLE', 'UNCERTAIN', 'RESIDUE'].includes(status) ? 'CANDIDATE' : 'MISSING';
  }
  if (columnIndex <= last) {
    if (value != null) return 'ANSWER';
    if (candidate != null || ['DOUBLE', 'UNCERTAIN', 'RESIDUE'].includes(status)) return 'CANDIDATE';
    return 'GAP';
  }
  return candidate != null && ['DOUBLE', 'UNCERTAIN', 'RESIDUE'].includes(status) ? 'CANDIDATE' : 'UNUSED';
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
  // Live camera uses one fixed orientation only: 0 degrees. This prevents the
  // sheet from being silently turned between preview, captured original and
  // OMR analysis. File uploads still use full orientation detection below.
  const best = chooseOrientation(bitmap, 720, [0]);
  const blur = analyzeBlur(best.gray, best.w, best.h);
  const pairs = getOuterFiducialPairs(best.markers);
  const cornerMatches = matchCameraCorners(pairs, best.w, best.h);
  const matchedCornerCount = cornerMatches.filter(Boolean).length;
  const allCornersMatched = matchedCornerCount === 4;
  const enoughCornersMatched = matchedCornerCount >= 3;
  const markerCount = best.markers.length;
  const xs = pairs.map(p => p.x), ys = pairs.map(p => p.y);
  const ratio = xs.length >= 2 && ys.length >= 2
    ? (Math.max(...xs) - Math.min(...xs)) / Math.max(1, Math.max(...ys) - Math.min(...ys)) : 0;
  const enoughFiducials = pairs.length >= 5;
  const portraitFeed = bitmap.height > bitmap.width;
  const ok = portraitFeed && enoughFiducials && enoughCornersMatched && best.score > 5 && blur > 16 && ratio > 0.48 && ratio < 0.88;
  return {
    ok, markerCount, fiducialCount: pairs.length, sharpness: Math.round(blur), orientation: 0,
    cornerMatches, matchedCornerCount, allCornersMatched, enoughCornersMatched,
    reason: !portraitFeed ? 'Khung hình camera chưa được chuẩn hóa sang chiều dọc; hãy mở lại camera.'
      : pairs.length < 5 ? 'Chưa thấy đủ các ô vuông đen lớn/nhỏ để canh phiếu'
      : !enoughCornersMatched ? `Canh ít nhất 3/4 góc · hiện khớp ${matchedCornerCount}/4`
      : blur <= 16 ? 'Đã khớp ít nhất 3 góc nhưng ảnh chưa đủ nét, giữ máy chắc hơn'
      : best.score <= 5 || ratio <= 0.48 || ratio >= 0.88 ? 'Phiếu chưa nằm đúng khung dọc, hãy căn chỉnh lại'
      : `Đã khớp ${matchedCornerCount}/4 góc · ${pairs.length}/8 mốc định vị · sẵn sàng`
  };
}

function addWarning(warnings, message) {
  if (!warnings.includes(message)) warnings.push(message);
}

function normalizeActiveCounts(input = {}) {
  const number = (value, fallback, maximum) => {
    const n = Number(value);
    return Number.isFinite(n) ? clamp(Math.round(n), 0, maximum) : fallback;
  };
  return {
    p1: number(input.p1, 40, 40),
    p2: number(input.p2, 8, 8),
    p3: number(input.p3, 6, 6)
  };
}

async function scanBitmap(bitmap, preferredOrientation = null, requestedCounts = null) {
  const activeCounts = normalizeActiveCounts(requestedCounts || {});
  // A camera capture explicitly passes 0 and is never rotated. Uploaded image
  // batches without a preferred orientation retain automatic orientation
  // detection so files from scanners/phones remain convenient to import.
  const angles = preferredOrientation === 0
    ? [0]
    : Number.isInteger(preferredOrientation) && [90, 180, 270].includes(Number(preferredOrientation))
      ? [Number(preferredOrientation)]
      : [0, 90, 180, 270];
  const best = chooseOrientation(bitmap, 1400, angles);
  const warnings = [];
  const fiducials = getOuterFiducialPairs(best.markers);
  if (fiducials.length < 5 || best.score < 1) {
    addWarning(warnings, `Chỉ nhận diện được ${fiducials.length}/8 mốc định vị ngoài; cần chụp lại hoặc rà soát thủ công.`);
    return { valid: false, warnings, markerCount: best.markers.length, fiducialCount: fiducials.length, orientation: best.angle, answers: null, overlayBlob: null, warpedBlob: null };
  }
  const cornerHits = new Set(fiducials.filter(p => p.corner != null).map(p => p.corner));
  if (cornerHits.size < 4) addWarning(warnings, `Thiếu ${4 - cornerHits.size} mốc góc ngoài; đã dùng ${fiducials.length} mốc định vị còn lại để hiệu chỉnh.`);
  let warped;
  try { warped = warpToTemplate(best.image, fiducials); }
  catch (err) {
    addWarning(warnings, 'Không hiệu chỉnh được phối cảnh từ các mốc vuông: ' + err.message);
    return { valid: false, warnings, markerCount: best.markers.length, fiducialCount: fiducials.length, orientation: best.angle, answers: null, overlayBlob: null, warpedBlob: null };
  }
  const { gray, offsets, groupCounts } = findLocalAnchorOffsets(warped);
  const w = warped.width, h = warped.height;
  if (offsets.length < 12) addWarning(warnings, 'Ít ô vuông neo bên trong được nhận diện; cần kiểm tra tọa độ các phần.');
  for (const [zone, label] of [['id', 'SBD/mã đề'], ['p1', 'Phần I'], ['p2', 'Phần II'], ['p3', 'Phần III']]) {
    if ((groupCounts[zone] || 0) < (zone === 'id' ? 1 : 3)) addWarning(warnings, `Thiếu mốc neo nội bộ tại ${label}; độ tin cậy định vị vùng giảm.`);
  }

  const sbdDigits = readDigitColumns(gray, w, h, ID_X, ID_Y, offsets, 'id');
  const codeDigits = readDigitColumns(gray, w, h, CODE_X, ID_Y, offsets, 'id');
  const sbd = sbdDigits.map(d => d.value == null ? '?' : d.value).join('');
  const examCode = codeDigits.map(d => d.value == null ? '?' : d.value).join('');
  if (!/^[0-9]{8}$/.test(sbd) || sbdDigits.some(d => ['DOUBLE', 'UNCERTAIN'].includes(d.status))) addWarning(warnings, 'Số báo danh chưa đủ 8 số, có ô chưa đọc rõ hoặc tô nhiều đáp án.');
  if (!/^[0-9]{4}$/.test(examCode) || codeDigits.some(d => ['DOUBLE', 'UNCERTAIN'].includes(d.status))) addWarning(warnings, 'Mã đề chưa đủ 4 số, có ô chưa đọc rõ hoặc tô nhiều đáp án.');

  const p1 = [], p1Status = [];
  for (let q = 0; q < 40; q++) {
    if (q >= activeCounts.p1) { p1.push(null); p1Status.push('UNUSED'); continue; }
    const block = Math.floor(q / 10), row = q % 10;
    const g = scoreSingleGroup(gray, w, h, P1_X[block], P1_Y[row], offsets, 'p1');
    p1.push(g.selected == null ? null : 'ABCD'[g.selected]);
    p1Status.push(g.status);
    if (g.status === 'RESIDUE') addWarning(warnings, `Phần I câu ${q + 1}: có dấu vết tẩy ở ô lựa chọn khác.`);
    if (g.status === 'DOUBLE' || g.status === 'UNCERTAIN') addWarning(warnings, `Phần I câu ${q + 1}: cần xác nhận lại lựa chọn.`);
  }

  const p2 = [], p2Status = [];
  for (let q = 0; q < 8; q++) {
    if (q >= activeCounts.p2) { p2.push(Array(4).fill(null)); p2Status.push(Array(4).fill('UNUSED')); continue; }
    const rowAnswers = [], rowStates = [];
    for (let part = 0; part < 4; part++) {
      const g = scoreSingleGroup(gray, w, h, P2_X[q], P2_Y[part], offsets, 'p2');
      rowAnswers.push(g.selected == null ? null : g.selected === 0);
      rowStates.push(g.status);
      if (g.status === 'RESIDUE') addWarning(warnings, `Phần II câu ${q + 1}${'abcd'[part]}: có dấu vết tẩy.`);
      if (g.status === 'DOUBLE' || g.status === 'UNCERTAIN') addWarning(warnings, `Phần II câu ${q + 1}${'abcd'[part]}: cần xác nhận Đúng/Sai.`);
    }
    p2.push(rowAnswers); p2Status.push(rowStates);
  }

  const p3 = [], p3Status = [], p3Meta = [];
  for (let q = 0; q < 6; q++) {
    if (q >= activeCounts.p3) { p3.push(''); p3Status.push('UNUSED'); p3Meta.push(null); continue; }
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
    diagnostics: { markerCount: best.markers.length, outerFiducials: fiducials.length, localAnchors: offsets.length, localAnchorGroups: groupCounts, activeCounts, orientation: best.angle, sharpness: Math.round(analyzeBlur(gray, w, h)) } };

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
  // Light-blue square ticks show where the internal printed anchors were
  // detected and used for block-specific local correction.
  ctx.save();
  ctx.strokeStyle = '#1687d9'; ctx.lineWidth = 2;
  for (const anchor of offsets) {
    const ax = anchor.x + anchor.dx, ay = anchor.y + anchor.dy;
    ctx.strokeRect(ax - 4.5, ay - 4.5, 9, 9);
  }
  ctx.restore();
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
  for (let q = 0; q < activeCounts.p1; q++) {
    const b = Math.floor(q / 10), r = q % 10;
    for (let c = 0; c < 4; c++) drawBubble(P1_X[b][c], P1_Y[r], p1Status[q] === 'MARKED' && p1[q] === 'ABCD'[c] ? '#16834a' : colorFor(p1Status[q]), 10);
  }
  for (let q = 0; q < activeCounts.p2; q++) for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const st = p2Status[q][r];
    drawBubble(P2_X[q][c], P2_Y[r], p2[q][r] != null && (p2[q][r] === (c === 0)) ? '#16834a' : colorFor(st), 10);
  }
  for (let q = 0; q < activeCounts.p3; q++) {
    const meta = p3Meta[q];
    for (let c = 0; c < 4; c++) {
      const mode = p3ColumnOverlayMode(meta, c);
      if (mode === 'UNUSED') continue; // blank columns to the right are intentionally left untouched
      for (let r = 0; r < 10; r++) {
        const isChosen = mode === 'ANSWER' && meta?.digitsByColumn?.[c] === String(r);
        const isCandidate = mode === 'CANDIDATE' && meta?.candidateDigitsByColumn?.[c] === String(r);
        const color = isChosen ? '#16834a' : isCandidate ? '#e58a18'
          : mode === 'ANSWER' || mode === 'CANDIDATE' ? '#aab5ae'
          : '#d74343';
        drawBubble(P3_X[q][c], P3_Y[r], color, 9.5);
      }
    }
    // Minus sign and comma are optional controls: an unmarked option is blank,
    // not an error. Only selected or ambiguous/residual marks are highlighted.
    if (meta?.signSelected) drawBubble(P3_X[q][0], 2010, '#16834a', 9.5);
    else if (meta?.signStatus && meta.signStatus !== 'EMPTY') drawBubble(P3_X[q][0], 2010, '#e58a18', 9.5);
    if (meta?.decimalSelected != null) {
      for (let c = 0; c < 2; c++) drawBubble(P3_X[q][c + 1], 2050, meta.decimalSelected === c ? '#16834a' : '#aab5ae', 9.5);
    } else if (meta?.decimalStatus && meta.decimalStatus !== 'EMPTY') {
      for (let c = 0; c < 2; c++) drawBubble(P3_X[q][c + 1], 2050, '#e58a18', 9.5);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(24, 12, 490, 42);
  ctx.fillStyle = '#122033'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`SBD: ${sbd}   Mã đề: ${examCode}`, 36, 40);
  const overlayBlob = await canvas.convertToBlob({ type: 'image/png' });
  const warpedCanvas = new OffscreenCanvas(w, h);
  warpedCanvas.getContext('2d').putImageData(warped, 0, 0);
  const warpedBlob = await warpedCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
  return { valid: true, warnings, markerCount: best.markers.length, fiducialCount: fiducials.length, orientation: best.angle, answers, overlayBlob, warpedBlob };
}

self.onmessage = async (event) => {
  const { id, type, bitmap, orientation, activeCounts } = event.data || {};
  try {
    if (!bitmap) throw new Error('Thiếu dữ liệu ảnh');
    if (type === 'quality') {
      const result = qualityForBitmap(bitmap);
      bitmap.close?.();
      self.postMessage({ id, type, result });
    } else if (type === 'scan') {
      const result = await scanBitmap(bitmap, orientation, activeCounts);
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

// Pure helpers are exposed for deterministic automated tests only.
self.__OMR_TEST__ = { readShortAnswer, p3ColumnOverlayMode, normalizeActiveCounts, classifyDigitColumn, classifyShortControl };
