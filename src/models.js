// One update is simultaneous. Every input on the right is from the prior tick.
const bound = (x) => Math.min(100, Math.max(0, x));
export const models = {
  rome: {
    title: "Rome Never Falls",
    question: "What if the Roman Empire never collapsed?",
    family: "History",
    context:
      "476 CE conventionally marks the fall of the Western Roman Empire. The eastern empire continued.",
    source: "https://www.britannica.com/place/Roman-Empire",
    premise:
      "The western imperial administration survives 476 CE through a new compact with provincial governors.",
    unit: "10 years",
    date: (t) => 476 + t * 10 + " CE",
    labels: ["Stability", "Trade", "Infrastructure", "Treasury"],
    icons: ["shield", "ship", "landmark", "coins"],
    places: [
      ["Rome", 41.9, 12.5, "Imperial administration", 0, 3],
      ["Alexandria", 31.2, 29.9, "Commercial port", 1, 2],
      ["Carthage", 36.85, 10.32, "Provincial market", 1, 0],
      ["Constantinople", 41, 29, "Public works center", 2, 3],
      ["Londinium", 51.5, -0.1, "Outlying road hub", 2, 0],
    ],
    initial: [62, 48, 54, 70],
    controls: ["Public works budget", "Provincial autonomy"],
    defaults: [65, 70],
    shock: "Trade blockade",
    eligible: (s) => s[1] > 40,
    rules: [
      "Governors support autonomy. Stability moves 25% toward the mean of autonomy and treasury. An emptying treasury below 25 adds a 6-point penalty.",
      "Trade moves 35% toward the weaker of infrastructure and stability. A blockade removes another 18 points.",
      "Works add 16% of the smaller of budget and treasury. Each decade 10% of existing infrastructure wears out.",
      "Taxes add 20% of trade. Works cost 14% of funded budget, and administration costs 4 points.",
    ],
    news: [
      ["Provinces consolidate", "Provincial unrest"],
      ["Trade routes expand", "Trade contracts"],
      ["Road network expands", "Roads deteriorate"],
      ["Reserves accumulate", "Reserves dwindle"],
    ],
    advance([s, t, i, r], [b, a], shock, pressure = 0) {
      const spend = Math.min(b, r);
      return [
        s + 0.25 * ((a + r) / 2 - s) - (r < 25 ? 6 : 0) - pressure,
        t + 0.35 * (Math.min(i, s) - t) - (shock ? 18 : 0),
        i + 0.16 * spend - 0.1 * i,
        r + 0.2 * t - 0.14 * spend - 4,
      ];
    },
  },
  net: {
    title: "Internet Blackout",
    family: "Technology",
    question: "What if the internet disappeared?",
    context: "This hypothetical outage has no historical baseline.",
    premise:
      "The public internet ceases to operate. Local radio, paper records and physical delivery remain available.",
    unit: "1 day",
    date: (t) => "Day " + t,
    labels: ["Service capacity", "Backlog", "Offline reach", "Supplies"],
    icons: ["activity", "files", "radio", "package"],
    places: [
      ["London", 51.5, -0.1, "Service exchange", 0, 1],
      ["Cairo", 30, 31, "Delivery hub", 3, 2],
      ["Lagos", 6.5, 3.4, "Relay network", 2, 1],
      ["Mumbai", 19, 72.9, "Dispatch center", 1, 3],
      ["New York", 40.7, -74, "Supply exchange", 0, 3],
    ],
    initial: [12, 20, 16, 85],
    controls: ["Relay deployment", "Daily demand"],
    defaults: [75, 50],
    shock: "Relay failure",
    eligible: (s) => s[2] >= 20,
    rules: [
      "Service capacity is the smaller of reach and twice available supplies. Backlogs above 60 cut throughput by a quarter.",
      "New work adds 30% of demand to the queue. Teams clear 30% of prior service capacity, limited by work available.",
      "Relays cover a fraction of unreached sites each day (deployment × supply fraction × 0.16). A failure removes 20 points.",
      "Deliveries add 15% of reach. Relay deployment consumes 6% of effort and completed work consumes 40% of its volume.",
    ],
    news: [
      ["Services recover", "Service capacity falls"],
      ["Requests accumulate", "Queues shrink"],
      ["Radio relays spread", "Relay coverage falls"],
      ["Deliveries replenish stock", "Stores run low"],
    ],
    advance([c, q, h, s], [d, n], shock) {
      const done = Math.min(q + 0.3 * n, 0.3 * c);
      return [
        Math.min(h, 2 * s) * (q > 60 ? 0.75 : 1),
        q + 0.3 * n - done,
        h + (100 - h) * d * s * 0.000016 - (shock ? 20 : 0),
        s + 0.15 * h - 0.06 * d - 0.4 * done,
      ];
    },
  },
};
export function step(model, prior, config, t, manual, pressure = 0) {
  const m = models[model];
  // Counter-based draw keeps matched branches on the same random sequence.
  let x = Math.imul(config.seed + t, 0x9e3779b9);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  const draw = ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  const shock = manual || (m.eligible(prior) && draw < config.risk / 100);
  const values = m.advance(prior, config.policy, shock, pressure).map(bound);
  if (!values.every(Number.isFinite)) throw Error("Invalid transition");
  const delta = values.map((v, i) => v - prior[i]);
  let i = delta.reduce(
    (a, v, j) => (Math.abs(v) > Math.abs(delta[a]) ? j : a),
    0,
  );
  const crossing = values.findIndex(
    (v, j) => Math.floor(v / 10) !== Math.floor(prior[j] / 10),
  );
  if (crossing >= 0) i = crossing;
  if (model === "rome") {
    if (prior[3] >= 60 && values[3] < 60) i = 3;
    if (prior[0] < 65 && values[0] >= 65) i = 0;
    if (prior[1] < 60 && values[1] >= 60) i = 1;
  }
  if (shock) i = model === "rome" ? 1 : 2;
  const title = shock
    ? m.shock
    : Math.abs(delta[i]) < 0.5
      ? "Conditions hold"
      : m.news[i][+(delta[i] < 0)];
  return {
    values,
    title,
    shock: shock ? (manual ? "Manual" : "Seeded") : "",
    i,
  };
}

