// The load cost of the houses: renders every complex of the seed-7 map in node (with the canvas shim of test/helpers/pixels.js)
// and prints the total and the 5 slowest, in ms. Run it a few times on a quiet machine and compare medians (+-2% is noise).
//   node tools/bench-houses.mjs
import "../test/helpers/seed7.js";
await import("../test/helpers/pixels.js");
const { complexes } = await import("../src/world.js");
const { renderComplex } = await import("../src/buildings.js");
const times = [];
for (let i = 0; i < complexes.length; i++) {
  const t = performance.now();
  renderComplex(complexes[i]);
  times.push([performance.now() - t, i]);
}
const total = times.reduce((s, [t]) => s + t, 0);
console.log(`${complexes.length} complexes: ${total.toFixed(0)} ms in all`);
console.log("slowest: " + [...times].sort((a, b) => b[0] - a[0]).slice(0, 5).map(([t, i]) => `#${i} ${t.toFixed(0)} ms`).join(", "));
