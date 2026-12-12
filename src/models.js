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
      ["Rome", 41.9, 12.5],
      ["Alexandria", 31.2, 29.9],
      ["Carthage", 36.85, 10.32],
      ["Constantinople", 41, 29],
      ["Londinium", 51.5, -0.1],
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
    advance([s, t, i, r], [b, a], shock) {
      const spend = Math.min(b, r);
      return [
        s + 0.25 * ((a + r) / 2 - s) - (r < 25 ? 6 : 0),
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
      ["London", 51.5, -0.1],
      ["Cairo", 30, 31],
      ["Lagos", 6.5, 3.4],
      ["Mumbai", 19, 72.9],
      ["New York", 40.7, -74],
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
export function step(model, prior, config, t, manual) {
  const m = models[model];
  // Counter-based draw keeps matched branches on the same random sequence.
  let x = Math.imul(config.seed + t, 0x9e3779b9);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  const draw = ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  const shock = manual || (m.eligible(prior) && draw < config.risk / 100);
  const values = m.advance(prior, config.policy, shock).map(bound);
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
