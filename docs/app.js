const lessons = {
  "payment-net": [
    "Reconcile a payment account",
    "Select SHOP. Two successful payments leave a net credit of 2.5 XLM (25,000,000 units). The failed payment is excluded.",
  ],
  "issuer-controls": [
    "Compare two USD issuers",
    "BANK has 15 authorized trustlines across EUR and USD. The four USD trustlines at TRUST belong to a different issuer.",
  ],
  "venue-volume": [
    "Reconcile reversed trades",
    "The two order book fills combine to 9 USD:BANK and 3 XLM. The pool fill remains separate. The table reports integer units of 0.0000001.",
  ],
};
const tools = [
  [
    "Payments",
    "payment-net",
    "payments",
    "Reconcile direct payments by account and asset.",
  ],
  [
    "Issuer controls",
    "issuer-controls",
    "assets",
    "Inspect authorization flags and trustline counts.",
  ],
  [
    "Market activity",
    "venue-volume",
    "trades",
    "Compare trading venues by ordered asset pair.",
  ],
];
const $ = (id) => document.getElementById(id),
  org = document.querySelector("header strong").textContent;
let index,
  serial = 0,
  current,
  dataRows = [],
  filename;
function element(tag, text) {
  const x = document.createElement(tag);
  x.textContent = text;
  return x;
}
function need(condition) {
  if (!condition)
    throw Error(
      "Unexpected data. Open a matching Horizon response for this tab.",
    );
}
const num = (x) => Number(x).toLocaleString("en-US");
function field(x) {
  need(typeof x === "string" && x.length);
  return x;
}
function whole(x) {
  need(/^\d+$/.test(x) && Number.isSafeInteger(+x));
  return Number(x);
}
function group(labels) {
  const counts = new Map();
  for (const k of labels) counts.set(k, (counts.get(k) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 15);
}
function table() {
  const q = $("search").value.trim().toLowerCase();
  const body = document.querySelector("#primary tbody");
  if (!body) return;
  const rows = dataRows.filter((row) =>
    row.join(" ").toLowerCase().includes(q),
  );
  body.replaceChildren();
  for (const row of rows) {
    const tr = element("tr", "");
    for (const v of row) {
      const s = String(v),
        cell = element(
          "td",
          s.length > 42 ? s.slice(0, 16) + "…" + s.slice(-8) : s,
        );
      cell.title = s;
      if (s.length > 42) {
        cell.tabIndex = 0;
        cell.onclick = () => (cell.textContent = s);
        cell.onfocus = cell.onclick;
      }
      tr.append(cell);
    }
    body.append(tr);
  }
  $("count").textContent =
    rows.length +
    " of " +
    dataRows.length +
    " rows · Filter applies to the table only";
}
function show(raw, label) {
  const rows = raw?._embedded?.records;
  if (tools[index][2] !== "fee_stats")
    need(Array.isArray(rows) && rows.length <= 2000);
  const [cards, title, points, heads, items] = report(raw, rows);
  $("cards").replaceChildren(
    ...cards.map(([k, v]) => {
      const div = element("div", k);
      div.append(element("strong", v));
      return div;
    }),
  );
  $("chartTitle").textContent = title;
  const max = Math.max(1, ...points.map((p) => p[1]));
  $("axis").textContent = points.length
    ? "MAX " + num(Math.max(...points.map((p) => p[1])))
    : "NO DATA";
  $("chart").replaceChildren();
  const labels = $("labels");
  labels.replaceChildren();
  for (const idx of new Set([
    0,
    Math.floor(points.length / 2),
    points.length - 1,
  ])) {
    if (points[idx]) labels.append(element("span", points[idx][0]));
  }
  for (const [k, v] of points) {
    const b = element("button", "");
    b.style.height = (v ? Math.max(1, (100 * v) / max) : 0) + "%";
    b.title = k + " · " + num(v);
    b.setAttribute("aria-label", b.title);
    b.onclick =
      b.onfocus =
      b.onmouseenter =
        () => ($("axis").textContent = b.title);
    $("chart").append(b);
  }
  $("tableTitle").textContent = tools[index][0];
  const tr = element("tr", "");
  tr.append(...heads.map((h) => element("th", h)));
  const head = element("thead", "");
  head.append(tr);
  $("primary").replaceChildren(head, element("tbody", ""));
  dataRows = items;
  table();
  if (index === 0) inspect(rows);
  else breakdown(raw, items);
  current = raw;
  $("save").disabled = false;
  $("status").textContent =
    label + (rows ? " · " + rows.length + " records" : "");
}
function clear() {
  $("analysis").hidden = true;
  $("breakdown").hidden = true;
  $("metrics").replaceChildren();
  $("walkthrough").hidden = true;
  document.querySelector("pre").textContent = "";
  current = null;
  dataRows = [];
  $("save").disabled = true;
  $("search").value = "";
  for (const id of ["cards", "chart", "chartTitle", "axis", "count", "labels"])
    $(id).replaceChildren();
  $("primary").replaceChildren();
  $("tableTitle").textContent = tools[index][0];
}
async function load(file) {
  const id = ++serial;
  clear();
  const network = $("net").value;
  const [, repo, path] = tools[index];
  const demo = !file && network === "Demo";
  $("status").textContent = file
    ? "Reading snapshot…"
    : "Loading " + network + "…";
  try {
    if (file && file.size > 32 * 1024 * 1024)
      throw Error("Snapshot exceeds 32 MiB.");
    const url =
      "https://horizon" +
      (network === "Testnet" ? "-testnet" : "") +
      ".stellar.org/" +
      path +
      (path === "fee_stats"
        ? ""
        : "?order=desc&limit=100" +
          (path === "transactions" ? "&include_failed=true" : ""));
    const res =
      file ||
      (await fetch(demo ? "samples/" + repo + ".json" : url, {
        signal: AbortSignal.timeout(30000),
        cache: "no-store",
      }));
    if (!file && !res.ok) throw Error("Horizon HTTP " + res.status);
    const raw = JSON.parse(await res.text());
    if (id !== serial) return;
    filename =
      repo + "-" + (file ? "local" : network.toLowerCase()) + ".snapshot.json";
    document.querySelector("pre").textContent =
      "stellar-" + repo + " < " + filename;
    if (demo && $("limit")) $("limit").value = 10;
    show(
      raw,
      file
        ? "Local snapshot · network unknown"
        : demo
          ? "Synthetic demo"
          : network +
            " · fetched " +
            new Date().toISOString().slice(11, 19) +
            " UTC",
    );
    if (demo) {
      $("walkthrough").hidden = false;
      $("lesson").textContent = lessons[repo][0];
      $("tip").textContent = lessons[repo][1];
    }
  } catch (e) {
    if (id === serial) {
      clear();
      $("status").textContent = file
        ? "Cannot read this snapshot. Check the tab, format and size (32 MiB, 2,000 rows max)."
        : demo
          ? "Demo unavailable. Refresh to retry."
          : "Horizon unavailable. Choose Demo or open a snapshot.";
    }
  }
}
function select(i) {
  index = i;
  document
    .querySelectorAll("nav button")
    .forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  const [, repo, , detail] = tools[i];
  $("tool").textContent = repo;
  $("detail").textContent =
    detail +
    " Download the JSON and run the installed command for the full report.";
  $("source").href = "https://github.com/" + org + "/" + repo;
  $("task").href = $("source").href + "/issues/1";
  $("contribute").href = $("source").href + "/blob/main/CONTRIBUTING.md";
  $("release").href = $("source").href + "/releases/tag/v0.2.0";
  load();
}
tools.forEach(([name], i) => {
  const b = element("button", name);
  b.onclick = () => route(i);
  document.querySelector("nav").append(b);
});
$("refresh").onclick = () => load();
$("net").onchange = () => route(index);
$("search").oninput = table;
$("open").onclick = () => $("file").click();
$("file").onchange = (e) => {
  if (e.target.files.length) load(e.target.files[0]);
  e.target.value = "";
};
$("save").onclick = () => {
  const a = element("a", "");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(current)], { type: "application/json" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
function asset(x, p = "") {
  return field(x[p + "asset_type"]) === "native"
    ? "XLM"
    : field(x[p + "asset_code"]) + ":" + field(x[p + "asset_issuer"]);
}
function report(raw, r) {
  if (index === 0) {
    const list = [];
    const accounts = new Set();
    for (const x of r) {
      if (field(x.type) !== "payment" || x.transaction_successful !== true)
        continue;
      list.push([asset(x), field(x.amount), field(x.from), field(x.to)]);
      accounts.add(x.from);
      accounts.add(x.to);
    }
    return [
      [
        ["Direct payments", list.length],
        ["Accounts", accounts.size],
        ["Other / failed", r.length - list.length],
      ],
      "Operation counts by type",
      group(r.map((x) => x.type)),
      ["Asset", "Amount", "From", "To"],
      list,
    ];
  }
  if (index === 1) {
    const list = r
      .map((x) => [
        asset(x),
        whole(x.accounts.authorized),
        ...[
          "auth_required",
          "auth_revocable",
          "auth_clawback_enabled",
          "auth_immutable",
        ].map((k) =>
          typeof x.flags[k] === "boolean"
            ? x.flags[k]
              ? "Yes"
              : "No"
            : "Unknown",
        ),
      ])
      .sort((a, b) => b[1] - a[1]);
    return [
      [
        ["Assets", list.length],
        ["Approval required", list.filter((x) => x[2] === "Yes").length],
        ["Clawback enabled", list.filter((x) => x[4] === "Yes").length],
      ],
      "Top assets · authorized trustlines",
      list.slice(0, 15).map((x) => [x[0].slice(0, 12), x[1]]),
      ["Asset", "Authorized", "Required", "Revocable", "Clawback", "Immutable"],
      list,
    ];
  }
  const list = uniqueRows(r, "id").map((x) => [
    asset(x, "base_"),
    asset(x, "counter_"),
    field(x.trade_type),
    field(x.base_amount),
    field(x.counter_amount),
  ]);
  const pairs = list.map((x) => x[0] + "/" + x[1]);
  const short = (s) =>
    s.split(":")[0] + (s.includes(":") ? "·" + s.slice(-4) : "");
  return [
    [
      ["Trade fills", list.length],
      ["Ordered pairs", new Set(pairs).size],
      ["Pool fills", list.filter((x) => x[2] === "liquidity_pool").length],
    ],
    "Top pairs · number of fills",
    group(pairs).map(([k, v]) => [k.split("/").map(short).join("/"), v]),
    ["Base", "Counter", "Venue", "Base amount", "Counter amount"],
    list,
  ];
}

function navigate() {
  const [, source, repo] =
    location.hash.match(/^#(demo|mainnet|testnet)\/([a-z-]+)$/) || [];
  const i = tools.findIndex((t) => t[1] === repo);
  $("net").value =
    i < 0 ? "Mainnet" : source[0].toUpperCase() + source.slice(1);
  select(i < 0 ? 0 : i);
}
function route(i) {
  const hash = "#" + $("net").value.toLowerCase() + "/" + tools[i][1];
  if (location.hash === hash) navigate();
  else location.hash = hash;
}
window.addEventListener("hashchange", navigate);
navigate();

function details(headers, rows, container = $("entries")) {
  container.replaceChildren();
  if (!rows.length) return;
  const grid = element("table", "");
  for (const [i, row] of [headers, ...rows].entries()) {
    const tr = element("tr", "");
    tr.append(...row.map((value) => element(i === 0 ? "th" : "td", value)));
    grid.append(tr);
  }
  container.append(grid);
}

function inspect(rows) {
  const accounts = new Set(),
    seen = new Map(),
    payments = [];
  for (const row of rows) {
    if (row.id != null) {
      need(typeof row.id === "string" && row.id);
      const repr = JSON.stringify(row);
      if (seen.has(row.id)) {
        need(seen.get(row.id) === repr);
        continue;
      }
      seen.set(row.id, repr);
    }
    if (row.type !== "payment") continue;
    need(typeof row.transaction_successful === "boolean");
    if (!row.transaction_successful) continue;
    const [whole, part = ""] = row.amount.split(".");
    need(/^[0-9]{1,12}(?:\.[0-9]{1,7})?$/.test(row.amount));
    const amount = BigInt(whole) * 10000000n + BigInt(part.padEnd(7, "0"));
    need(amount <= 9223372036854775807n);
    accounts.add(row.from);
    accounts.add(row.to);
    payments.push({ row, amount });
  }
  const selector = $("account");
  selector.replaceChildren(
    new Option("Select an account", ""),
    ...[...accounts].sort().map((a) => new Option(a, a)),
  );
  selector.disabled = !accounts.size;
  $("analysis").hidden = false;
  const update = () => {
    const account = selector.value;
    const totals = new Map(),
      entries = [];
    for (const { row, amount } of payments) {
      if (!account || !(row.from === account || row.to === account)) continue;
      const key = asset(row);
      const delta =
        (row.to === account ? amount : 0n) -
        (row.from === account ? amount : 0n);
      totals.set(key, (totals.get(key) || 0n) + delta);
      entries.push([
        delta.toString(),
        key,
        row.from === account ? row.to : row.from,
        row.id ?? "—",
      ]);
    }
    $("summary").textContent = account
      ? "Net in units of 0.0000001 · " +
        [...totals].map(([k, v]) => k + " " + v).join(" · ")
      : accounts.size
        ? "Choose an account to see signed direct payments within this sample."
        : "No successful direct payments in this sample.";
    details(["Delta", "Asset", "Counterparty", "Operation"], entries);
    document.querySelector("pre").textContent =
      "stellar-payment-net" +
      (/^[A-Z0-9]+$/.test(account) ? " --account " + account : "") +
      " < " +
      filename;
  };
  selector.onchange = update;
  update();
}

function uniqueRows(rows, key) {
  const seen = new Map();
  return rows.filter((row) => {
    const id = row[key];
    if (id == null) return true;
    need(typeof id === "string" && id.length);
    const signature = JSON.stringify(
      Object.entries(row).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
    if (seen.has(id)) {
      need(seen.get(id) === signature);
      return false;
    }
    seen.set(id, signature);
    return true;
  });
}

function command(options) {
  document.querySelector("pre").textContent =
    "stellar-" +
    tools[index][1] +
    (options ? " " + options : "") +
    " < " +
    filename;
}

function quantity(value) {
  need(/^[0-9]{1,12}(?:\.[0-9]{1,7})?$/.test(value));
  const [n, f = ""] = value.split(".");
  const total = BigInt(n) * 10000000n + BigInt(f.padEnd(7, "0"));
  need(total <= 9223372036854775807n);
  return total;
}
function breakdown(raw, items) {
  $("breakdown").hidden = false;
  const groups = new Map();
  if (index === 1) {
    $("heading").textContent = "Issuer inventory";
    for (const row of raw._embedded.records) {
      const issuer = field(row.asset_issuer),
        code = field(row.asset_code);
      const assets = groups.get(issuer) || new Map();
      const count = whole(row.accounts.authorized);
      const flags = Object.entries(row.flags);
      need(flags.every(([, v]) => typeof v === "boolean"));
      const enabled = flags
        .filter(([, v]) => v)
        .map(([k]) => k)
        .sort();
      const item = { count, enabled };
      if (assets.has(code))
        need(JSON.stringify(assets.get(code)) === JSON.stringify(item));
      assets.set(code, item);
      groups.set(issuer, assets);
    }
    const rows = [...groups].map(([issuer, assets]) => [
      issuer,
      [...assets.keys()].sort().join(", "),
      [...assets.values()].reduce((n, x) => n + BigInt(x.count), 0n),
    ]);
    rows.sort((a, b) => Number(b[2] - a[2]));
    $("note").textContent =
      rows.length +
      " issuers · Trustline totals can include the same holder across assets.";
    details(["Issuer", "Codes", "Authorized trustlines"], rows, $("metrics"));
    command("--by-issuer");
  } else {
    $("heading").textContent = "Combined trading pairs";
    for (const [a, b, venue, x, y] of items) {
      const reverse = a > b;
      const pair = reverse ? b + "/" + a : a + "/" + b;
      const venues = groups.get(pair) || new Map();
      const amounts = venues.get(venue) || [0n, 0n];
      amounts[0] += quantity(reverse ? y : x);
      amounts[1] += quantity(reverse ? x : y);
      venues.set(venue, amounts);
      groups.set(pair, venues);
    }
    const rows = [];
    for (const [pair, venues] of groups) {
      for (const [venue, [base, counter]] of venues)
        rows.push([pair, venue, base, counter]);
    }
    $("note").textContent =
      groups.size +
      " normalized pairs · Reverse fills combined by identifier. Amounts use units of 0.0000001.";
    details(
      ["Base / counter", "Venue", "Base units", "Counter units"],
      rows,
      $("metrics"),
    );
    command("--merge-reverse");
  }
}