// Probe one input at a time across a local interval, holding the realized
// disturbance fixed. This measures the rule's response, not historical causality.
export function sensitivities(
  model,
  prior,
  policy,
  shock,
  target,
  pressure = 0,
) {
  const m = models[model];
  const inputs = prior.concat(policy);
  const output = (xs) =>
    bound(m.advance(xs.slice(0, 4), xs.slice(4), shock, pressure)[target]);
  const links = [];
  inputs.forEach((v, j) => {
    const low = [...inputs],
      high = [...inputs];
    low[j] = bound(v - 5);
    high[j] = bound(v + 5);
    const effect = output(high) - output(low);
    if (Math.abs(effect) > 1e-8)
      links.push({ j, name: [...m.labels, ...m.controls][j], effect });
  });
  if (shock) {
    const effect =
      output(inputs) - bound(m.advance(prior, policy, false, pressure)[target]);
    if (effect) links.push({ j: 6, name: m.shock, effect });
  }
  return links;
}
// An illustrative local dependency, not an independent regional simulation.
export function hub(model, i, values) {
  const [, , , role, a, b] = models[model].places[i];
  const usable = (j) =>
    model === "net" && j === 1 ? 100 - values[j] : values[j];
  const label = (j) =>
    model === "net" && j === 1 ? "Free queue space" : models[model].labels[j];
  return {
    role,
    drivers: [label(a), label(b)],
    score: (2 * usable(a) + usable(b)) / 3,
  };
}

// Schematic links, never historical boundaries or measured transport data.
// Throughput cannot exceed either hub or the shared system's capacity.
export function network(model, values) {
  const edges =
    model === "rome"
      ? [
          [0, 4],
          [0, 2],
          [0, 3],
          [2, 1],
          [1, 3],
          [0, 1],
        ]
      : [
          [0, 4],
          [0, 2],
          [0, 1],
          [2, 1],
          [1, 3],
        ];
  const limit = model === "rome" ? values[1] : values[2];
  return edges.map(([from, to]) => ({
    from,
    to,
    capacity:
      (limit / 100) *
      Math.min(hub(model, from, values).score, hub(model, to, values).score),
  }));
}
