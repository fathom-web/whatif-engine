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
 <p>These are fictional lots. Grain affects the next local harvest, without changing global indices. Display values are rounded.</p></details>`
  );
}
export function isolation(selected) {
  return `<label>Isolate a trade hub<select id="closed"><option value="-1">All routes open</option>${models.rome.places.map(([n], i) => `<option value="${i}" ${selected === i ? "selected" : ""}>${n}</option>`).join("")}</select></label><p>An isolated city can still harvest and consume grain. All imports and exports stop from the next step.</p>`;
}
