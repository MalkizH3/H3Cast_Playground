import { $, esc } from "./dom.js";
import { key, sides, unitName } from "../core/units.js";
import { freezeTurn, eligible } from "../core/turn.js";
export function connect(current, stop) {
  let ticket = null,
    requestId = 0;
  const local =
    location.hostname === "127.0.0.1" && location.protocol === "http:";
  async function post(route, data = {}) {
    if (!local) throw Error("offline");
    const res = await fetch(route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(3200),
    });
    if (!res.ok) throw Error(String(res.status));
    return res.json();
  }
  async function ping() {
    let el = $("bridge");
    try {
      let info = await post("ping");
      el.textContent = info.engine
        ? "Moduł gry połączony"
        : info.receiver
          ? "Odbiornik x86 · poza grą"
          : "Starter · brak odbiornika";
      el.title = info.existing ? "Gra była już uruchomiona." : "Sesja lokalna";
    } catch {
      el.textContent = local ? "Starter nie odpowiada" : "Podgląd bez startera";
    }
  }
  if (local) setInterval(ping, 10000);
  ping();
  $("take").onclick = async () => {
    stop();
    const q = freezeTurn(current().battle, current().index),
      rid = ++requestId;
    $("takeTitle").textContent =
      "Po akcji " +
      q.index +
      " · " +
      (q.state.tacticsPhase
        ? "Taktyka"
        : "Runda " + ((q.state.round ?? 0) + 1));
    $("aim").textContent = q.ended
      ? "Walka zakończona. Cofnij się do wcześniejszej akcji."
      : q.actor
        ? (q.actor.side === q.side ? "Ruch gracza" : "Ruch przeciwnika") +
          " · " +
          unitName(current().battle, q.actor) +
          " · pole " +
          q.actor.hex +
          (q.turnSource === "battle.actionStarted"
            ? " · ustalono z kolejnej akcji"
            : q.turnReason === "morale"
              ? " · morale"
              : "")
        : "Brak potwierdzonego następnego oddziału.";
    $("preview").innerHTML = sides
      .map(
        (k, j) =>
          "<div><h3>" +
          (j === q.side ? "Ty · " : "") +
          esc(q.initial[k].hero?.name || (j ? "Obrona" : "Atak")) +
          "</h3>" +
          q.state.stacks
            .filter((s) => s.side === j && s.alive > 0)
            .map(
              (u) =>
                "<p>" +
                (q.actor && key(q.actor) === key(u) ? "▶ " : "") +
                esc(unitName(current().battle, u)) +
                " <b>× " +
                esc(u.alive) +
                "</b><br><small>Pole " +
                esc(u.hex) +
                " · HP " +
                esc(u.maxHp - u.healthLost) +
                " / " +
                esc(u.maxHp) +
                "</small></p>",
            )
            .join("") +
          "</div>",
      )
      .join("");
    $("training").showModal();
    let report = $("report");
    if (!eligible(q)) {
      report.textContent =
        "Wybierz moment przed ruchem gracza. Użyj przycisku „Następna tura gracza” lub cofnij analizę.";
      return;
    }
    if (!local) {
      report.textContent =
        "Otwórz Start-H3Cast.pyw, aby przekazać stan do lokalnego startera.";
      return;
    }
    report.textContent = "Sprawdzam pozycję…";
    try {
      let r = await post("stage", q);
      if (rid !== requestId) {
        post("cancel", r).catch(() => {});
        return;
      }
      ticket = r.ticket;
      while (r.status === "waiting" || r.status === "received") {
        report.textContent =
          r.status === "waiting"
            ? "Oczekiwanie na odbiór przez moduł gry…"
            : "Sprawdzam pozycję w odbiorniku…";
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (rid !== requestId) return;
        r = await post("status", { ticket });
        if (rid !== requestId) return;
      }
      report.textContent =
        r.status === "decoded"
          ? "Biblioteka x86 potwierdziła pozycję, liczebność i HP aktywnego oddziału. Odbiornik działa poza HotA. Gra nie przejęła tury."
          : r.status === "playing"
            ? "Moduł potwierdził ruch w HotA."
            : r.status === "disconnected"
              ? "Starter sprawdził stan. HotA nie odebrała pozycji — brak zgodnego modułu gry."
              : r.status === "mismatch"
                ? "Stan tury w grze jest inny. Nie potwierdzono kontroli."
                : "Nie otrzymano potwierdzenia z gry.";
    } catch (e) {
      if (rid === requestId)
        report.textContent =
          e.message === "422"
            ? "Wykryto niespójny stan oddziałów."
            : "Utracono połączenie ze starterem.";
    }
  };
  $("back").onclick = () => $("training").close();
  $("training").onclose = () => {
    requestId++;
    if (ticket) post("cancel", { ticket }).catch(() => {});
    ticket = null;
  };
}
