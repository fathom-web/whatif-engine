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
  const a = create("rome", "Legacy");
  seek(a, 12);
  const old = JSON.parse(pack([a], a));
  old.version = "genesis-1";
  delete old.worlds[0].config.closed;
  assert.deepEqual(restore(JSON.stringify(old)).active, a);
  for (const closed of [5, -2, 1.5, null, "0"])
    assert.throws(() => create("rome", "Invalid", { ...a.config, closed }));
  assert.throws(() =>
    create("net", "Invalid", { ...defaults("net"), closed: 1 }),
  );
});
