# OrbitAnchorLab website

Serve the dashboard with `python3 -m http.server 8080 --directory docs` and visit http://localhost:8080. GitHub Pages serves docs on main. The organization overview lives in profile/README.md.

Test both networks, the JSON download and offline replay for each view. Local snapshots stay in browser memory. The UI presents a sample and the linked CLI provides the full analysis.

Licensed under Apache-2.0.

## Live browser check

With the local server running, install the test browser and run the smoke test in another terminal.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

Pass the public dashboard URL as the first argument to test a deployment. The test uses public Horizon responses and checks the JSON download, local replay, search and mobile width. Network failures can interrupt the run.

## Check the synthetic demos

With the same server and browser installed, run `node tests/demo.cjs`. This test blocks requests outside the dashboard origin. It checks the three sample reports, contributor links, mobile width, JSON downloads, local replay and browser history.

Share a demo by selecting **Demo** and a report, then copying the URL. Links encode the source and report only. A local upload stays in browser memory. Sharing the URL after an upload opens the selected public source.

Keep sample files under `docs/samples` synthetic. If a sample changes, check its expected output against the matching Python tool and update the walkthrough and test.
