import { $ } from "./dom.js";
export const local =
  location.hostname === "127.0.0.1" && location.protocol === "http:";
export async function post(route, data = {}, binary = false) {
  if (!local) throw Error("offline");
  const res = await fetch(route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(binary ? 15000 : 5500),
  });
  if (!res.ok) throw Error(String(res.status));
  return binary ? res.arrayBuffer() : res.json();
}

// Mirror the File.slice subset used by the local LOD reader, without fetching entire archives.
export async function installedFiles() {
  return (await post("archives")).map(({ name, size }) => ({
    name,
    size,
    slice(start, end) {
      const arrayBuffer = () => post("slice", { name, start, end }, true);
      return { arrayBuffer };
    },
  }));
}

export function displayGame(info) {
  const game = info?.game;
  $("process").textContent =
    game?.running === true
      ? "HotA · wykryto proces"
      : game?.running === false
        ? "HotA · nie działa"
        : "HotA · brak danych";
  $("gameStatus").textContent = $("process").textContent;
}
