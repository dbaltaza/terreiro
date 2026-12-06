// Two clocks. The life-day (DAY seconds, six minutes) drives routines: market mornings, work, nights at
// home. The calendar turns a month with each life-day: the run starts on a May morning in 1765, and a
// year of the rebuilding goes by in a little over an hour.
export const DAY = 360;
export const YEAR0 = 1765;
export const MONTH0 = 4; // May
export const clock = { t: 0, speed: 1, paused: false };
// The clock the drawing moves by: real seconds, stopped while paused, a little quicker at speed (but
// never so quick that a hammer or a blink becomes a blur). `fast`: the walk is timed by it too. `speed`: how
// quickly the clock is really running, fast forward included.
export const anim = { t: 0, fast: false, speed: 1 };

export const hour = () => ((clock.t / DAY) * 24 + 6.5) % 24; // the scene opens at half past six in the morning
export const dayNo = () => Math.floor(((clock.t / DAY) * 24 + 6.5) / 24);
// the calendar: a fractional year, and the month (0 = January)
export const year = () => YEAR0 + (MONTH0 + clock.t / DAY) / 12;
export const month = () => Math.floor(MONTH0 + clock.t / DAY) % 12;
export const isNight = (h = hour()) => h >= 20.5 || h < 6;
// 0 in daylight, 1 at the dead of night
export function darkness(h = hour()) {
  if (h >= 7 && h < 19) return 0;
  if (h >= 19 && h < 21.5) return (h - 19) / 2.5;
  if (h >= 4.5 && h < 7) return 1 - (h - 4.5) / 2.5;
  return 1;
}
// The colour the scene is multiplied by through the day: the blue of the night, violet before dawn, the
// rose of sunrise, daylight, the gold and orange of the evening, violet dusk. `depth` takes from it (a city
// with electric light is never quite dark): 1 the whole tint, 0 none.
const NIGHT = [52, 52, 80];
const SKY = [
  [0, NIGHT],
  [4.5, NIGHT],
  [5.6, [140, 118, 165]],
  [6.5, [255, 214, 196]],
  [7.4, [255, 238, 222]],
  [8.5, [255, 255, 255]],
  [16.8, [255, 255, 255]],
  [18, [255, 232, 190]],
  [19.2, [255, 206, 162]],
  [20.3, [150, 115, 165]],
  [21.5, NIGHT],
  [24, NIGHT],
];
export function skyTint(h = hour(), depth = 1) {
  let i = 1;
  while (SKY[i][0] < h) i++;
  const [h0, a] = SKY[i - 1],
    [h1, b] = SKY[i];
  const k = (h - h0) / (h1 - h0);
  return a.map((v, j) => Math.round(255 + (v + (b[j] - v) * k - 255) * depth));
}
// The colour the ground is multiplied by in shade, through the day: warm at dawn, a light clear blue by day
// (the shade is lit by the sky), rose towards evening, violet at dusk.
const SHADE = [
  [0, [190, 150, 150]],
  [5.8, [190, 150, 150]],
  [7, [196, 170, 158]],
  [9, [168, 170, 192]],
  [16, [168, 170, 192]],
  [17.5, [168, 156, 190]],
  [18.6, [118, 104, 172]],
  [19.4, [96, 86, 160]],
  [24, [96, 86, 160]],
];
function shadeTint(h) {
  let i = 1;
  while (SHADE[i][0] < h) i++;
  const [h0, a] = SHADE[i - 1],
    [h1, b] = SHADE[i],
    k = (h - h0) / (h1 - h0);
  return a.map((v, j) => Math.round(v + (b[j] - v) * k));
}
// The sun at hour h, and the shadows it throws: (dx, dy) points towards it, in the map's axes; `rise` is the
// pixels of height that throw one tile of shadow, small when the sun is low; `strength` is how much of the
// shadows shows, coming and going with the light (at night the tint is all there is; in the morning it comes quickly,
// from the sunrise at six to full by half past, as the game opens: the square has its light from the first, and no sun
// under the horizon throws one); `tint` their colour.
// It rises in the east at six, stands due south at noon, and sets in the west at six.
export function sunAt(h = hour()) {
  const a = ((h - 6) / 12) * Math.PI,
    up = Math.max(0, Math.sin(a));
  const strength = h < 12 ? Math.min(1, Math.max(0, (h - 6) / 0.45)) : Math.min(1, Math.max(0, (19.6 - h) / 0.7));
  return { dx: Math.cos(a), dy: -Math.sin(a), rise: Math.max(4, 22.63 * up), strength, tint: shadeTint(h) };
}
export function advance(dt) {
  clock.t += dt;
}
