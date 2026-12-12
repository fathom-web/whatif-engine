import { models } from "./models.js";
const name = (i) => models.rome.places[i][0];
const amount = (n) => (n > 0 && n < 0.05 ? "<0.1" : n.toFixed(1));
export function balances(grain, interactive = false) {
  return (
    `<h3>Grain reserves</h3>` +
    grain.cities
      .map(
        (c, i) =>
          `<${interactive ? "button" : "div"} class="reserve" data-place="${i}"><span>${name(i)}</span><meter min="0" max="${c.need * 2}" value="${Math.min(c.stock, c.need * 2)}"></meter><b>${amount(c.stock)}</b>${c.deficit > 0 ? `<em>Short ${amount(c.deficit)}</em>` : ""}</${interactive ? "button" : "div"}>`,
      )
      .join("") +
    `<p>Fictional lots · bars fill at two steps of demand.</p>`
  );
}
export function localHistory(frames, t, i) {
  const c = frames[t].grain.cities[i];
  const bars = frames.slice(0, t + 1).map((f) => f.grain.cities[i]);
  const scale = Math.max(...bars.map((city) => city.stock), c.need);
  const rows = [
    ["Opening stock", bars[Math.max(0, t - 1)].stock],
    ["Storage loss", -c.waste],
    ["Harvest", c.harvest],
    ["Imports", c.incoming],
    ["Exports", -c.outgoing],
    ["Consumed", -c.used],
  ];
  return `<h3>Grain reserves · ${amount(c.stock)} lots</h3>
 <div class="series" aria-label="Reserves over time">${bars.map((v, k) => `<i title="${models.rome.date(k)} · ${amount(v.stock)}" style="height:${(100 * v.stock) / scale}%"></i>`).join("")}</div>
 <p>${models.rome.date(0)} → ${models.rome.date(t)} · demand ${c.need} lots per step</p>
 ${t ? `<dl class="ledger">${rows.map(([key, n]) => `<dt>${key}</dt><dd>${amount(n)}</dd>`).join("")}</dl>` : ""}
 ${c.deficit ? `<p class="loss">Unmet demand · ${amount(c.deficit)} lots. This reduces the next harvest.</p>` : ""}
 <button id="supply-view" class="outline">Inspect shipments</button>`;
}
export function shipping(grain) {
  const active = grain.routes.filter((r) => r.flow > 0);
  return (
    balances(grain, true) +
    `<h3>Shipments this step</h3>
 ${grain.closed >= 0 ? `<p class="loss">${name(grain.closed)} is isolated from trade.</p>` : ""}
 ${active.length ? active.map((r) => `<p class="shipment">${name(r.from)} → ${name(r.to)} <b>${amount(r.flow)}</b></p>`).join("") : "<p>No transfers this step.</p>"}
 <details><summary>How grain moves</summary><p>Each decade loses 8% of stored grain. Harvest equals base yield × (0.75 + infrastructure / 250), reduced by 30% of the previous unmet demand fraction. Cities keep two steps of demand before sharing surplus. Routes carry up to 0.4 lots per capacity point. Closing a hub stops all its shipments. Concurrent requests scale down to available surplus and storage targets. Cities then consume up to demand.</p>
 <p>These are fictional lots. Shortages reduce the next local harvest. With grain feedback enabled, empire-wide unmet demand also reduces stability the next decade. Display values are rounded.</p></details>`
  );
}
export function isolation(selected) {
  return `<label>Isolate a trade hub<select id="closed"><option value="-1">All routes open</option>${models.rome.places.map(([n], i) => `<option value="${i}" ${selected === i ? "selected" : ""}>${n}</option>`).join("")}</select></label><p>An isolated city can still harvest and consume grain. All imports and exports stop from the next step.</p>`;
}

export function preview(rows, opening, previouslyClosed, city) {
  const end = rows.at(-1),
    date = models.rome.date;
  const max = Math.max(1, ...rows.flatMap((r) => r.paths.map((p) => p.stock)));
  const scale = Math.ceil(max / 10) * 10;
  const move = opening ? "Reopen" : "Isolate";
  const labels = ["Keep policy", move + " " + name(city)];
  const lines = labels
    .map((label, j) => {
      const points = rows.map(({ paths }, i) => [
        34 + (i * 420) / (rows.length - 1),
        108 - (94 * paths[j].stock) / scale,
      ]);
      return `<g class="path-${j}"><polyline points="${points.join(" ")}" fill="none" stroke="currentColor" stroke-width="2.5"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join("")}</g>`;
    })
    .join("");
  return `<details class="outlook">
  <summary>Compare policies through ${date(end.t)}</summary>
  <p>Projected reserves · fictional lots</p>
  <svg viewBox="0 0 472 140" aria-hidden="true">
  <path d="M34 14H454M34 61H454M34 108H454" stroke="#ffffff26"/>
  <g fill="#c2c8ce" font-size="12"><text x="0" y="18">${scale}</text><text x="0" y="112">0</text>
  <text x="34" y="134">${date(rows[0].t)}</text><text x="454" y="134" text-anchor="end">${date(end.t)}</text></g>
  ${lines}</svg>
  <div class="forecast">${labels
    .map((label, j) => {
      const unmet = rows.slice(1).reduce((n, r) => n + r.paths[j].short, 0);
      const first = rows.slice(1).find((r) => r.paths[j].short > 0);
      return `<section><b class="path-${j}">${label}</b>
     <p>${amount(end.paths[j].stock)} lots left<br>${amount(unmet)} lots unmet<br>Stability ${end.paths[j].stability.toFixed(1)}</p>
     ${first ? `Shortfall in ${date(first.t)}` : "Demand met throughout"}</section>`;
    })
    .join("")}</div>
  <p>Both projections start here with the same seed. Unmet demand adds up over the next ${rows.length - 1} steps. Other figures show the final step. ${!opening && previouslyClosed >= 0 ? `Isolating ${name(city)} reopens ${name(previouslyClosed)}.` : ""} These are modeled alternatives, not historical predictions.</p>
  </details>`;
}
