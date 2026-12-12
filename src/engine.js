import { granaries, supply, foodPressure, grainChanges } from "./grain.js";
import { models, step } from "./models.js";
export const version = "genesis-3",
  horizon = 40;
function check(ok) {
  if (!ok) throw Error("Invalid or incompatible experiment");
}
function int(x, max = 100) {
  check(Number.isInteger(x) && x >= 0 && x <= max);
  return x;
}
function vector(a, n) {
  check(Array.isArray(a) && a.length === n);
  return a.map((v) => int(v));
}
function label(x) {
  check(typeof x === "string" && x.trim() && x.length <= 60);
  return x.trim();
}
export function defaults(model) {
  return {
    initial: [...models[model].initial],
    policy: [...models[model].defaults],
    risk: 0,
    seed: 42,
  };
}
export function seek(u, t) {
  int(t, horizon);
  while (u.frames.length <= t) {
    const k = u.frames.length;
    const previous = u.frames[k - 1];
    const pressure = u.config.feedback ? foodPressure(previous.grain) : 0;
    const frame = step(
      u.model,
      u.frames[k - 1].values,
      u.config,
      k,
      k === u.fork + 1 && u.manual,
      pressure,
    );
    if (u.model === "rome") {
      frame.grain = supply(
        u.frames[k - 1].grain,
        frame.values,
        u.config.closed,
      );
      frame.pressure = pressure;
      frame.changes = grainChanges(previous.grain, frame.grain);
    }
    u.frames.push(frame);
  }
  u.cursor = t;
  return u.frames[t];
}
function build(spec, parent) {
  const { model, name, id, created, config, manual, fork } = spec;
  check(
    typeof model === "string" &&
      Object.hasOwn(models, model) &&
      typeof created === "string" &&
      created.length === 24 &&
      typeof manual === "boolean" &&
      Number.isFinite(Date.parse(created)),
  );
  int(fork, horizon - 1);
  check(
    parent
      ? parent.model === model &&
          parent.fork <= fork &&
          parent.frames.length > fork
      : fork === 0 && !manual,
  );
  const cfg = {
    initial: vector(config.initial, 4),
    policy: vector(config.policy, 2),
    risk: int(config.risk, 30),
    seed: int(config.seed, 999999),
  };
  if (model === "rome") {
    cfg.feedback =
      config.feedback === undefined
        ? (parent?.config.feedback ?? true)
        : config.feedback;
    check(typeof cfg.feedback === "boolean");
    cfg.closed = config.closed === undefined ? -1 : config.closed;
    check(
      cfg.closed === -1 ||
        (Number.isInteger(cfg.closed) &&
          cfg.closed >= 0 &&
          cfg.closed < models.rome.places.length),
    );
  } else check(config.closed === undefined && config.feedback === undefined);
  if (parent)
    check(
      parent.config.initial.every((v, i) => v === cfg.initial[i]) &&
        parent.config.seed === cfg.seed,
    );
  const frames = parent
    ? structuredClone(parent.frames.slice(0, fork + 1))
    : [
        {
          values: [...cfg.initial],
          title: model === "rome" ? "Imperial compact signed" : "Global outage",
          shock: "",
          ...(model === "rome" ? { grain: granaries() } : {}),
        },
      ];
  check(!manual || models[model].eligible(frames[fork].values));
  return {
    model,
    id: label(id),
    name: label(name),
    created,
    config: cfg,
    parent: parent?.id ?? null,
    fork,
    manual,
    frames,
    cursor: fork,
  };
}
export function create(
  model,
  name,
  config = defaults(model),
  parent = null,
  manual = false,
) {
  return build(
    {
      model,
      name,
      config,
      manual,
      fork: parent?.cursor ?? 0,
      id: crypto.randomUUID(),
      created: new Date().toISOString(),
    },
    parent,
  );
}
export function pack(worlds, active) {
  return JSON.stringify({
    version,
    active: active.id,
    worlds: worlds.map(({ frames, ...spec }) => ({
      ...spec,
      end: frames.length - 1,
    })),
  });
}
export function restore(raw) {
  check(typeof raw === "string" && raw.length < 200000);
  const data = JSON.parse(raw);
  check(
    [version, "genesis-2", "genesis-1"].includes(data.version) &&
      Array.isArray(data.worlds) &&
      data.worlds.length <= 100,
  );
  const worlds = [];
  for (const spec of data.worlds) {
    const parent = worlds.find((x) => x.id === spec.parent);
    check(
      (spec.parent === null || parent) && !worlds.some((x) => x.id === spec.id),
    );
    if (data.version === "genesis-1") check(spec.config.closed === undefined);
    if (spec.model === "rome") {
      if (data.version !== version) {
        check(spec.config.feedback === undefined);
        spec.config.feedback = false;
      } else check(typeof spec.config.feedback === "boolean");
    }
    const u = build(spec, parent);
    check(u.id === spec.id && spec.end >= u.fork && spec.cursor <= spec.end);
    seek(u, spec.end);
    seek(u, spec.cursor);
    worlds.push(u);
  }
  const active = worlds.find((x) => x.id === data.active);
  check(active);
  return { worlds, active };
}

// Compare the current policy with exactly the change made by the city button.
// Both runs use the same seed; any pending manual shock is retained.
export function cityBranch(u, city) {
  check(u.model === "rome" && u.cursor >= u.fork);
  int(city, models.rome.places.length - 1);
  const open = u.config.closed === city;
  const label =
    models.rome.places[city][0] +
    (open ? " reopened" : " isolated") +
    " · " +
    models.rome.date(u.cursor);
  return create(
    "rome",
    label,
    { ...u.config, closed: open ? -1 : city },
    u,
    u.manual && u.cursor === u.fork,
  );
}
export function outlook(u, city) {
  const alternate = cityBranch(u, city);
  const keep = structuredClone(u);
  const end = Math.min(horizon, u.cursor + 6);
  return Array.from({ length: end - u.cursor + 1 }, (_, i) => {
    const t = u.cursor + i;
    return {
      t,
      paths: [keep, alternate].map((w) => {
        const f = seek(w, t);
        return {
          stock: f.grain.cities[city].stock,
          short: f.grain.cities[city].deficit,
          stability: f.values[0],
        };
      }),
    };
  });
}
