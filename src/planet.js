import { drawLinks } from "./overlays.js";
import { hub } from "./models.js";
const vertex = `attribute vec2 p;
varying vec2 v;
void main(){v=p;gl_Position=vec4(p,0.,1.);}`;
const fragment = `precision highp float;
varying vec2 v;
uniform sampler2D land,night,cloud;
uniform vec2 center;
uniform float zoom,sun,activity,drift,layer;
void main(){
vec2 p=v*1.16/zoom;
float r=length(p);
vec3 light=normalize(vec3(-.84*cos(sun),.57,-.08+.95*sin(sun)));
float lit=dot(vec3(p,0.),light);
vec3 air=mix(vec3(.18,.53,.98),vec3(1.,.61,.26),smoothstep(.0,.75,lit));
if(r>1.){
float haze=(exp(-26.*(r-1.))+.18*exp(-8.*(r-1.)))*(.26+max(0.,lit)*.71)*(1.-smoothstep(1.08,1.16,r));
gl_FragColor=vec4(air,haze);return;}
float z=sqrt(1.-r*r);
float c=cos(center.y),s=sin(center.y);
vec2 uv=vec2(.5+(atan(p.x,z*c-p.y*s)+center.x)/6.283185,.5-asin(clamp(p.y*c+z*s,-1.,1.))/3.141593);
vec3 base=texture2D(land,uv).rgb;
float clouds=texture2D(cloud,uv+vec2(drift,0.)).r;
float daylight=smoothstep(-.22,.55,lit+z*light.z);
vec3 city=texture2D(night,uv).rgb;
float lamps=smoothstep(.018,.28,city.r-.43*city.b);
vec3 ground=mix(base,vec3(dot(base,vec3(.3,.55,.15))),.45);
ground=mix(ground,vec3(.96,.96,.98),clouds*.68);
vec3 col=ground*mix(vec3(.16,.27,.39),vec3(1.5,1.16,.83),daylight)+vec3(.008,.025,.048);
col+=vec3(1.,.53,.14)*pow(lamps,.63)*activity*2.2*(1.-daylight*.88)*layer;
col+=air*pow(1.-z,3.)*(.46+daylight*.84);
col+=air*exp(-155.*(1.-r))*.8;
gl_FragColor=vec4(col,1.);
}`;
const rad = Math.PI / 180;
function program(g) {
  const pr = g.createProgram();
  for (const [type, src] of [
    [g.VERTEX_SHADER, vertex],
    [g.FRAGMENT_SHADER, fragment],
  ]) {
    const sh = g.createShader(type);
    g.shaderSource(sh, src);
    g.compileShader(sh);
    g.attachShader(pr, sh);
  }
  g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS))
    throw Error("Shader unavailable");
  g.useProgram(pr);
  const b = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, b);
  g.bufferData(
    g.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    g.STATIC_DRAW,
  );
  const a = g.getAttribLocation(pr, "p");
  g.enableVertexAttribArray(a);
  g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const loc = (name) => g.getUniformLocation(pr, name);
  return {
    texture(img, i) {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.generateMipmap(g.TEXTURE_2D);
      g.uniform1i(loc(["land", "night", "cloud"][i]), i);
    },
    render(lon, lat, settings) {
      g.viewport(0, 0, g.canvas.width, g.canvas.height);
      g.uniform2f(loc("center"), lon * rad, lat * rad);
      for (const [key, value] of Object.entries(settings))
        g.uniform1f(loc(key), value);
      g.drawArrays(g.TRIANGLES, 0, 3);
    },
  };
}
const textures = ["daymap", "nightmap", "clouds"].map((name) => {
  const img = new Image();
  img.src = "assets/" + name + ".jpg";
  return img.decode().then(() => img);
});
export function strength(id, v) {
  return (v[0] + v[2] + (id === "rome" ? v[1] : 100 - v[1])) / 300;
}
export function planet(host, inspect, small = false) {
  const canvas = document.createElement("canvas");
  const markers = document.createElement("div");
  const pins = [];
  const links = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  links.setAttribute("class", "links");
  links.setAttribute("viewBox", "0 0 600 600");
  links.setAttribute("aria-hidden", "true");
  host.append(canvas, links, markers);
  let lon = 14,
    lat = 28,
    zoom = 1,
    quality = 1,
    mode = "Activity",
    sun = 0,
    drift = 0,
    model,
    values,
    grain,
    id,
    renderer,
    ready = false;
  function fallback() {
    renderer = null;
    ready = true;
    host.classList.add("flat");
    draw();
  }
  canvas.addEventListener("webglcontextlost", fallback);
  try {
    const g = canvas.getContext("webgl", {
      antialias: false,
      premultipliedAlpha: false,
    });
    renderer = program(g);
    Promise.all(textures)
      .then((images) => {
        if (!renderer) return;
        images.forEach((img, i) => renderer.texture(img, i));
        ready = true;
        draw();
      })
      .catch(fallback);
  } catch {
    fallback();
  }
  function draw() {
    if (!ready || !model) return;
    const activity = strength(id, values);
    if (renderer) {
      if (!small) {
        const angle = Math.atan2(-0.57, -0.84 * Math.cos(sun));
        const flare = host.parentElement.querySelector(".sunrise");
        const radius = zoom / 2.32;
        flare.style.left = (0.5 + radius * Math.cos(angle)) * 100 + "%";
        flare.style.top = (0.5 + radius * Math.sin(angle)) * 100 + "%";
        flare.style.opacity =
          zoom > 1.12 ? 0 : Math.max(0, 1 - Math.abs(Math.sin(sun)) * 0.8);
      }
      const size = Math.min(
        small ? 420 : quality * 1400,
        Math.round(
          host.clientWidth * Math.min(devicePixelRatio, 1.6) * quality,
        ),
      );
      if (size !== canvas.width) canvas.width = canvas.height = size;
      renderer.render(lon, lat, {
        zoom,
        sun,
        activity,
        drift,
        layer: +(mode === "Activity"),
      });
    }
    links.replaceChildren();
    const points = [];
    if (mode === "Terrain") {
      markers.replaceChildren();
      return;
    }
    model.places.forEach(([name, y, x], i) => {
      const a = (x - lon) * rad,
        b = y * rad,
        l = lat * rad;
      const z =
        Math.sin(b) * Math.sin(l) + Math.cos(b) * Math.cos(a) * Math.cos(l);
      const px = renderer
        ? 0.5 + (zoom * Math.cos(b) * Math.sin(a)) / 2.32
        : 0.5 + x / 360;
      const py = renderer
        ? 0.5 -
          (zoom *
            (Math.sin(b) * Math.cos(l) -
              Math.cos(b) * Math.cos(a) * Math.sin(l))) /
            2.32
        : 0.5 - y / 180;
      if ((renderer && z <= 0) || px < 0 || py < 0 || px > 1 || py > 1) {
        pins[i]?.remove();
        return;
      }
      points[i] = [px * 600, py * 600];
      // Preserve focus and pointer targets while redrawing visible cities.
      const pin = (pins[i] ??= document.createElement(
        small ? "span" : "button",
      ));
      delete pin.dataset.label;
      pin.textContent = "";
      pin.className = "pin";
      if (grain?.cities[i].deficit > 0) pin.classList.add("shortage");
      pin.style.cssText = `left:${px * 100}%;top:${py * 100}%;--size:${4 + hub(id, i, values).score * (i ? 0.085 : 0.14)}px`;
      pin.title = name;
      pin.ariaLabel = "Inspect " + name;
      if (!small) {
        pin.onclick = () => inspect(i);
        if (
          mode === "Places" &&
          renderer &&
          host.clientWidth > 500 &&
          zoom > 1.45
        )
          pin.textContent = name;
        else if (!i) pin.dataset.label = name;
      }
      if (!pin.parentNode)
        markers.insertBefore(
          pin,
          pins.slice(i + 1).find((p) => p?.parentNode === markers) ?? null,
        );
    });
    if (renderer && mode === "Activity")
      drawLinks(links, points, id, values, grain);
  }
  let drag;
  canvas.onpointerdown = (e) => {
    drag = e;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag || !renderer) return;
    const k = 135 / host.clientWidth / zoom;
    lon -= (e.clientX - drag.clientX) * k;
    lat = Math.max(-85, Math.min(85, lat + (e.clientY - drag.clientY) * k));
    drag = e;
    draw();
  };
  canvas.onlostpointercapture = () => (drag = null);
  function scale(d) {
    zoom = Math.min(2.6, Math.max(0.7, zoom * d));
    draw();
  }
  canvas.onwheel = (e) => {
    if (renderer) {
      e.preventDefault();
      scale(Math.exp(-e.deltaY * 0.001));
    }
  };
  if (!small) {
    new ResizeObserver(draw).observe(host);
    host.onkeydown = (e) => {
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      lon += { ArrowLeft: -6, ArrowRight: 6 }[e.key] || 0;
      lat = Math.min(
        85,
        Math.max(-85, lat + ({ ArrowUp: 6, ArrowDown: -6 }[e.key] || 0)),
      );
      draw();
    };
  }
  return {
    scale,
    display(m, key, frame, t) {
      model = m;
      id = key;
      values = frame.values;
      grain = frame.grain;
      drift = t * 0.002;
      sun = (t - 4) * 0.25 - 0.09;
      draw();
    },
    layer(value) {
      mode = value;
      draw();
    },
    resolution(q) {
      quality = q;
      draw();
    },
    focus(i) {
      lat = model.places[i][1];
      lon = model.places[i][2];
      zoom = 1.1;
      draw();
    },
    dispose() {
      canvas
        .getContext("webgl")
        ?.getExtension("WEBGL_lose_context")
        ?.loseContext();
    },
  };
}
