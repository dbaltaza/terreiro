// What people say: small pieces of speech, chosen by who is speaking, and put together so that nobody
// repeats themselves and nobody talks like the neighbour.
import { LANG } from "./text.js";
import en from "./linedata.en.js";
import pt from "./linedata.pt.js";

export const VOICES = ["blunt", "devout", "talkative", "complaining"];
const REMEMBER = 12; // how many of their own lines a person keeps in mind
const FLOURISH = 0.3; // how often an opening or a close is added to the core
const WIDE = 0.45; // how often someone says what anybody might, and not what is most their own
const LONGEST = 90; // a balloon holds this much; past it the close goes, then the opening
const SHORT = 18; // nobody says "in truth," before a few words
const FOLLOWS_ON = /^(and|but|oh|ah|e|mas|ai)[\s,]/i; // nor before words that are already going on from something, or crying out

// The way a person talks follows their nature: the pious are devout, the sociable go on, the impatient grumble.
export function voiceFor(t) {
  if (t.piety > 0.7) return "devout";
  if (t.sociability > 0.7) return "talkative";
  if (t.patience < 0.3) return "complaining";
  return "blunt";
}

const store = { en: {}, pt: {} };
// Adds pieces of speech to the language: { intent: [ { t, voice?, role?, kind?, mood?, from?, to?, h?, season?, part? } ] }.
// h is [from, to] in hours, which may run through midnight; season is a list of months, 0 being January.
export function addFragments(lang, data) {
  const into = (store[lang] ||= {});
  for (const [intent, list] of Object.entries(data)) (into[intent] ||= []).push(...list);
}
addFragments("en", en);
addFragments("pt", pt);

// A mood is low or high, whether kept as a word or as a number from -1 to 1 (the middle is neither).
const moodOf = (m) => (m === "low" || m === "high" ? m : typeof m === "number" ? (m < -0.3 ? "low" : m > 0.3 ? "high" : null) : null);

const inHours = ([a, b], h) => (a <= b ? h >= a && h < b : h >= a || h < b);

// Whether the piece suits the speaker and the moment, and how closely: each thing it asks of the speaker and gets counts once.
function fit(f, p, { year, h, month }) {
  if (year != null && ((f.from != null && year < f.from) || (f.to != null && year > f.to))) return -1;
  if (h != null && f.h && !inHours(f.h, h)) return -1;
  if (month != null && f.season && !f.season.includes(month)) return -1;
  let n = 0;
  for (const k of ["voice", "role", "kind"]) {
    if (f[k] == null) continue;
    if (f[k] !== p[k]) return -1;
    n++;
  }
  if (f.mood != null) {
    if (f.mood !== moodOf(p.mood)) return -1;
    n++;
  }
  return n;
}

// Masculine first: "cansad{o|a}". The rest, {who} and the like, comes from what the scene knows.
const say = (t, p, vars) => t.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, m, f) => (p.fem ? f : m)).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// An opening or a close must not say again what the sentence says: no "well, well said", no "God help us" twice.
const words = (s) => s.toLowerCase().match(/\p{L}+/gu) || [];
function echoes(piece, sentence) {
  const ps = words(piece), ss = words(sentence);
  return ps[0] === ss[0] || ps.some((w) => (w.length >= 4 || w === "god") && ss.includes(w));
}

// One thing for this person to say about this, or null when there is nothing for them to say.
// env: { year, h (the hour), month, near (was this just said close by?), lang, r (a chance) }.
export function line(p, intent, vars = {}, env = {}) {
  const all = store[env.lang || LANG]?.[intent];
  if (!all?.length) return null;
  const r = env.r || Math.random;
  const spoken = (p.spoken ||= []);
  const suits = all.map((f) => [f, fit(f, p, env)]).filter(([, n]) => n >= 0);
  const cores = suits.filter(([f]) => (f.part || "core") === "core");
  if (!cores.length) return null;
  // an opening or a close is chosen first, so what is checked against the neighbours is the whole sentence
  const piece = (part) => {
    const ps = suits.filter(([f]) => f.part === part && !spoken.includes(f.t));
    if (!ps.length || r() >= FLOURISH) return "";
    const best = Math.max(...ps.map(([, n]) => n));
    const top = ps.filter(([, n]) => n === best);
    return say(top[Math.floor(r() * top.length)][0].t, p, vars).trim();
  };
  const open = piece("open"), close = piece("close");
  const whole = (f) => {
    const core = say(f.t, p, vars).trim();
    const first = open && core.length >= SHORT && !FOLLOWS_ON.test(core) && !core.endsWith("?") && !echoes(open, core) ? open : "";
    const last = close && !/[?…]$/.test(core) && !echoes(close, core) && !echoes(close, first) ? close : ""; // nothing follows a question, or a voice trailing off
    const join = (...parts) => capital(parts.filter(Boolean).join(" "));
    return [join(first, core, last), join(first, core)].find((s) => s.length <= LONGEST) ?? join(core);
  };
  // the closest fit among those not said lately and not just said nearby, else among those not said lately,
  // else the one said longest ago
  const fresh = cores.filter(([f]) => !spoken.includes(f.t));
  const quiet = fresh.filter(([f]) => !env.near?.(whole(f)));
  const pool = quiet.length ? quiet : fresh;
  let core;
  if (pool.length) {
    const best = Math.max(...pool.map(([, n]) => n));
    const top = r() < WIDE ? pool : pool.filter(([, n]) => n === best);
    core = top[Math.floor(r() * top.length)][0];
  } else core = cores.reduce((a, b) => (spoken.indexOf(b[0].t) < spoken.indexOf(a[0].t) ? b : a))[0];
  const sentence = whole(core);
  const at = spoken.indexOf(core.t);
  if (at >= 0) spoken.splice(at, 1);
  spoken.push(core.t);
  while (spoken.length > REMEMBER) spoken.shift();
  return sentence;
}
