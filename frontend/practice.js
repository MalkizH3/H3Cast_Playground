import { $ } from "./dom.js";
import { local, post } from "./installation.js";

const messages = {
  preparing: "Przygotowuję osobną instalację treningową…",
  menu: "Czekam na menu HotA…",
  focus:
    "Przełącz się na treningową HotA (800 × 600) przez Alt+Tab, aby kontynuować.",
  single: "Wybieram grę jednoosobową…",
  scenario: "Sprawdzam scenariusz Playground…",
  world: "Rozpoczynam starcie…",
  battle: "Czekam na ekran walki…",
  ready:
    "Walka otwarta w HotA. Aby zacząć kolejną, zamknij okno treningowe gry.",
};
let generation = 0,
  running = false;
export function closePractice() {
  ++generation;
  if (running) post("practice-cancel").catch(() => {});
  running = false;
}
export function openPractice(q) {
  const tile = q.initial.practiceTile;
  $("terrainHint").textContent = tile
    ? "Pole celu (" + tile.x + ", " + tile.y + ") · teren eksperymentalny."
    : "Brak jednoznacznego pola celu · teren zastępczy.";
  const id = ++generation;
  const available =
    !q.ended &&
    q.initial.siege === "none" &&
    [0, 1].every((s) =>
      q.state.stacks.some((u) => u.side === s && u.alive > 0),
    );
  const status = $("practiceState");
  const buttons = (busy) => {
    $("fight").disabled = !local || busy || !available;
    $("demo").disabled = !local || busy;
    $("back").textContent = busy ? "Przerwij uruchamianie" : "Wróć do analizy";
  };
  buttons(false);
  status.textContent = !local
    ? "Otwórz Start-H3Cast.pyw, aby zagrać w HotA."
    : !available
      ? "Wybierz wcześniejszą klatkę bitwy polowej z dwiema armiami."
      : q.side === 1
        ? "Poprowadzisz obrońcę z powtórki po lewej stronie."
        : "";
  async function start(mode) {
    if (running || generation !== id) return;
    running = true;
    buttons(true);
    status.textContent = messages.preparing;
    try {
      let result = await post(
        "practice",
        mode === "demo" ? { mode } : { mode, frame: q },
      );
      while (id === generation) {
        status.textContent =
          result.error ||
          messages[result.state] ||
          "Okno treningowe zamknięte.";
        if (!result.busy) break;
        await new Promise((resolve) => setTimeout(resolve, 450));
        if (id !== generation) return;
        result = await post("practice-status");
      }
    } catch (e) {
      if (id === generation)
        status.textContent =
          e.message === "422"
            ? "Ten skład lub bohater wykracza poza obsługiwany zakres treningu."
            : "Nie można połączyć się ze starterem 0.8. Uruchom go ponownie.";
    } finally {
      if (id === generation) {
        running = false;
        buttons(false);
      }
    }
  }
  $("fight").onclick = () => start("replay");
  $("demo").onclick = () => start("demo");
}
