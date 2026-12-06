// Is a point on the ground hidden behind a building, as the camera sees it? Following someone is the heart of
// the game, and in a street of the Baixa they are out of sight half the time.
import { TH } from "./iso.js";

// Walking towards the camera down the screen by k pixels moves a point (+k/(2 TH), -k/(2 TH)) tiles; a building
// there hides the ground behind it when it stands higher than k. (heightAt(x, y) is in pixels, x and y in tiles.)
const REACH = 150; // the tallest thing hides what lies this far up the screen (a tower's 90 and more)
export function feetHidden(x, y, heightAt) {
  for (let k = 2; k <= REACH; k += 2) {
    const t = k / (2 * TH);
    if (heightAt(x + t, y - t) > k) return true;
  }
  return false;
}

// A lookup of heights over blocks' grids ({ i0, j0, nx, ny, data }, r cells to a tile, from tile (x0, y0)): one
// flat array, the highest wherever blocks overlap (made again whenever one changes). Small and kept here, never sent anywhere.
export function heightLookup(x0, y0, r, blocks, w = 0, h = 0) {
  for (const b of blocks) (w = Math.max(w, b.i0 + b.nx)), (h = Math.max(h, b.j0 + b.ny));
  const grid = new Float32Array(w * h);
  for (const b of blocks) for (let j = 0; j < b.ny; j++) for (let i = 0; i < b.nx; i++) {
      const n = (b.j0 + j) * w + b.i0 + i;
      if (b.data[j * b.nx + i] > grid[n]) grid[n] = b.data[j * b.nx + i];
    }
  return (x, y) => {
    const i = Math.floor((x - x0) * r),
      j = Math.floor((y - y0) * r);
    return i < 0 || j < 0 || i >= w || j >= h ? 0 : grid[j * w + i];
  };
}

// The ghost of the person followed, 0 to 1: drawn above the buildings while their feet are hidden. The ring on the
// ground reads this too, so it does not lie on a roof.
export const ghost = { a: 0 };
