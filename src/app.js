import { harbor } from "./harbor.js";
import { foodPressure, maxStabilityLoss } from "./grain.js";
import {
  balances,
  localHistory,
  shipping,
  isolation,
  preview,
} from "./grain-ui.js";
import { trace } from "./overlays.js";
import { models, sensitivities, hub, network } from "./models.js";
import {
  create,
  defaults,
  pack,
  restore,
  seek,
  horizon,
  cityBranch,
  outlook,
} from "./engine.js";
import { planet } from "./planet.js";
const $ = (id) => document.getElementById(id);
const icon = (n) =>
  `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${n}"/></svg>`;
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const click = (id, fn) => ($(id).onclick = fn);
for (const b of document.querySelectorAll("[data-icon]")) {
  b.innerHTML = icon(b.dataset.icon) + b.innerHTML;
  if (b.title) b.ariaLabel = b.title;
}
function stars() {
  const c = $("stars"),
    ctx = c.getContext("2d");
  c.width = innerWidth;
  c.height = innerHeight;
  let seed = 17;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (c.width * c.height) / 385; i++) {
    const x = random() * c.width,
      y = random() * c.height,
      k = random() ** 5;
    ctx.fillStyle = "rgba(235,226,209," + (0.12 + k * 0.65) + ")";
    if (k > 0.95) {
      ctx.shadowColor = "#ffba7d";
      ctx.shadowBlur = 6;
      if (k > 0.987) {
        ctx.fillRect(x - 4, y, 8, 0.65);
        ctx.fillRect(x, y - 4, 0.65, 8);
      }
    } else ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + k * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
}
stars();
window.addEventListener("resize", stars);
let u = create("rome", "Universe 01"),
  worlds = [u],
  timer,
  speed = 1,
  timeout,
  cleanup;
const m = () => models[u.model],
  frame = () => u.frames[u.cursor];
const globe = planet($("world"), region);
const dialog = document.querySelector("dialog");
function stop() {
  clearInterval(timer);
  timer = null;
  status();
}
function status() {
  document.body.classList.toggle("running", !!timer);
  $("status").textContent = timer
    ? "Running"
    : u.cursor === horizon
      ? "End of run"
      : "Paused";
  $("play").innerHTML = icon(timer ? "pause" : "play");
  $("play").title = timer ? "Pause" : "Play";
  $("play").ariaLabel = $("play").title;
}
function play() {
  if (timer) return stop();
  if (u.cursor === horizon) seek(u, 0);
  timer = setInterval(() => move(u.cursor + 1), 1600 / speed);
  render();
}
function move(t) {
  seek(u, t);
  if (t === horizon) stop();
  render();
}
function notify(text) {
  clearTimeout(timeout);
  $("toast").textContent = text;
  timeout = setTimeout(() => ($("toast").textContent = ""), 3500);
}
function modal(title, content) {
  stop();
  cleanup?.();
  cleanup = null;
  $("heading").textContent = title;
  $("body").innerHTML = content + '<p role="alert" id="error"></p>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function fail(msg) {
  $("error").textContent = msg;
  $("error").scrollIntoView();
}
function close() {
  dialog.close();
}
dialog.onclose = () => {
  cleanup?.();
  cleanup = null;
};
click("close", close);
function foodNotices(f) {
  return (f.changes ?? []).map(
    ({ city, short }) =>
      models.rome.places[city][0] +
      (short ? " runs short of grain" : " meets grain demand again"),
  );
}
function eventList(start, end) {
  let html = "";
  for (let t = start; t >= end; t--) {
    const f = u.frames[t];
    const change = t
      ? Math.round(f.values[f.i]) - Math.round(u.frames[t - 1].values[f.i])
      : 0;
    const detail = t
      ? ` · ${m().labels[f.i]} ${change > 0 ? "+" : ""}${change}`
      : " · Origin";
    html += `<button class="event" data-t="${t}"><i>${icon(f.shock ? "zap" : m().icons[f.i ?? 2])}</i><span><small>${m().date(t)}${detail}</small>${f.title}${foodNotices(
      f,
    )
      .map((n) => `<em>${n}</em>`)
      .join("")}</span></button>`;
  }
  return html;
}
const artwork = { rome: "assets/empire.webp", net: "assets/outage.webp" };
const atlasLabel = () =>
  u.model === "rome" ? "Imperial trade" : "Emergency relays";
