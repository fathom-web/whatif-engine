import { network } from "./models.js";

// Fictional lots, in the same order as the five Roman hubs.
// Initial stock, base production per step, consumption per step.
const cities = [
  [24, 16, 32],
  [50, 38, 18],
  [41, 29, 17],
  [29, 18, 23],
  [16, 18, 19],
];
export function granaries() {
  return {
    cities: cities.map(([stock, , need]) => ({
      stock,
      need,
      harvest: 0,
      incoming: 0,
      outgoing: 0,
      deficit: 0,
      waste: 0,
      used: 0,
    })),
    routes: [],
    closed: -1,
  };
}
export function supply(previous, values, closed) {
  const next = previous.cities.map((city, i) => {
    const need = city.need;
    // Storage loss, access to infrastructure, and a labor penalty after unmet demand.
    const waste = city.stock * 0.08;
    const harvest =
      cities[i][1] *
      (0.75 + values[2] / 250) *
      (1 - (0.3 * city.deficit) / need);
    const stock = city.stock + harvest - waste;
    return { stock, need, harvest, waste, incoming: 0, outgoing: 0 };
  });
  // Cities try to cover this period and retain one period in reserve.
  const balance = next.map((c) => c.stock - 2 * c.need);
  const routes = network("rome", values).map(({ from, to, capacity }) => {
    if (balance[to] > balance[from]) [from, to] = [to, from];
    const blocked = from === closed || to === closed;
    const limit = blocked ? 0 : capacity * 0.4;
    const flow = Math.max(0, Math.min(limit, balance[from], -balance[to]));
    return { from, to, limit, flow, blocked };
  });
  // Simultaneous allocation. Scale both ends to prevent overdrafts and double fills.
  const sent = next.map(() => 0),
    requested = next.map(() => 0);
  for (const { from, to, flow } of routes) {
    sent[from] += flow;
    requested[to] += flow;
  }
  for (const route of routes) {
    const { from, to, flow } = route;
    if (!flow) continue;
    route.flow *= Math.min(
      1,
      balance[from] / sent[from],
      -balance[to] / requested[to],
    );
    next[from].outgoing += route.flow;
    next[to].incoming += route.flow;
  }
  for (const c of next) {
    const available = c.stock + c.incoming - c.outgoing;
    c.used = Math.min(available, c.need);
    c.deficit = c.need - c.used;
    c.stock = available - c.used;
    if (!Object.values(c).every((x) => Number.isFinite(x) && x >= 0))
      throw Error("Invalid grain balance");
  }
  return { cities: next, routes, closed };
}

// A deliberately simple hypothesis, weighted by demand rather than city count.
export const maxStabilityLoss = 20;
export function foodPressure(grain) {
  const deficit = grain.cities.reduce((sum, c) => sum + c.deficit, 0);
  const demand = grain.cities.reduce((sum, c) => sum + c.need, 0);
  return (maxStabilityLoss * deficit) / demand;
}

export function grainChanges(previous, current) {
  return current.cities.flatMap((city, i) => {
    const wasShort = previous.cities[i].deficit > 0;
    const short = city.deficit > 0;
    return wasShort === short ? [] : [{ city: i, short }];
  });
}
