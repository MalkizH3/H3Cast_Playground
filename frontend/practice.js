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
  deploying:
    "Sprawdzam pozycje obu armii w HotA. Zaczekaj z rozpoczęciem bitwy…",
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
    ? "Pole walki z powtórki (" + tile.x + ", " + tile.y + ")."
    : "Brak jednoznacznego pola celu · teren zastępczy.";
  const id = ++generation;
  const available =
    !q.ended &&
    q.initial.siege === "none" &&
    [0, 1].every((s) =>
      q.state.stacks.some((u) => u.side === s && u.alive > 0),
    );
  const status = $("practiceState");
  const deploy = $("deploy");
  const skip = $("skipTactics");
  const level = (s) =>
    q.heroes?.[["attacker", "defender"][s]]?.secondarySkills?.find(
      (v) => v.skill === 19,
    )?.level ?? 0;
  const training = level(q.side) <= level(1 - q.side);
  const describe = () => {
    $("skipOption").hidden = !deploy.checked;
    if (deploy.checked && skip.checked) {
      const resume = q.actor?.side === q.side && !q.state.tacticsPhase;
      $("deploymentHint").textContent =
        "Trening bez Taktyki dla obu stron. " +
        (resume
          ? "Po rozstawieniu armii sterowanie otrzyma oddział z pola " +
            q.actor.hex +
            " w rundzie " +
            (q.state.round + 1) +
            "."
          : "Przeniesiemy pozycje i HP. Aby odtworzyć aktywny oddział, wybierz moment ruchu gracza po Taktyce.") +
        " Jeśli komputer ruszy pierwszy, przerwiemy ustawianie.";
      return;
    }
    $("deploymentHint").textContent = deploy.checked
      ? "Starter ustawi ocalałe oddziały w fazie Taktyki. Kolejkę i rundę ustali gra." +
        (training
          ? " Na potrzeby treningu podniesie poziom Taktyki bohatera."
          : "") +
        (q.side === 1 ? " Dla obrońcy zachowujemy oryginalne pola." : "")
      : "HotA ustawi ocalałe oddziały w szyku startowym z pełnym zdrowiem.";
  };
  deploy.onchange = skip.onchange = describe;
  describe();
  const buttons = (busy) => {
    skip.disabled = deploy.disabled = !local || busy || !available;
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
        ? "Poprowadzisz obrońcę z powtórki jako stronę atakującą."
        : "";
  async function start(mode) {
    if (running || generation !== id) return;
    running = true;
    buttons(true);
    status.textContent = messages.preparing;
    try {
      let result = await post(
        "practice",
        mode === "demo"
          ? { mode }
          : {
              mode,
              frame: q,
              deploy: deploy.checked,
              skipTactics: skip.checked,
            },
      );
      while (id === generation) {
        status.textContent =
          result.error ||
          messages[result.state] ||
          "Okno treningowe zamknięte.";
        if (!result.busy) {
          if (result.state === "ready" && result.placement) {
            const p = result.placement;
            status.textContent =
              "Walka otwarta w HotA. Potwierdzono pozycje " +
              p.total +
              "/" +
              p.total +
              " i HP " +
              p.hp +
              "/" +
              p.total +
              " oddziałów. " +
              (p.effectsMismatch
                ? "Różnice w efektach czarów dotyczą " +
                  p.effectsMismatch +
                  " oddziałów. "
                : "") +
              (p.actorSlot != null
                ? "Runda " +
                  p.round +
                  " · ruch oddziału z pola " +
                  q.actor.hex +
                  "."
                : p.skipTactics
                  ? "HotA wybrała pierwszy oddział."
                  : "Zatwierdź „Tactics Phase”, potem wybierz „Start Combat”.");
          } else if (
            result.state === "ready" &&
            mode === "replay" &&
            deploy.checked
          ) {
            status.textContent =
              "Walka otwarta bez potwierdzenia pozycji. Uruchom ponownie starter 0.9.";
          }
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 450));
        if (id !== generation) return;
        result = await post("practice-status");
      }
    } catch (e) {
      if (id === generation)
        status.textContent =
          e.message === "422"
            ? "Nie można odtworzyć tej klatki. Spróbuj wyłączyć rozmieszczanie lub wybierz inną akcję."
            : "Nie można połączyć się ze starterem 0.9. Uruchom go ponownie.";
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