click("atlas", () => {
  const values = frame().values;
  const limit = u.model === "rome" ? 1 : 2;
  const names = m().places.map((p) => p[0]);
  const grain = frame().grain;
  const routes = network(u.model, values)
    .map(({ from, to, capacity }) => {
      if (grain?.closed === from || grain?.closed === to) capacity = 0;
      const constraints = [from, to].map((i) => names[i]);
      const scores = [from, to].map((i) => hub(u.model, i, values).score);
      const binding = constraints
        .filter((_, i) => scores[i] === Math.min(...scores))
        .join(" + ");
      return `<div class="connection"><div><button data-place="${from}">${names[from]}</button> ↔ <button data-place="${to}">${names[to]}</button></div><b>${Math.round(capacity)}</b>
    <div class="bar"><i style="width:${capacity}%"></i></div><span>${grain?.closed === from || grain?.closed === to ? "Closed" : "Hub constraint · " + binding}</span></div>`;
    })
    .join("");
  modal(
    atlasLabel(),
    `<img class="illustration" alt="${u.model === "rome" ? "Thomas Cole’s imagined classical empire" : "A modern city seen from orbit at night"}" src="${artwork[u.model]}"><p class="credit">${u.model === "rome" ? "Illustration · Thomas Cole, The Consummation of Empire (1836)" : "Illustration · NASA, ISS035-E-8010"}</p><small>${m().date(u.cursor)} · Schematic network</small>
  ${grain ? shipping(grain) : ""}<h3>Route capacities</h3><p>Each link uses the lower of its two hub indices, scaled by ${m().labels[limit].toLowerCase()} (${Math.round(values[limit])} / 100). Stronger links appear brighter and thicker. Select a city to inspect its history.</p>${routes}
  <p>Fictional capacity indices, 0–100. The routes are schematic and do not represent measured traffic.</p>`,
  );
});
function render() {
  const t = u.cursor;
  status();
  $("universe").innerHTML =
    icon("git-fork") + escape(u.name) + icon("chevron-down");
  document.body.dataset.scenario = u.model;
  $("title").textContent = m().title;
  $("atlas").innerHTML =
    `<span><small>${icon("map-pin")} Regional atlas</small><strong>${atlasLabel()}</strong></span>${icon("arrow-right")}`;
  $("question").textContent = m().question;
  $("metrics").innerHTML = m()
    .labels.map(
      (label, i) =>
        `<button class="metric" data-rule="${i}">${icon(m().icons[i])}${label}<b>${Math.round(frame().values[i])}</b>${trace(u.frames, t, i)}</button>`,
    )
    .join("");
  $("events").innerHTML = eventList(t, Math.max(0, t - 3));
  $("all").innerHTML = "View timeline " + icon("arrow-right");
  $("date").textContent = m().date(t);
  $("scrub").value = t;
  $("scrub").style.setProperty("--progress", (t / horizon) * 100 + "%");
  $("scrub").ariaValueText = m().date(t);
  $("ticks").innerHTML = [0, 10, 20, 30, 40]
    .map((k) => "<span>" + m().date(k).replace(" CE", "") + "</span>")
    .join("");
  $("back").disabled = t === 0;
  $("forward").disabled = t === horizon;
  $("branch").disabled = t === horizon || t < u.fork;
  $("branch").title =
    t < u.fork
      ? "Select the ancestor to branch earlier"
      : t === horizon
        ? "Rewind to branch"
        : "Branch reality";
  globe.display(m(), u.model, frame(), t);
}
function select(world) {
  stop();
  u = world;
  render();
  close();
}
function add(world) {
  if (worlds.length >= 100)
    return fail("Workspace full. Export or remove a leaf universe first.");
  worlds.push(world);
  select(world);
}
click("home", () => window.scrollTo({ top: 0 }));
click("play", play);
click("back", () => {
  stop();
  move(u.cursor - 1);
});
click("forward", () => {
  stop();
  move(u.cursor + 1);
});
click("speed", () => {
  speed = speed === 4 ? 1 : speed * 2;
  $("speed").textContent = speed + "×";
  if (timer) {
    stop();
    play();
  }
});
$("scrub").oninput = (e) => {
  stop();
  move(+e.target.value);
};
document.onvisibilitychange = () => {
  if (document.hidden) stop();
};
click("more", () => globe.scale(1.13));
click("less", () => globe.scale(1 / 1.13));
click("focus", () => {
  const on = document.body.classList.toggle("observe");
  $("focus").innerHTML = icon(on ? "minimize" : "maximize");
  $("focus").ariaLabel = $("focus").title = on
    ? "Exit observation mode"
    : "Observation mode";
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !dialog.open &&
    document.body.classList.contains("observe")
  )
    $("focus").click();
});
click("layer", () => {
  modal(
    "Planet layers",
    `<div class="row">${["Activity", "Places", "Terrain"].map((n) => `<button class="outline" data-mode="${n}">${n}</button>`).join("")}</div>
<p>Activity scales illustrative lights with the average of ${u.model === "rome" ? "stability, trade and infrastructure" : "service capacity, offline reach and unused queue space"}. Places shows hubs without the light texture and adds labels when zoomed in on wide screens. Terrain hides both.</p>
<p>The Activity arcs show fictional network capacity. In Rome, teal lines indicate grain shipments. Red hubs have unmet grain demand. Open the regional atlas for the limiting factors. The modern night texture is a visual proxy, not historical settlement data. Marker diameters follow fictional local indices derived from two global variables. Select a hub to see the weights. Sun and clouds advance with each step for illustration. The 2D map uses markers only.</p>
<h3>Inspect a location</h3>${m()
      .places.map(
        ([name], i) =>
          `<button data-place="${i}">${icon("map-pin")}${name}</button>`,
      )
      .join("")}`,
  );
});
function cityCompare(city) {
  const pair = [worlds.find((x) => x.id === u.parent), u].map((w) =>
    structuredClone(w),
  );
  modal(
    "City comparison",
    `<div class="city-comparison">
 <div class="city-nav">${m()
   .places.map(
     ([n], j) =>
       `<button data-compare-city="${j}" aria-pressed="${city === j}">${n}</button>`,
   )
   .join("")}</div>
 <div class="row"><small id="city-date"></small> · Branched ${m().date(u.fork)}</div>
 <input id="city-sync" type="range" min="0" max="${horizon}" value="${u.cursor}" aria-label="Compare decade">
 <div class="twin"></div>
 <p>These illustrative ports use the same date. Moving the slider projects copies of both runs and leaves their clocks unchanged.</p>
 <button id="back-city" class="outline">Return to city</button></div>`,
  );
  const sync = () => {
    const t = +$("city-sync").value;
    $("city-date").textContent = m().date(t);
    $("city-sync").ariaValueText = m().date(t);
    document.querySelector(".twin").innerHTML = pair
      .map((w, j) => {
        const f = seek(w, t),
          c = f.grain.cities[city];
        const metrics = [
          ["Reserves", c.stock],
          ["Freight", c.incoming + c.outgoing],
          ["Unmet demand", c.deficit],
          ["Empire stability", f.values[0]],
        ];
        return `<section><small>${j ? "Branch" : "Parent"}</small><h3>${escape(w.name)}</h3>
     ${harbor(f, city, "side" + j)}
     <p>${t === 0 ? "Initial stock" : f.grain.closed < 0 ? "All routes open" : m().places[f.grain.closed][0] + " isolated"}</p>
     <dl class="ledger">${metrics.map(([label, value]) => `<dt>${label}</dt><dd>${value.toFixed(1)}</dd>`).join("")}</dl></section>`;
      })
      .join("");
  };
  $("city-sync").oninput = sync;
  for (const b of document.querySelectorAll("[data-compare-city]")) {
    b.onclick = () => {
      city = +b.dataset.compareCity;
      for (const btn of b.parentElement.children)
        btn.setAttribute("aria-pressed", btn === b);
      sync();
    };
  }
  click("back-city", () => region(city));
  sync();
}
function cityPanel(i) {
  const t = u.cursor;
  const f = frame(),
    c = f.grain.cities[i];
  const [name, lat, lon, role] = m().places[i];
  const cfg = t < u.fork ? owner(u, t + 1).config : u.config;
  const blocked = cfg.closed === i;
  const impact = foodPressure(f.grain);
  const canFork = t >= u.fork && t < horizon;
  const activity = c.incoming + c.outgoing;
  const digit = (v) => v.toFixed(1);
  modal(
    name + " · " + m().date(t),
    `
 <div class="city-view">
 <div class="city-nav">${m()
   .places.map(
     ([n], j) =>
       `<button data-place="${j}" aria-pressed="${i === j}">${n}</button>`,
   )
   .join("")}</div>
 ${harbor(f, i)}
 <div class="city-clock">
 <button class="outline" aria-label="Previous decade" id="earlier" ${!t ? "disabled" : ""}>${icon("step-back")}</button>
 <small>${m().date(t)}</small>
 <button class="outline" aria-label="Next decade" id="later" ${t === horizon ? "disabled" : ""}>${icon("step-forward")}</button>
 ${u.parent ? '<button class="outline" id="parent-city">Compare parent</button>' : ""}
 ${canFork ? `<button class="primary" id="city-fork">${icon("git-branch")}Branch · ${blocked ? "Reopen" : "Isolate"} ${name}</button>` : ""}
 </div>
 ${canFork && !blocked && cfg.closed >= 0 ? `<p>Isolating ${name} will reopen ${m().places[cfg.closed][0]}.</p>` : ""}
 <div class="city-vitals"><div><small>Reserves</small>${digit(c.stock)}</div><div><small>Freight</small>${digit(activity)}</div><div class="${c.deficit ? "loss" : ""}"><small>Unmet demand</small>${digit(c.deficit)}</div></div>
 <p class="city-note">${t === 0 ? "Initial stock. No consumption yet." : f.grain.closed === i ? "Routes closed this step." : "Routes open this step."} ${t === horizon ? "End of run." : cfg.feedback ? (impact > 0 ? `Prior shortages will subtract ${impact.toFixed(2)} points from stability next decade before limits.` : t ? "All five cities met demand. No stability penalty next decade." : "") : "Shortages affect local harvests only."}</p>
 ${canFork ? preview(outlook(u, i), blocked, cfg.closed, i) : ""}
 <details><summary>Illustrative harbor · how to read it</summary><p>These are fictional lots. One ship per six lots moved, up to five. One crate per fifth of a step of demand held in reserve, up to fifteen. Partial groups round up. The aqueduct shows up to twelve arches as infrastructure grows. Window lighting rises with reserves and falls with unmet demand. A red tint marks shortages. This is a schematic settlement, not a reconstruction.</p>
 <p>${role} · ${lat}° N · ${Math.abs(lon)}° ${lon < 0 ? "W" : "E"} · approximate center. The time controls also move the Observatory clock. Branching copies the current state and applies the new trade policy next decade. Only one hub can be isolated at a time.</p></details>
 ${localHistory(u.frames, t, i)}
 ${!$("world").classList.contains("flat") ? '<button class="outline" id="locate">Center globe</button>' : ""}
 <button id="legend">Layer key</button>
 </div>`,
  );
  for (const [id, delta] of [
    ["earlier", -1],
    ["later", 1],
  ])
    click(id, () => {
      move(t + delta);
      region(i);
      $(id).focus({ preventScroll: true });
    });
  if (u.parent) click("parent-city", () => cityCompare(i));
  if (canFork)
    click("city-fork", () => {
      add(cityBranch(u, i));
      if (!dialog.open) {
        move(t + 1);
        region(i);
      }
    });
  click("supply-view", () => $("atlas").click());
}
function region(i) {
  if (frame().grain) cityPanel(i);
  else {
    const [name, lat, lon] = m().places[i];
    const { role, drivers, score } = hub(u.model, i, frame().values);
    const series = u.frames
      .slice(0, u.cursor + 1)
      .map((f) => hub(u.model, i, f.values).score);
    const bars = series.map((v) => `<i style="height:${v}%"></i>`).join("");
    modal(
      name,
      `<small>${lat}° N · ${Math.abs(lon)}° ${lon < 0 ? "W" : "E"}</small><p>Approximate city center · fictional observation point</p>
<div class="series" aria-hidden="true">${bars}</div><p>${m().date(0)} → ${m().date(u.cursor)} · ${Math.round(series[0])} → ${Math.round(score)}</p>
<h3>${role} · ${Math.round(score)} / 100</h3>
<p>The local index weights ${drivers[0]} twice as heavily as ${drivers[1]}. This fictional role illustrates exposure to global changes. Local populations and borders are not modeled.</p>
<button class="outline" id="locate">Center globe</button><button id="legend">Layer key</button>`,
    );
  }
  if ($("world").classList.contains("flat")) $("locate")?.remove();
  else
    click("locate", () => {
      globe.focus(i);
      close();
    });
  click("legend", () => $("layer").click());
}
click("settings", () => {
  modal(
    "Settings",
    `<label>Globe resolution<select id="quality"><option value="1">Adaptive</option><option value=".6">Low</option><option value="1.25">High</option></select></label><p>Local simulation · no AI requests or remote saving. Settings apply to this session.</p><a href="classic.html" target="_blank" rel="noopener">Open Classic Lab and v1 archives ↗</a>`,
  );
  $("quality").value = $("world").dataset.q || 1;
  $("quality").onchange = (e) => {
    globe.resolution(+e.target.value);
    $("world").dataset.q = e.target.value;
  };
});
function assumptions(key = u.model) {
  const model = models[key];
  return `<small>Context</small><p>${model.context} ${model.source ? `<a href="${model.source}" target="_blank" rel="noopener">Britannica ↗</a>` : ""}</p><small>Fictional divergence</small><p>${model.premise}</p>
<small>Model assumptions · ${model.unit} per step</small><p>All values are fictional indices from 0 to 100. Rules use the previous snapshot and clamp results to this range. Coefficients are speculative. No predictive confidence is implied.</p>${model.labels.map((n, i) => `<h3>${n}</h3><p>${model.rules[i]}</p>`).join("")}`;
}
function info() {
  modal(
    "Context & assumptions",
    "<p>Trends show each index since the start. Signed changes compare rounded values with the initial state. Cyan indicates a rise and coral a fall. The vertical scale adjusts per metric.</p>" +
      assumptions(),
  );
}
click("info", info);
click("rules", info);
function library() {
  modal(
    "Scenario library",
    '<div class="scenario-grid">' +
      Object.entries(models)
        .map(
          ([id, a]) =>
            `<div class="item scenario-choice"><img src="${artwork[id]}" alt=""><small>${a.family} · ${a.unit} / step</small><h3>${a.question}</h3><p>${a.premise}</p><button class="primary" data-start="${id}">Configure universe</button></div>`,
        )
        .join("") +
      `</div><p><a href="classic.html#library" target="_blank" rel="noopener">All 40 Classic scenarios ↗</a> · <a href="classic.html#lab" target="_blank" rel="noopener">Create a custom scenario ↗</a></p>`,
  );
}
click("library", library);
function slider(title, id, v, max = 100) {
  return `<label>${title}<input type="range" min="0" max="${max}" id="${id}" value="${v}"><output>${v}</output></label>`;
}
function configure(key, branch) {
  const a = models[key],
    cfg = branch ? u.config : defaults(key);
  let number = worlds.length + 1,
    name;
  do {
    name = "Universe " + String(number++).padStart(2, "0");
  } while (worlds.some((w) => w.name === name));
  modal(
    branch ? "Branch reality" : "Create reality",
    `<h3>${a.question}</h3>
<p>${branch ? "Fork " + escape(u.name) + " at " + a.date(u.cursor) + ". Changes apply next step." : a.premise}</p>
<form id="config"><label>Name<input id="name" required maxlength="60" value="${name}"></label>
${branch ? "" : `<small>Initial indices · ${a.date(0)}</small>${a.labels.map((n, i) => slider(n, "v" + i, cfg.initial[i])).join("")}<label>Seed<input type="number" min="0" max="999999" required id="seed" value="42"></label>`}
<small>Policy</small>${a.controls.map((n, i) => slider(n, "p" + i, cfg.policy[i])).join("")}
${key === "rome" ? isolation(cfg.closed) + `<label>Shortages reduce stability<input type="checkbox" id="feedback" ${cfg.feedback !== false ? "checked" : ""}></label><p>Next decade’s stability penalty equals the share of total grain demand left unmet × ${maxStabilityLoss}. Disable to keep harvest effects local.</p>` : ""}
${slider("Shock risk (%)", "risk", cfg.risk, 30)}
<p>${a.shock} can occur each step when ${key === "rome" ? "trade exceeds 40" : "offline reach is at least 20"}. Zero disables random shocks.</p>
${branch ? `<label>Force ${a.shock} next step<input type="checkbox" id="manual" ${a.eligible(frame().values) ? "" : "disabled"}></label>` : ""}
<button class="primary">${branch ? "Create branch" : "Enter Observatory"}</button></form>
<details><summary>Inspect context and rules</summary>${assumptions(key)}</details>`,
  );
  $("config").onsubmit = (e) => {
    e.preventDefault();
    const num = (id) => +$(id).value;
    try {
      add(
        create(
          key,
          $("name").value,
          {
            initial: branch
              ? cfg.initial
              : a.labels.map((_, i) => num("v" + i)),
            policy: [num("p0"), num("p1")],
            seed: branch ? cfg.seed : num("seed"),
            risk: num("risk"),
            ...(key === "rome"
              ? { closed: num("closed"), feedback: $("feedback").checked }
              : {}),
          },
          branch ? u : null,
          branch && $("manual").checked,
        ),
      );
    } catch {
      fail("Use a nonempty name and valid model settings.");
    }
  };
}
document.oninput = (e) => {
  if (
    e.target.type === "range" &&
    e.target.nextElementSibling?.tagName === "OUTPUT"
  )
    e.target.nextElementSibling.value = e.target.value;
};
click("branch", () => configure(u.model, true));
function policy(w) {
  const a = models[w.model];
  return (
    a.controls.map((n, i) => n + " " + w.config.policy[i]).join(" · ") +
    " · Risk " +
    w.config.risk +
    "%" +
    (w.config.closed >= 0
      ? " · Isolated " + a.places[w.config.closed][0]
      : "") +
    (w.model === "rome"
      ? w.config.feedback
        ? " · Grain feedback on"
        : " · Local effects only"
      : "") +
    (w.manual ? " · Forced " + a.shock : "")
  );
}
click("conditions", () => {
  modal(
    "Scenario conditions",
    `<small>${escape(u.name)} · seed ${u.config.seed}</small><h3>${policy(u)}</h3><p>Active after ${m().date(u.fork)}. Change policy by branching, or set new initial conditions in a separate universe.</p>
<div class="row">${$("branch").disabled ? "" : '<button class="primary" data-fork>Branch reality</button>'}<button class="outline" data-start="${u.model}">New initial conditions</button></div>${assumptions()}`,
  );
});
function history() {
  modal(
    "Timeline · " + u.name,
    `<button class="outline" data-jump="0">${icon("rotate-ccw")}Return to start</button>${eventList(u.frames.length - 1, 0)}`,
  );
}
click("all", history);
click("history", history);
function owner(w, t) {
  while (w.parent && t <= w.fork) w = worlds.find((x) => x.id === w.parent);
  return w;
}
function links(t, i, w) {
  const f = u.frames[t];
  const effects = sensitivities(
    w.model,
    u.frames[t - 1].values,
    w.config.policy,
    !!f.shock,
    i,
    f.pressure,
  );
  return `<small>Drivers · ${m().date(t - 1)} → ${m().date(t)}</small>
<div class="drivers">${effects.map(({ name, j, effect }) => `<button ${j < 4 ? `data-cause="${j}" data-at="${t - 1}"` : "disabled"}>${name} <b>${effect > 0 ? "+" : "−"} →</b> ${m().labels[i]}</button>`).join("") || "No local sensitivity within this range."}</div>
<details><summary>How to trace a change</summary><p>Follow a variable back one step by selecting it. Each sign shows how the outcome responds when that input ranges from five points below to five above its prior value, within 0–100. Other inputs stay fixed. A shock link compares occurrence with absence. Thresholds and caps can hide an influence. Policy and shock links are endpoints.</p></details>`;
}
function inspect(t, i) {
  const f = u.frames[t],
    prior = u.frames[t - 1],
    w = owner(u, t);
  modal(
    "Causal inspector",
    `<small>${m().date(t)} · ${f.shock || "Modeled"} event</small><h3>${f.title}</h3>
<p>${policy(w)}</p>
${foodNotices(f)
  .map(
    (text, j) =>
      `<button class="outline" data-city="${f.changes[j].city}" data-when="${t}">${text} →</button>`,
  )
  .join("")}
${f.pressure ? `<p class="loss">Prior grain shortages → −${f.pressure.toFixed(2)} stability before limits.</p><p>Unmet demand across all five cities divided by total demand × ${maxStabilityLoss}.</p>${prior.grain.cities.map((c, j) => (c.deficit ? `<button class="outline" data-city="${j}" data-when="${t - 1}">${models.rome.places[j][0]} · ${c.deficit.toFixed(1)} lots short</button>` : "")).join("")}` : ""}
${m()
  .labels.map(
    (n, j) =>
      `<button class="${i === j ? "outline" : ""}" data-cause="${j}" data-at="${t}">${n} ${prior ? Math.round(prior.values[j]) + " → " : ""}${Math.round(f.values[j])}</button>`,
  )
  .join("")}
<p>${t ? m().rules[i] : m().premise}</p>
${t ? links(t, i, w) : ""}
<p>Fictional model · rounded indices. Relationships and magnitudes are uncertain. Branch from the prior state to test an alternative.</p>
<button class="primary" data-jump="${t}">Go to snapshot</button>${t > u.fork ? `<button data-before="${t - 1}">Branch before event</button>` : ""}`,
  );
}
function tree() {
  const branch = (w, depth) => {
    const i = worlds.indexOf(w);
    const parent = worlds.find((x) => x.id === w.parent);
    const children = worlds.filter((x) => x.parent === w.id);
    const origin = parent
      ? `${escape(parent.name)} · ${models[w.model].date(w.fork)}`
      : "Origin";
    const item = `<article class="reality ${parent ? "child" : ""} ${w === u ? "current" : ""}" style="--level:${Math.min(depth, 3)}">
    <img alt="" src="${artwork[w.model]}">
    <div><small>${parent ? icon("git-branch") : ""} ${origin} ${w === u ? " · Active" : ""}</small>
    <h3>${escape(w.name)}</h3>${models[w.model].title} · ${models[w.model].date(w.cursor)}</div>
    <div class="row"><button class="outline" data-select="${i}">Open</button>${u !== w && u.model === w.model ? `<button data-compare="${i}">Compare</button>` : ""}<button data-rename="${i}">Rename</button>${w !== u && !children.length ? `<button data-remove="${i}">Remove</button>` : ""}</div></article>`;
    return item + children.map((c) => branch(c, depth + 1)).join("");
  };
  modal(
    "Multiverse",
    `<p>Select a universe to resume its own clock. Compare uses a shared time without advancing either run.</p>
  ${worlds
    .filter((w) => !w.parent)
    .map((w) => branch(w, 0))
    .join("")}
  <button class="primary" id="new">+ New universe</button>`,
  );
  click("new", library);
}
click("tree", tree);
click("universe", tree);
function compare(other) {
  const pair = [u, other].map((w) => structuredClone(w));
  pair.forEach((w) => seek(w, horizon));
  const diff = pair[0].frames.findIndex(
    (f, i) =>
      f.values.some((v, j) => v !== pair[1].frames[i].values[j]) ||
      JSON.stringify(f.grain) !== JSON.stringify(pair[1].frames[i].grain),
  );
  modal(
    "Compare realities",
    `<p>${diff < 0 ? "Identical outcomes across this horizon." : "First different snapshot · " + m().date(diff)}</p>
<input aria-label="Comparison time" id="sync" style="width:100%" type="range" min="0" max="${horizon}" value="${diff < 0 ? u.cursor : diff}"><h3 id="when"></h3><div class="compare">${pair.map((w, i) => `<div><small>${escape(w.name)}</small><div class="mini"><div class="planet" id="map${i}"></div></div><div id="result${i}"></div><p>After ${m().date(w.fork)} · ${policy(w)}</p></div>`).join("")}</div>
<details><summary>Underlying causes and rules</summary>${assumptions()}</details>`,
  );
  const maps = pair.map((_, i) => planet($("map" + i), null, true));
  cleanup = () => maps.forEach((p) => p.dispose());
  function sync() {
    const t = +$("sync").value;
    $("when").textContent = m().date(t);
    pair.forEach((w, i) => {
      const f = w.frames[t];
      maps[i].display(m(), w.model, f, t);
      $("result" + i).innerHTML =
        m()
          .labels.map(
            (n, j) =>
              `<div class="metric">${n} <b>${Math.round(f.values[j])}</b>${trace(w.frames, t, j)}</div>`,
          )
          .join("") +
        (f.grain ? balances(f.grain) : "") +
        "<h3>" +
        f.title +
        "</h3>" +
        (t ? m().rules[f.i] : m().premise) +
        (f.pressure
          ? `<p class="loss">Prior shortages · −${f.pressure.toFixed(2)} stability before limits</p>`
          : "");
    });
  }
  $("sync").oninput = sync;
  sync();
}
const prefix = "genesis:v1:";
function archive() {
  modal(
    "Reality archives",
    `<p>Save and export include every open universe. Loading replaces this workspace. Save current work first.</p>
<div class="row"><button id="download" class="outline">Export JSON</button><button id="import">Import JSON</button><input id="file" type="file" accept=".json" hidden></div><div id="saved"></div><p><a href="classic.html#archives" target="_blank" rel="noopener">Open v1 archives ↗</a></p>`,
  );
  click("download", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([pack(worlds, u)], { type: "application/json" }),
    );
    a.download = "genesis.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  click("import", () => $("file").click());
  $("file").onchange = async () => {
    try {
      const f = $("file").files[0];
      if (!f) return;
      if (f.size > 200000) throw Error();
      load(await f.text());
    } catch {
      fail("Invalid or oversized Genesis file.");
    }
  };
  try {
    const keys = Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .sort()
      .reverse();
    if (!keys.length) $("saved").textContent = "No local saves yet.";
    for (const key of keys) {
      const row = document.createElement("div");
      row.className = "item";
      try {
        const { active } = restore(localStorage.getItem(key));
        row.textContent =
          active.name +
          " · " +
          models[active.model].date(active.cursor) +
          " · " +
          new Date(+key.slice(prefix.length)).toLocaleString();
        const open = document.createElement("button");
        open.textContent = "Load";
        open.onclick = () => load(localStorage.getItem(key));
        row.append(open);
      } catch {
        row.textContent = "Unreadable archive";
      }
      const del = document.createElement("button");
      del.textContent = "Delete";
      del.onclick = () => {
        if (confirm("Delete this local save?")) {
          localStorage.removeItem(key);
          archive();
        }
      };
      row.append(del);
      $("saved").append(row);
    }
  } catch {
    fail("Storage unavailable. Use JSON export.");
  }
}
function load(raw) {
  try {
    const data = restore(raw);
    if (!confirm("Replace open universes with this experiment?")) return;
    worlds = data.worlds;
    select(data.active);
  } catch {
    fail("Invalid or incompatible Genesis experiment.");
  }
}
click("archive", archive);
click("save", () => {
  try {
    localStorage.setItem(prefix + Date.now(), pack(worlds, u));
    notify("Experiment saved to Archives");
  } catch {
    notify("Local storage unavailable. Export JSON in Archives.");
  }
});
document.addEventListener("click", (e) => {
  const d = e.target.closest("button")?.dataset;
  if (!d) return;
  if (d.start) configure(d.start, false);
  if (d.fork !== undefined) configure(u.model, true);
  if (d.mode) {
    globe.layer(d.mode);
    $("layer").innerHTML = icon("layers") + d.mode;
    close();
  }
  if (d.city !== undefined) {
    move(+d.when);
    region(+d.city);
  }
  if (d.place) region(+d.place);
  if (d.rule) inspect(u.cursor, +d.rule);
  if (d.t) inspect(+d.t, u.frames[d.t].i ?? 0);
  if (d.cause) inspect(+d.at, +d.cause);
  if (d.jump) {
    move(+d.jump);
    close();
  }
  if (d.before) {
    move(+d.before);
    configure(u.model, true);
  }
  if (d.select) select(worlds[d.select]);
  if (d.compare) compare(worlds[d.compare]);
  if (d.rename) {
    const name = prompt("Universe name", worlds[d.rename].name)?.trim();
    if (name && name.length <= 60) {
      worlds[d.rename].name = name;
      render();
      tree();
    } else if (name !== undefined) fail("Use 1–60 characters.");
  }
  if (
    d.remove &&
    confirm("Remove from workspace? Saved experiments are unchanged.")
  ) {
    worlds.splice(+d.remove, 1);
    tree();
  }
});
move(4);
