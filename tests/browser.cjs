const assert = require("node:assert/strict"),
  fs = require("fs");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
(async () => {
  const br = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  try {
    const p = await br.newPage({ viewport: { width: 1360, height: 875 } }),
      errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(15000);
    await p.goto(process.argv[2]);
    await p.waitForSelector("#list button");
    assert.equal(await p.locator("#list button").count(), 9);
    await p.click("#take");
    assert.equal(await p.isChecked("#deploy"), true);
    assert.equal(await p.isChecked("#skipTactics"), true);
    assert.match(await p.innerText("#deploymentHint"), /bez Taktyki/);
    await p.uncheck("#skipTactics");
    await p.uncheck("#deploy");
    assert.match(await p.innerText("#deploymentHint"), /szyku startowym/);
    await p.check("#deploy");
    assert.match(await p.innerText("#deploymentHint"), /Taktyki/);
    await p.check("#skipTactics");
    await p.click("#handoff summary");
    await p.waitForFunction(() =>
      document.querySelector("#report").textContent.includes("Biblioteka x86"),
    );
    assert.match(await p.innerText("#audit"), /Mana 50/);
    assert.match(await p.innerText("#report"), /Wynik ustawienia w grze/);
    if (process.env.HOTA_LIVE_TEST) {
      await p.waitForFunction(() =>
        document
          .querySelector("#process")
          .textContent.includes("wykryto proces"),
      );
    }
    if (process.env.HOTA_DATA) {
      await p.click("#refresh");
      await p.screenshot({ path: "local/diagnostics.png" });
    }
    await p.click("#back");
    await p.click("#jump");
    assert.match(await p.innerText("#step"), /1 \/ 53/);
    await p.click("#prev");
    if (process.env.HOTA_DATA) {
      assert.equal(
        await p.locator("#folder").evaluate((e) => e.files.length),
        0,
      );
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.includes("komplet"),
      );
      assert.ok((await p.locator("#map image").count()) >= 9);
    }
    await p.click("#next");
    await p.waitForFunction(() =>
      document.querySelector("#step").textContent.includes("1 / 53"),
    );
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    const v = JSON.parse(fs.readFileSync(await file.path()));
    assert.equal(v.index, 1);
    assert.equal(v.state.stacks.length, 9);
    if (process.env.HOTA_PRACTICE_TEST) {
      await p.locator("#slider").fill("24");
      assert.match(await p.innerText("#step"), /24 \/ 53/);
      await p.click("#take");
      assert.match(
        await p.innerText("#deploymentHint"),
        /pola 171 w rundzie 3/,
      );
      await p.screenshot({ path: "local/practice-dialog.png" });
      await p.click("#fight");
      await p.waitForFunction(
        () => !document.querySelector("#fight").disabled,
        undefined,
        { timeout: 55000 },
      );
      assert.match(
        await p.innerText("#practiceState"),
        /Walka otwarta.*8\/8.*HP 8\/8/,
      );
      assert.match(await p.innerText("#practiceState"), /Runda 3.*pola 171/);
      await p.click("#back");
      assert.match(await p.innerText("#step"), /24 \/ 53/);
    }
    if (process.env.HOTA_DATA && !process.env.HOTA_PRACTICE_TEST) {
      await p.locator("#list button").nth(8).click();
      await p.locator("#slider").fill("35");
      await p.click("#take");
      assert.match(await p.innerText("#practiceMode"), /Hot Seat/);
      assert.equal(await p.isChecked("#useRing"), true);
      assert.match(await p.innerText("#ringHint"), /Clancy/);
      const posted = [];
      await p.route("**/practice", (route) => {
        posted.push(
          route.request().postDataJSON().frame.heroes.attacker.artifacts[7],
        );
        return route.fulfill({
          json: { state: "ready", hotseat: true, busy: false },
        });
      });
      await p.click("#fight");
      await p.uncheck("#useRing");
      await p.click("#fight");
      await p.waitForFunction(() => !document.querySelector("#fight").disabled);
      assert.deepEqual(posted, [{ artifact: 95 }, null]);
      await p.unroute("**/practice");
      await p.click("#back");
    }
    await p.selectOption("#match", "1");
    assert.equal(await p.locator("#list button").count(), 17);
    await p.click("#end");
    await p.click("#take");
    assert.match(await p.innerText("#aim"), /zakończona/);
    await p.click("#back");
    await p.goto(
      require("url").pathToFileURL(
        require("path").resolve("dist/Playground.html"),
      ).href,
    );
    await p.waitForSelector("#list button");
    await p.click("#take");
    await p.click("#handoff summary");
    assert.match(await p.innerText("#report"), /Start-H3Cast/);
    assert.ok(await p.isDisabled("#fight"));
    assert.equal(await p.locator("#refresh").isVisible(), false);
    await p.click("#back");
    if (process.env.HOTA_DATA) {
      await p.setInputFiles("#folder", process.env.HOTA_DATA);
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.includes("komplet"),
      );
      assert.ok((await p.locator("#map image").count()) >= 9);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Chrome OK: two matches, playback, snapshot, native bridge, end state, offline HTML",
    );
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 320));
  process.exitCode = 1;
});
