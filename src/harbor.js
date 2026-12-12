// A fictional port vignette. Seeded geometry stays fixed as the user scrubs.
import { models } from "./models.js";
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function temple(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
 <path fill="#342b31" d="M0 0h126v-55L54 -80 0 -57Z"/>
 <path fill="#bf7747" d="M-5 -54l58 -27 58 27z"/><path fill="#5a3632" d="M5 -57l48 -20 47 20z"/>
 <path stroke="#e0a062" stroke-width="3" d="M-6 -54h117M-4 -48h112M-4 -5h112"/>
 ${repeat(8, (i) => `<path fill="#955739" d="M${i * 14} -46h10v4h-1v35h-8v-35h-1z"/><path d="M${2 + i * 14} -44v37" stroke="#f4b06c" stroke-width="2"/>`)}
 <path fill="#663e35" d="M-8 -4h120v3h5v4H-12v-4h4z"/></g>`;
}
function ship(x, y, s, west) {
  return `<g class="vessel" transform="translate(${x} ${y}) scale(${west ? -s : s} ${s})">
 <path d="M-49 -12 Q-35 0 42 -11L52 -21 38 -2 Q20 6 -33 1Z" fill="#171c26"/>
 <path d="M-47 -10L0 -61 39 -10M0 -6V-67M-26 -54H25" stroke="#29252c" fill="none" stroke-width="1.8"/>
 <path d="M-23 -53H23Q34 -36 21 -18Q-1 -26 -24 -18Q-13 -33 -23 -53" fill="#f3c384"/>
 <path d="M-6 -53H1Q10 -38 3 -22L-4 -22Q3 -36 -6 -53" fill="#b85b37"/>
 <path d="M0 -68l20 4 -20 4Z" fill="#a34132"/><path d="M-38 6h79M-22 11h29" stroke="#f3b974" opacity=".52"/></g>`;
}
export function harbor(frame, index, prefix="port") {
  const city = frame.grain.cities[index];
  let seed = index + 71;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sun = [535, 196, 510, 300, 415][index];
  const full = city.stock / city.need;
  const shortage = city.deficit / city.need;
  const ships = Math.min(5, Math.ceil((city.incoming + city.outgoing) / 6));
  const crates = Math.min(15, Math.ceil(full * 5));
  const towers = Math.round(frame.values[2] * 0.12);
  const lit = Math.min(1, 0.17 + 0.5 * full) * (1 - shortage);
  const town = (line, large, fill, roof) =>
    repeat(Math.floor(800 / large) + 1, (i) => {
      const x = i * large - 10,
        y = line - 8 - random() * large * 1.6,
        w = large * (0.8 + random() * 0.6);
      const light = random() < lit ? "#ffd38b" : "#492f30";
      return `<rect x="${x}" y="${y}" width="${w}" height="${line - y + 15}" fill="${fill}"/>
   <path d="M${x - 2} ${y}l${w / 2 + 2} -${large * 0.34} ${w / 2 + 2} ${large * 0.34}Z" fill="${roof}"/>
   <path stroke="${light}" stroke-width="2.6" d="M${x + 4} ${y + 4}v5m6 -5v5"/>`;
    });
  const x = [106, 533, 116, 560, 130][index];
  const name = models.rome.places[index][0];
  return `<svg class="harbor" viewBox="0 0 800 295" role="img" aria-label="Illustrative port of ${name}. ${ships} trading ships and ${crates} grain stacks.">
 <defs>
 <linearGradient id="${prefix}-sky" x2="0" y2="1"><stop stop-color="#273650"/><stop offset=".48" stop-color="#a46450"/><stop offset="1" stop-color="#ffbf65"/></linearGradient>
 <radialGradient id="${prefix}-haze"><stop stop-color="#ffde88"/><stop offset="1" stop-color="#ff9248" stop-opacity="0"/></radialGradient>
 <linearGradient id="${prefix}-water" x2="0" y2="1"><stop stop-color="#6f6060"/><stop offset=".5" stop-color="#2a3d4c"/><stop offset="1" stop-color="#111e2a"/></linearGradient>
 </defs>
 <rect width="800" height="196" fill="url(#${prefix}-sky)"/>
 <circle cx="${sun}" cy="111" r="189" fill="url(#${prefix}-haze)"/>
 <circle cx="${sun}" cy="111" r="34" fill="#fff1b0"/>
 ${repeat(28, () => `<ellipse cx="${800 * random()}" cy="${120 * random()}" rx="${10 + 90 * random()}" ry="${0.5 + random() * 2.5}" fill="#ffdb9a" opacity=".14"/>`)}
 ${repeat(2, (j) => `<path d="M0 201 ${repeat(42, (k) => `L${k * 20} ${99 + j * 30 + random() * 16 + 21 * Math.sin((k + index * 8 + j * 10) * 0.24)}`)} V202Z" fill="${j ? "#674044" : "#975b4b"}" opacity=".65"/>`)}
 ${town(157, 14, "#7e4c40", "#683e37")}
 <path d="M${x - 50} 154v-28h210v32z" fill="#513334"/>
 ${temple(x, 126, index === 4 ? 0.72 : 1.04)}
 ${repeat(18, (j) => `<path d="M${x - 16 + (j % 2 ? 145 : 0) + random() * 42} 158q-7 -26 0 -${32 + random() * 46}q8 18 2 76" fill="#323032"/>`)}
 ${town(182, 22, "#492f32", "#713936")}
 <g transform="translate(${x < 300 ? 790 : 10} 191) scale(${x < 300 ? -1 : 1} 1)">
 ${repeat(towers, (i) => `<path transform="translate(${i * 34})" fill="#2c2530" stroke="#563634" d="M0 0V-50H35V0H30V-22a12 12 0 0 0 -24 0V0Z"/>`)}
 </g>
 <path d="M0 181H800V194H0Z" fill="#221f29"/>
 <rect y="194" width="800" height="102" fill="url(#${prefix}-water)"/>
 ${repeat(260, () => `<rect x="${random() * 800}" y="${194 + random() * 100}" width="${random() * 46}" height="${random() * 2}" fill="#f1ca98" opacity="${random() * 0.23}"/>`)}
 ${repeat(90, () => `<rect x="${sun - 46 + random() * 70}" y="${194 + random() * 94}" width="${2 + random() * 40}" height="1.5" fill="#ffbf61" opacity="${random() * 0.8}"/>`)}
 ${repeat(ships, (i) => ship([421, 245, 600, 511, 340][i], [243, 221, 214, 205, 202][i], [1.27, 0.85, 0.67, 0.55, 0.42][i], city.outgoing > city.incoming))}
 <path d="M0 234H138L287 295H0Z" fill="#1e1c25"/><path d="M0 241H132L262 295" stroke="#905a41" stroke-width="2" fill="none"/>
 ${repeat(crates, (i) => `<g class="cargo" transform="translate(${18 + (i % 5) * 24} ${256 - Math.floor(i / 5) * 17})"><rect height="17" width="23" fill="#885337" stroke="#30222a"/><path d="M1 1h21L1 16M5 0v17M19 0v17" fill="none" stroke="#d09255"/></g>`)}
 <path d="M800 250H730L645 295H800Z" fill="#121921"/>
 ${repeat(6, (i) => `<path fill="#141922" d="M${710 + i * 17} 289q-18 -62 0 -${70 + random() * 70}q15 49 2 125"/>`)}
 <rect width="800" height="295" fill="#5a1821" opacity="${shortage * 0.54}"/>
 </svg>`;
}
