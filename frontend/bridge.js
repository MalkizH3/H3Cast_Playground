import { local, post, displayGame } from "./installation.js";
import { $, esc } from "./dom.js";
import { key, sides, unitName } from "../core/units.js";
import { freezeTurn, eligible } from "../core/turn.js";
import { footprint } from "./geometry.js";
import { openPractice, closePractice, isHotSeat } from "./practice.js";
import { auditTurn } from "../core/audit.js";
export function connect(current, stop) {
  let ticket = null,
    requestId = 0;
  async function ping() {
    let el = $("bridge");
    try {
      let info = await post("ping");
      displayGame(info);
      el.textContent = info.engine
        ? "Moduł gry połączony"
        : info.receiver
          ? "Odbiornik x86 · poza grą"
          : "Starter · brak odbiornika";
      el.title = info.existing ? "Gra była już uruchomiona." : "Sesja lokalna";
    } catch {
      displayGame(null);
      el.textContent = local ? "Starter nie odpowiada" : "Podgląd bez startera";
    }
  }
  $("refresh").onclick = ping;
  $("refresh").hidden = !local;
  if (local) setInterval(ping, 6000);
  ping();
  $("take").onclick = async () => {
    stop();
    const q = freezeTurn(current().battle, current().index),
      hotseat = isHotSeat(q.initial),
      rid = ++requestId;
    $("takeTitle").textContent =
      (q.index === 0 ? "Początek walki" : "Po akcji " + q.index) +
      " · " +
      (q.state.tacticsPhase
        ? "Taktyka"
        : "Runda " + ((q.state.round ?? 0) + 1));
    $("aim").textContent = q.ended
      ? "Walka zakończona. Cofnij się do wcześniejszej akcji."
      : q.actor
        ? (hotseat
            ? q.actor.side
              ? "Ruch obrońcy"
              : "Ruch atakującego"
            : q.actor.side === q.side
              ? "Ruch gracza"
              : "Ruch przeciwnika") +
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
          (hotseat
            ? j
              ? "Obrona · "
              : "Atak · "
            : j === q.side
              ? "Ty · "
              : "") +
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
                "</b><br><small>" +
                (footprint(u).length === 2 ? "Pola " : "Pole ") +
                esc(footprint(u).join(" + ")) +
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
    $("audit").replaceChildren(
      ...auditTurn(q).map(({ label, value, known }) => {
        const row = document.createElement("div");
        const title = document.createElement("span");
        const result = document.createElement("strong");
        title.textContent = label;
        result.textContent = value;
        result.className = known ? "known" : "uncertain";
        row.append(title, result);
        return row;
      }),
    );
    openPractice(q, current().battle.ringCandidates);
    $("training").showModal();
    $("training").scrollTop = 0;
    let report = $("report");
    if (q.initial.siege !== "none") {
      report.textContent =
        "Trening oblężenia korzysta z osobnego scenariusza HotA. Diagnostyka pozycji dotyczy bitew polowych.";
      return;
    }
    if (!eligible(q)) {
      report.textContent =
        "Diagnostyka odbiornika wymaga momentu przed ruchem obserwowanego gracza.";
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
            ? "Czekam na odbiornik…"
            : "Sprawdzam pozycję w odbiorniku…";
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (rid !== requestId) return;
        r = await post("status", { ticket });
        if (rid !== requestId) return;
      }
      report.textContent =
        r.status === "decoded"
          ? "Biblioteka x86 potwierdziła zgodność danych obu armii i bohaterów. Wynik ustawienia w grze sprawdzisz w sekcji treningu."
          : r.status === "playing"
            ? "Moduł potwierdził ruch w HotA."
            : r.status === "disconnected"
              ? "Brak połączenia z odbiornikiem diagnostycznym x86."
              : r.status === "mismatch"
                ? "Odbiornik zwrócił inne dane. Nie potwierdzono kontroli."
                : "Brak potwierdzenia odbioru.";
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
    closePractice();
    requestId++;
    if (ticket) post("cancel", { ticket }).catch(() => {});
    ticket = null;
  };
}
