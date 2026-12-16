export const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "").replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const cmd = {
  catapult: "Strzał katapulty",
  walkAttack: "Atak wręcz",
  walk: "Ruch",
  cast: "Zaklęcie",
  shoot: "Strzał",
  wait: "Czekanie",
  defend: "Obrona",
  unread: "Akcja nierozpoznana",
};
