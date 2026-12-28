const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const cases = [
  ["payment-net", "#summary", "XLM 25000000"],
  ["issuer-controls", "#metrics", "EUR, USD"],
  ["venue-volume", "#metrics", "90000000"],
];
const root = process.argv[2] || "http://127.0.0.1:8080/";
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 800 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(root).origin) {
        errors.push(url.origin);
        return route.abort();
      }
      return route.continue();
    });
    for (const [repo, selector, expected] of cases) {
      const url = root + "#demo/" + repo;
      await p.goto(url);
      await p.waitForFunction(
        (name) =>
          document.querySelector("#tool").textContent === name &&
          !document.querySelector("#walkthrough").hidden,
        repo,
      );
      assert.match(await p.innerText("#status"), /^Synthetic demo/);
      assert.ok(
        (await p.getAttribute("#task", "href")).endsWith(
          "/" + repo + "/issues/1",
        ),
      );
      if (repo === "payment-net") await p.selectOption("#account", "SHOP");
      assert.ok((await p.innerText(selector)).includes(expected), repo);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        375,
      );
      const event = p.waitForEvent("download");
      await p.click("#save");
      const download = await event;
      assert.equal(download.suggestedFilename(), repo + "-demo.snapshot.json");
      const file = await download.path();
      assert.deepEqual(
        JSON.parse(fs.readFileSync(file)),
        JSON.parse(
          fs.readFileSync(
            path.join(__dirname, "../docs/samples", repo + ".json"),
          ),
        ),
      );
      await p.fill("#search", "private-search");
      await p.setInputFiles("#file", file);
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.startsWith("Local"),
      );
      assert.ok(await p.isHidden("#walkthrough"));
      assert.equal(p.url(), url);
      console.log("Verified", repo);
    }
    await p.goBack();
    await p.waitForFunction(
      (name) =>
        document.querySelector("#tool").textContent === name &&
        !document.querySelector("#walkthrough").hidden,
      cases[1][0],
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
