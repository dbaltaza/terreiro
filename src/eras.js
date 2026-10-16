// Who governs the city: Sebastião José de Carvalho e Melo, Count of Oeiras, made Marquis of Pombal in
// 1769. In this city he stays at the helm as long as the run lasts: what he decides is played by Claude.
export const GOVERNORS = [
  { id: "oeiras", from: 1765, to: 1769, title: { en: "the Count of Oeiras, Secretary of State", pt: "o Conde de Oeiras, Secretário de Estado" }, short: { en: "Count of Oeiras", pt: "Conde de Oeiras" } },
  { id: "pombal", from: 1769, to: 9999, title: { en: "the Marquis of Pombal", pt: "o Marquês de Pombal" }, short: { en: "Marquis of Pombal", pt: "Marquês de Pombal" } },
];
// How the city hears its orders: the crier reads them at the notice board, and word goes round.
export const mediumFor = () => "crier";
export function governorFor(y) {
  return GOVERNORS.find((g) => y >= g.from && y < g.to) || GOVERNORS[GOVERNORS.length - 1];
}
