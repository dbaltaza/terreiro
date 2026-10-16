// A run of the city: the same Terreiro of 1765 every time, a different course each time. Everything left
// to chance in the simulation (who is where, which ships come with what, what the governor's rules
// choose when Claude is not asked) draws on this run's seed. A saved city keeps its seed; a new run
// gets a new one. (?seed= fixes it, for a run to be watched again.)
export const SAVE_KEY = "terreiro.save.v6";
function seedOf() {
  if (Number.isFinite(globalThis.TERREIRO_SEED)) return globalThis.TERREIRO_SEED >>> 0;
  try {
    const q = new URLSearchParams(globalThis.location?.search || "");
    if (q.has("seed")) return Number(q.get("seed")) >>> 0;
    if (!q.has("reset")) {
      const saved = JSON.parse(globalThis.localStorage?.getItem(SAVE_KEY) || "null");
      if (Number.isFinite(saved?.seed)) return saved.seed >>> 0;
    }
  } catch {}
  return (Math.random() * 4294967296) >>> 0;
}
export const RUN = { seed: seedOf() };
// A seed for one part of the simulation, from the run's.
export const seeded = (k) => (RUN.seed ^ Math.imul(k, 2654435761)) >>> 0;
