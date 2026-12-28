const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  try {
    const org = "OrbitAnchorLab";
    const p = await b.newPage({ viewport: { width: 1200, height: 940 } });
    p.on("pageerror", (e) => console.log("ERROR", e.message));
    p.on("requestfailed", (r) => console.log(r.url(), r.failure()));
    await p.goto(process.argv[2] || "http://localhost:8080/");
    for (let i = 0; i < 3; i++) {
      if (i) await p.locator("nav button").nth(i).click();
      await p.waitForSelector("#save:enabled", { timeout: 35000 });
      console.log(
        org,
        i,
        await p.innerText("#status"),
        await p.innerText("#count"),
      );

      const download = p.waitForEvent("download");
      await p.click("#save");
      const file = await (await download).path();
      await p.setInputFiles("#file", file);
      await p.waitForFunction(() =>
        document.querySelector("#status").textContent.startsWith("Local"),
      );
      if (!i) {
        if ((await p.locator("#account option").count()) > 1) {
          await p.selectOption("#account", { index: 1 });
          if (!(await p.locator("#entries td").count()))
            throw Error("Missing statement");
        }
      }
      if (i) {
        if (!(await p.isVisible("#breakdown")) || !(await p.innerText("#note")))
          throw Error("Missing breakdown");
        if (await p.isVisible("#setting")) await p.fill("#setting", "2");
        if (!(await p.innerText("pre")).includes("--"))
          throw Error("Missing CLI mode");
      }
      await p.fill("#search", "xyz-no-match");
      if (!/^0 of/.test(await p.innerText("#count"))) throw Error("search");
      await p.setViewportSize({ width: 375, height: 800 });
      if (await p.evaluate(() => document.documentElement.scrollWidth > 375))
        throw Error("overflow " + org);
    }
  } finally {
    await b.close();
  }
})();
