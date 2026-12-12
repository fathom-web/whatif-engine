import { network } from "./models.js";

// Reuse the exact marker projections. Curvature separates the schematic links.
export function drawLinks(layer, points, model, values, grain) {
  const paths = [];
  for (const { from, to, capacity } of network(model, values)) {
    const shipment = grain?.routes.find(
      (r) =>
        (r.from === from && r.to === to) || (r.from === to && r.to === from),
    );
    if (shipment?.blocked) continue;
    if (!points[from] || !points[to] || capacity === 0) continue;
    const [x, y] = points[from],
      [x2, y2] = points[to];
    const bend = from === 2 || to === 2 ? 0.26 : -0.38;
    const d = `M${x},${y} Q${(x + x2) / 2 - (y2 - y) * bend},${(y + y2) / 2 + (x2 - x) * bend} ${x2},${y2}`;
    if (shipment?.flow > 0) {
      paths.push(
        `<path class="freight ${shipment.from === from ? "" : "reverse"}" d="${d}" stroke-width="${1 + shipment.flow / 8}"/>`,
      );
      continue;
    }
    paths.push(
      `<path d="${d}" stroke-width="${0.55 + capacity / 30}" opacity="${0.25 + Math.sqrt(capacity) * 0.075}"/>`,
    );
  }
  layer.innerHTML = paths.join("");
}

// The full series to date with a minimum 20-point window to keep noise small.
export function trace(frames, t, index) {
  const data = frames.slice(0, t + 1).map((f) => f.values[index]);
  const low = Math.min(...data),
    high = Math.max(...data);
  const span = Math.max(high - low, 20);
  const points = data.map((v, i) => [
    2 + (62 * i) / Math.max(1, t),
    12 - (18 * (v - (low + high) / 2)) / span,
  ]);
  const end = points.at(-1),
    d = points.join(" ");
  const change = Math.round(data[t]) - Math.round(data[0]);
  const tone = change > 0 ? "gain" : change < 0 ? "loss" : "";
  return `<span class="trend ${tone}" aria-label="Change since start: ${change}">
    <svg viewBox="0 0 68 24" aria-hidden="true">
      <polygon points="2,24 ${d} ${end[0]},24" fill="currentColor" opacity=".11"/>
      <polyline points="${d}" stroke="currentColor" stroke-width="1.5" fill="none"/>
      <circle cx="${end[0]}" cy="${end[1]}" r="2" fill="currentColor"/>
    </svg><span>${change > 0 ? "+" : ""}${change}</span></span>`;
}
