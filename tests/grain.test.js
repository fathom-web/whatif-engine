import test from "node:test";
import assert from "node:assert/strict";
import { create, seek, defaults, pack, restore } from "../src/engine.js";
test("grain is conserved across local transfers, storage losses and consumption", () => {
  for (let closed = -1; closed < 5; closed++) {
    const w = create("rome", "Rome", { ...defaults("rome"), closed, risk: 30 });
    for (let t = 1; t <= 40; t++) {
      const prev = w.frames[t - 1].grain.cities;
      const { cities, routes } = seek(w, t).grain;
      let net = 0;
      cities.forEach((c, i) => {
        net += c.incoming - c.outgoing;
        assert(
          Math.abs(
            c.stock -
              (prev[i].stock +
                c.harvest +
                c.incoming -
                c.outgoing -
                c.used -
                c.waste),
          ) < 1e-8,
        );
        assert(c.stock >= 0 && c.used <= c.need);
        if (i === closed) assert.equal(c.incoming + c.outgoing, 0);
      });
      assert(Math.abs(net) < 1e-8);
      assert(routes.every((r) => r.flow >= 0 && r.flow <= r.limit));
    }
  }
});
test("isolating Rome interrupts shipments and creates a delayed shortage", () => {
  const a = create("rome", "Open");
  seek(a, 4);
  const b = create("rome", "Closed", { ...a.config, closed: 0 }, a);
  assert.equal(seek(b, 5).grain.cities[0].deficit, 0);
  assert(seek(b, 7).grain.cities[0].deficit > 0);
  assert.equal(seek(a, 7).grain.cities[0].deficit, 0);
  assert(
    seek(b, 8).grain.cities[0].harvest < seek(a, 8).grain.cities[0].harvest,
  );
  assert(b.frames[5].grain.cities[1].stock > a.frames[5].grain.cities[1].stock);
  assert.deepEqual(restore(pack([a, b], b)), { worlds: [a, b], active: b });
  assert.deepEqual(seek(b, 4), seek(a, 4));
});
test("legacy recipes replay with open routes and malformed interventions fail", () => {
  const a = create("rome", "Legacy", { ...defaults("rome"), feedback: false });
  seek(a, 12);
  const old = JSON.parse(pack([a], a));
  old.version = "genesis-1";
  delete old.worlds[0].config.closed;
  delete old.worlds[0].config.feedback;
  assert.deepEqual(restore(JSON.stringify(old)).active, a);
  for (const closed of [5, -2, 1.5, null, "0"])
    assert.throws(() => create("rome", "Invalid", { ...a.config, closed }));
  assert.throws(() =>
    create("net", "Invalid", { ...defaults("net"), closed: 1 }),
  );
});
test("shortages affect stability one step later and propagate to trade", () => {
  const a = create("rome", "Current", { ...defaults("rome"), closed: 0 });
  const b = create("rome", "Control", { ...a.config, feedback: false });
  seek(a, 12);
  seek(b, 12);
  const first = a.frames.findIndex((f) =>
    f.changes?.some((e) => e.short && e.city === 0),
  );
  assert(first > 0);
  assert.deepEqual(a.frames.slice(0, first + 1), b.frames.slice(0, first + 1));
  const f = a.frames[first + 1];
  assert.equal(
    f.pressure,
    (20 * a.frames[first].grain.cities[0].deficit) / 109,
  );
  assert.equal(f.values[0], b.frames[first + 1].values[0] - f.pressure);
  assert(a.frames[12].values[1] < b.frames[12].values[1]);
  const reopened = create("rome", "Restored", { ...a.config, closed: -1 }, a);
  seek(reopened, 20);
  assert(
    reopened.frames
      .slice(13)
      .some((f) => f.changes.some((e) => !e.short && e.city === 0)),
  );
  assert.deepEqual(restore(pack([a, b, reopened], reopened)), {
    worlds: [a, b, reopened],
    active: reopened,
  });
});
test("genesis-2 imports retain original outcomes even during isolation", () => {
  const a = create("rome", "Legacy", {
    ...defaults("rome"),
    closed: 0,
    feedback: false,
  });
  seek(a, 40);
  const old = JSON.parse(pack([a], a));
  old.version = "genesis-2";
  delete old.worlds[0].config.feedback;
  assert.deepEqual(restore(JSON.stringify(old)).active, a);
  for (const feedback of [1, null, "true"])
    assert.throws(() => create("rome", "Bad", { ...a.config, feedback }));
  assert.throws(() =>
    create("net", "Bad", { ...defaults("net"), feedback: true }),
  );
});
import { cityBranch, outlook } from "../src/engine.js";
test("city preview matches a real branch, retains shocks and never mutates the source", () => {
  const root = create("rome", "origin");
  seek(root, 4);
  const source = create("rome", "shock", root.config, root, true);
  const copy = structuredClone(source);
  const points = outlook(source, 0);
  assert.deepEqual(source, copy);
  const child = cityBranch(source, 0);
  assert.equal(child.manual, true);
  assert.equal(points.length, 7);
  for (const { t, paths } of points) {
    for (const [i, w] of [source, child].entries()) {
      const f = seek(w, t);
      assert.equal(paths[i].stock, f.grain.cities[0].stock);
      assert.equal(paths[i].short, f.grain.cities[0].deficit);
      assert.equal(paths[i].stability, f.values[0]);
    }
  }
  assert.equal(cityBranch(child, 0).config.closed, -1);
  seek(child, 39);
  assert.equal(outlook(child, 2).length, 2);
  assert.throws(() => outlook(child, 5));
  assert.throws(() => cityBranch(create("net", "Outage"), 0));
});
