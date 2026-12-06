// Draw order for overlapping sprites: whatever is further south or east is in front.
const ahead = (a, b) => a[0] >= b[2] || a[3] <= b[1];
export function inFront(a, b) {
  if (ahead(a.rect, b.rect)) return true;
  if (ahead(b.rect, a.rect)) return false;
  // two pieces of buildings whose boxes interleave: the houses in them never overlap, so let those
  // that stand close enough to hide one another decide; worked out once and kept
  if (a.lots && b.lots) {
    let v = a.order?.get(b);
    if (v === undefined) {
      v = 0;
      for (const p of a.lots)
        for (const q of b.lots) {
          // only houses within a few tiles of each other can cover one another on screen
          if (p[0] > q[2] + 6 || q[0] > p[2] + 6 || p[1] > q[3] + 6 || q[1] > p[3] + 6) continue;
          if (Math.abs(p[0] + p[1] - q[0] - q[1]) > 40) continue;
          v += ahead(p, q) ? 1 : ahead(q, p) ? -1 : 0;
        }
      (a.order ||= new WeakMap()).set(b, v);
      (b.order ||= new WeakMap()).set(a, -v);
    }
    if (v) return v > 0;
  }
  return a.rect[0] + a.rect[2] - a.rect[1] - a.rect[3] > b.rect[0] + b.rect[2] - b.rect[1] - b.rect[3];
}
export function depthSort(items) {
  const edges = items.map(() => []);
  const byLeft = items.map((_, i) => i).sort((i, j) => items[i].sx - items[j].sx);
  for (let k = 0; k < byLeft.length; k++) {
    const i = byLeft[k], a = items[i];
    const right = a.sx + a.w, bottom = a.sy + a.h;
    for (let l = k + 1; l < byLeft.length; l++) {
      const j = byLeft[l], b = items[j];
      if (b.sx >= right) break;
      if (a.sx >= b.sx + b.w || a.sy >= b.sy + b.h || b.sy >= bottom) continue;
      // Preserve the original tie-break even when the sprite on the left came later.
      const first = Math.min(i, j), second = Math.max(i, j);
      if (inFront(items[first], items[second])) edges[first].push(second);
      else edges[second].push(first);
    }
  }
  const out = [], mark = new Uint8Array(items.length);
  const visit = (i) => {
    if (mark[i]) return;
    mark[i] = 1;
    // Visit overlaps in input order so interleaved buildings resolve cycles the same way.
    for (const j of edges[i].sort((a, b) => a - b)) visit(j);
    out.push(items[i]);
  };
  for (let i = 0; i < items.length; i++) visit(i);
  return out;
}
