import { ringCorrections, trainingFrame } from "../core/equipment.js";
import { baseHp, label } from "./assets.js";
import { siegeType } from "./siege.js";
import { $ } from "./dom.js";
import { local, post } from "./installation.js";

const messages = {
  preparing: "Przygotowuję osobną instalację treningową…",
  menu: "Czekam na menu HotA…",
  focus:
    "Przełącz się na treningową HotA (800 × 600) przez Alt+Tab, aby kontynuować.",
  single: "Wybieram tryb gry…",
  multiplayer: "Otwieram menu gry wieloosobowej…",
  hotseat: "Wybieram lokalny Hot Seat…",
  rules: "Potwierdzam zasady rozgrywki…",
  redturn: "Rozpoczynam turę atakującego…",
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
export function isHotSeat(initial) {
  const [a, d] = [initial.attacker, initial.defender];
  return (
    [a, d].every((s) => s.heroId != null) ||
    ([a, d].every((s) => s.owner && s.owner !== "neutral") &&
      a.owner !== d.owner)
  );
}
export function openPractice(q, candidates) {
  const corrections = ringCorrections(q, candidates, baseHp);
  $("ringOption").hidden = !corrections.length;
  $("useRing").checked = corrections.length > 0;
  $("ringHint").textContent =
    corrections
      .map(
        ({ side, artifact }) =>
          (q.initial[side].hero?.name ||
            (side === "attacker" ? "Atakujący" : "Obrońca")) +
          " · Dodaj w treningu " +
          label("ar", artifact) +
          " (+1 HP).",
      )
      .join(" ") +
    " Przypuszczalny ekwipunek na podstawie HP i odczytów sprzed walki i po niej.";
  const tile = q.initial.practiceTile;
  const siege = siegeType(q.initial);
  const hotseat = isHotSeat(q.initial);
  const machines = q.state.stacks.some(
    (u) => u.alive > 0 && u.traits?.siegeWeapon,
  );
  const fresh = !!siege || machines;
  $("fight").textContent =
    (siege ? "Rozegraj oblężenie" : "Rozegraj w HotA") +
    (hotseat ? " · Hot Seat" : "");
  $("deployment").hidden = $("fieldHint").hidden = fresh;
  $("practiceMode").textContent = hotseat
    ? "Lokalny Hot Seat · obie strony sterowane na tym komputerze. Atakujący po lewej, obrońca po prawej."
    : "Trening jednoosobowy";
  const levelHint =
    tile?.level === 1
      ? " · podziemia (Z=1)"
      : tile?.level === 0
        ? " · powierzchnia (Z=0)"
        : "";
  $("terrainHint").textContent = siege
    ? siege.label + levelHint
    : tile
      ? "Pole walki z powtórki (" + tile.x + ", " + tile.y + ")" + levelHint
      : "Brak jednoznacznego pola celu · teren zastępczy.";
  const id = ++generation;
  const available =
    !q.ended &&
    (q.initial.siege === "none" || siege) &&
    [0, 1].every((s) =>
      q.state.stacks.some(
        (u) => u.side === s && u.alive > 0 && !u.traits?.siegeWeapon,
      ),
    );
  const status = $("practiceState");
  const deploy = $("deploy");
  const skip = $("skipTactics");
  const level = (s) =>
    q.heroes?.[["attacker", "defender"][s]]?.secondarySkills?.find(
      (v) => v.skill === 19,
    )?.level ?? 0;
  const first = hotseat ? 0 : q.side;
  const training = hotseat
    ? level(0) === level(1)
    : level(first) <= level(1 - first);
  const describe = () => {
    $("skipOption").hidden = fresh || !deploy.checked;
    if (siege) {
      $("deploymentHint").textContent =
        "Nowe oblężenie z liczebnością ocalałych oddziałów z wybranej akcji. HotA zacznie od pierwszej rundy z pełnym zdrowiem i całymi murami. Sama ustawi oddziały, bramę, manę i maszyny. Aktywne czary nie przechodzą.";
      return;
    }
    if (machines) {
      $("deploymentHint").textContent =
        "Maszyny wojenne obsłuży HotA. Walka zacznie się w szyku startowym od pierwszej rundy z ocalałymi oddziałami i pełnym HP. Gra ustali manę i kolejność ruchu. Aktywne czary nie przechodzą.";
      return;
    }
    if (deploy.checked && skip.checked) {
      const resume =
        q.actor &&
        (hotseat || q.actor.side === q.side) &&
        !q.state.tacticsPhase;
      $("deploymentHint").textContent =
        "Trening bez Taktyki dla obu stron. " +
        (resume
          ? "Po rozstawieniu armii sterowanie otrzyma oddział z pola " +
            q.actor.hex +
            " w rundzie " +
            (q.state.round + 1) +
            "."
          : "Przeniesiemy pozycje i HP. Aby odtworzyć aktywny oddział, wybierz moment ruchu gracza po Taktyce.") +
        (hotseat
          ? ""
          : " Jeśli komputer ruszy pierwszy, przerwiemy ustawianie.");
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
    $("useRing").disabled =
      skip.disabled =
      deploy.disabled =
        !local || busy || !available;
    $("fight").disabled = !local || busy || !available;
    $("demo").disabled = !local || busy;
    $("back").textContent = busy ? "Przerwij uruchamianie" : "Wróć do analizy";
  };
  buttons(false);
  status.textContent = !local
    ? "Otwórz Start-H3Cast.pyw, aby zagrać w HotA."
    : !available
      ? "Wybierz wcześniejszą akcję z dwiema armiami na obsługiwanym polu."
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
              frame: trainingFrame(q, $("useRing").checked ? corrections : []),
              deploy: !fresh && deploy.checked,
              skipTactics: skip.checked,
            },
      );
      while (id === generation) {
        status.textContent =
          result.error ||
          messages[result.state] ||
          "Okno treningowe zamknięte.";
        if (!result.busy) {
          if (result.state === "ready" && result.siege) {
            status.textContent =
              "Otwarto oblężenie w HotA" +
              (result.hotseat ? " · Hot Seat" : "") +
              ". Po treningu zamknij okno gry.";
          } else if (result.state === "ready" && result.placement) {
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
            !fresh &&
            deploy.checked
          ) {
            status.textContent =
              "Walka otwarta bez potwierdzenia pozycji. Uruchom ponownie starter 0.9.1.";
          }
          if (result.state === "ready" && result.hotseat && !result.siege)
            status.textContent = "Hot Seat · " + status.textContent;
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
            ? fresh
              ? "Nie można uruchomić treningu z tym składem. Wybierz inną akcję."
              : "Nie można odtworzyć tej klatki. Spróbuj wyłączyć rozmieszczanie lub wybierz inną akcję."
            : "Nie można połączyć się ze starterem 0.9.1. Uruchom go ponownie.";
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
