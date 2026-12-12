import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  seek,
  defaults,
  pack,
  restore,
  horizon,
} from "../src/engine.js";
for (const model of ["rome", "net"]) {
  test(model + " deterministic bounded snapshots and rewind", () => {
    const config = { ...defaults(model), risk: 30 };
    const a = create(model, "A", config),
      b = create(model, "B", config);
    const f = structuredClone(seek(a, 4));
    seek(a, horizon);
    seek(b, horizon);
    assert.deepEqual(a.frames, b.frames);
    assert(a.frames.some((f) => f.shock));
    for (const f of a.frames) assert(f.values.every((v) => v >= 0 && v <= 100));
    assert.deepEqual(seek(a, 4), f);
  });
  test(model + " fork independence, archive replay and manual shock", () => {
    const a = create(model, "A");
    seek(a, 20);
    seek(a, 3);
    const before = structuredClone(a);
    const b = create(model, "B", { ...a.config, policy: [0, 0] }, a, true);
    assert.equal(seek(b, 4).shock, "Manual");
    seek(b, 18);
    seek(b, 7);
    assert.deepEqual(a, before);
    assert.notDeepEqual(a.frames[7], b.frames[7]);
    assert.deepEqual(restore(pack([a, b], b)), { worlds: [a, b], active: b });
  });
}
test("reject malformed and out-of-domain input", () => {
  for (const patch of [
    { seed: NaN },
    { initial: [] },
    { policy: [1, 101] },
    { risk: -1 },
  ])
    assert.throws(() => create("rome", "A", { ...defaults("rome"), ...patch }));
  for (const raw of ["null", "{}", "invalid"])
    assert.throws(() => restore(raw));
  assert.throws(() =>
    create("net", "B", defaults("net"), create("net", "A"), true),
  );
});
test("first update follows domain constraints", () => {
  assert.deepEqual(
    seek(create("rome", "A"), 1).values.map(Math.round),
    [64, 50, 59, 67],
  );
  assert.deepEqual(
    seek(create("net", "B"), 1).values.map(Math.round),
    [16, 31, 25, 81],
  );
});
import { sensitivities } from "../src/models.js";
test("causal links respect the funding cap and distinguish shocks", () => {
  const prior = [55, 48, 54, 30];
  const works = sensitivities("rome", prior, [90, 70], false, 2);
  assert(!works.some((e) => e.name === "Public works budget"));
  assert(works.some((e) => e.name === "Treasury" && e.effect > 0));
  const trade = sensitivities("rome", prior, [90, 70], true, 1);
  assert.equal(trade.find((e) => e.name === "Trade blockade").effect, -18);
});
test("reject forged parents, duplicated ids, unknown versions and invalid clocks", () => {
  const root = create("rome", "Root");
  const child = create("rome", "Fork", root.config, root);
  for (const change of [
    (d) => (d.version = "future"),
    (d) => (d.worlds[1].parent = "missing"),
    (d) => (d.worlds[1].id = root.id),
    (d) => (d.worlds[0].cursor = 100),
    (d) => (d.worlds[0].model = ["rome"]),
  ]) {
    const d = JSON.parse(pack([root, child], child));
    change(d);
    assert.throws(() => restore(JSON.stringify(d)));
  }
});
import { hub } from "../src/models.js";
test("local proxies respond only to declared inputs", () => {
  const a = [62, 48, 54, 70],
    b = [62, 0, 54, 70];
  assert.equal(hub("rome", 0, a).score, hub("rome", 0, b).score);
  assert(hub("rome", 1, a).score > hub("rome", 1, b).score);
  assert(hub("net", 0, a).score < hub("net", 0, b).score);
});
import { network } from "../src/models.js";
test("network capacity uses the weaker endpoint and the current domain limit", () => {
  for (const [model, index, size] of [
    ["rome", 1, 6],
    ["net", 2, 5],
  ]) {
    const inputs = [48, 60, 55, 42];
    const routes = network(model, inputs);
    assert.equal(routes.length, size);
    for (const { from, to, capacity } of routes) {
      assert.equal(
        capacity,
        (inputs[index] / 100) *
          Math.min(
            hub(model, from, inputs).score,
            hub(model, to, inputs).score,
          ),
      );
    }
    inputs[index] = 0;
    assert(network(model, inputs).every((link) => link.capacity === 0));
  }
});
test("a forced blockade depresses the route overlay without altering its parent", () => {
  const a = create("rome", "origin");
  seek(a, 4);
  const b = create("rome", "child", a.config, a, true);
  const normal = network("rome", seek(a, 5).values);
  const disrupted = network("rome", seek(b, 5).values);
  assert(disrupted.every((link, i) => link.capacity < normal[i].capacity));
  assert.deepEqual(
    network("rome", seek(b, 4).values),
    network("rome", seek(a, 4).values),
  );
});
