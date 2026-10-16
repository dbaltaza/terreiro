// Two clocks. The life-day (DAY seconds, six minutes) drives routines: market mornings, work, nights at
// home. The calendar turns a month with each life-day: the run starts on a May morning in 1765, and a
// year of the rebuilding goes by in a little over an hour.
export const DAY = 360;
export const YEAR0 = 1765;
const MONTH0 = 4; // May
export const clock = { t: 0, speed: 1, paused: false };
// The clock the drawing moves by: real seconds, stopped while paused, a little quicker at speed (but
// never so quick that a hammer or a blink becomes a blur). `fast`: the walk is timed by it too.
export const anim = { t: 0, fast: false };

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
export function advance(dt) {
  clock.t += dt;
}
