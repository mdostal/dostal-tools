#!/usr/bin/env node
// Text-only prints with role-based typography. Sizing every line to the full width makes short connector lines
// ("IT'S A") the loudest thing on the shirt. Here every row has a role: the punchline is the biggest thing on the shirt,
// setup lines are small and letterspaced, and a few type devices (strike, underline, pill, stamp box) carry the joke.
// Type only, no art.
//
//   npm install @vercel/og            (once, in the folder you run from)
//   python3 measure-widths.py <spec.json> <widths.json>
//   SCALE=1 node text-prints.mjs <spec.json> <widths.json> <outDir>     # 1200 x 1500 preview (4:5)
//   SCALE=3 node text-prints.mjs <spec.json> <widths.json> <outDir>     # 3600 x 4500 = 12 x 15 in at 300 dpi
//
// Re-render at SCALE=3 for print; never upscale the 1x render. Writes <outDir>/<id>-dark.png (light ink for dark
// garments) and <id>-light.png (dark ink for light garments), both on a transparent background.
//
// spec.json:
// {
//   "fonts": { "display": "fonts/Display-900.woff", "setup": "fonts/Display-800.woff", "mono": "fonts/Mono-600.woff" },
//   "inks":  { "dark":  { "ink": "#EDE6DA", "accent": "#E07A33", "knock": "#161412" },
//              "light": { "ink": "#1E1B19", "accent": "#B84E12", "knock": "#FBF6EE" } },
//   "items": { "s01": { "kids": true, "rows": [["s", "IT'S NOT A"], ["pi", "MESS,", "strike"], ["s", "IT'S A"], ["p", "PROTOTYPE."]] },
//              "s12": { "mono": true, "rows": [["p", "404:"], ["m", "SLEEP"], ["s", "NOT FOUND."]] } }
// }
// Font paths are relative to spec.json. Use .woff or .ttf (not .woff2).
// Roles: s = setup (small, letterspaced), m = middle (medium), p = punchline (biggest, accent color),
//        pi = punchline in the main ink, a = aside (a tilted stamp in the accent color).
// Devices (optional third entry): strike, under, pill, box, tilt, pause, layers.
import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "@vercel/og";

const [specPath, widthsPath, outDir] = process.argv.slice(2);
if (!specPath || !widthsPath || !outDir) {
  console.error("usage: SCALE=3 node text-prints.mjs <spec.json> <widths.json> <outDir>");
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });
const SPEC = JSON.parse(fs.readFileSync(specPath, "utf8"));
const WID = JSON.parse(fs.readFileSync(widthsPath, "utf8"));
const font = (f) => { const b = fs.readFileSync(path.resolve(path.dirname(specPath), f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const fonts = [
  { name: "Display", data: font(SPEC.fonts.display), weight: 900, style: "normal" },
  { name: "Setup", data: font(SPEC.fonts.setup ?? SPEC.fonts.display), weight: 800, style: "normal" },
  ...(SPEC.fonts.mono ? [{ name: "Mono", data: font(SPEC.fonts.mono), weight: 400, style: "normal" }] : []),
];
const INKS = SPEC.inks ?? { dark: { ink: "#EDE6DA", accent: "#E07A33", knock: "#161412" }, light: { ink: "#1E1B19", accent: "#B84E12", knock: "#FBF6EE" } };
const S = Number(process.env.SCALE || 1); // print-resolution scale: every px constant below is multiplied by S
const W = 1200 * S, H = 1500 * S, PAD = 80 * S, INNER = W - 2 * PAD;
const LS = { s: 0.08 }; // setup letterspacing in em
const el = (type, style, children) => ({ type, props: { style: { display: "flex", ...style }, children } });
// Size that makes text fill `w` px, from measured advance widths (em) plus letterspacing.
const fitTo = (t, face, w, ls = 0) => {
  const em = WID[face]?.[t];
  if (em === undefined) throw new Error(`no width for "${t}" in ${face}; rerun measure-widths.py`);
  return Math.floor((w * 0.97) / (em + ls * t.length));
};

function layout(item, k) {
  const c = INKS[k];
  const rows = item.rows;
  const mono = !!item.mono;
  const face = (r) => (mono ? "Mono" : r === "s" ? "Setup" : "Display");
  // The punchline sets the scale; everything else is a fraction of it so the hierarchy always reads punch-first.
  const punch = rows.find((r) => r[0] === "a") ?? rows.find((r) => r[0] === "p" || r[0] === "pi") ?? rows[0];
  const pdev = punch[2];
  const pw = mono ? INNER * 0.8 : pdev === "box" || pdev === "pill" ? INNER * 0.84 : pdev === "pause" ? INNER * 0.8 : INNER;
  const P = Math.min((mono ? 300 : 420) * S, fitTo(punch[1], face(punch[0]), pw));
  const sizeOf = (r) => {
    const [role, t, dev] = r;
    const w = mono ? INNER * 0.8 : dev === "pill" || dev === "box" ? INNER * 0.8 : INNER;
    const fit = fitTo(t, face(role), w, LS[role] ?? 0);
    if (r === punch) return P;
    if (role === "p" || role === "pi") return Math.min(fit, P);
    if (role === "m") return Math.min(fit, Math.round(P * 0.55), 230 * S);
    return Math.min(fit, Math.max(72 * S, Math.round(P * (mono ? 0.45 : 0.36))), (mono ? 150 : 135) * S); // setup
  };
  let sizes = rows.map(sizeOf);
  const lh = (r, i) => sizes[i] * (r[0] === "s" ? 1.25 : 1.0) + (["pill", "box", "a"].includes(r[2] ?? r[0]) || r[0] === "a" ? sizes[i] * 0.45 : 0) + (r[2] === "under" || r[2] === "layers" ? sizes[i] * 0.22 : 0);
  const room = H - 2 * PAD - 60 * S;
  const tot = rows.reduce((a, r, i) => a + lh(r, i), 0);
  if (tot > room) sizes = sizes.map((x) => Math.floor((x * room) / tot));
  const kid = !!item.kids;
  const row = (r, i) => {
    const [role, t, dev] = r, size = sizes[i];
    const color = role === "p" || role === "a" ? c.accent : c.ink;
    const base = { fontFamily: face(role), fontSize: size, lineHeight: 1, whiteSpace: "nowrap", color, letterSpacing: role === "s" ? `${LS.s}em` : mono ? "0" : "-0.01em" };
    const txt = el("div", base, t);
    if (dev === "pill") return el("div", { background: c.accent, borderRadius: size * 0.5, padding: `${size * 0.14}px ${size * 0.42}px ${size * 0.2}px`, marginTop: size * 0.18, transform: kid ? "rotate(-3deg)" : "rotate(0deg)" }, [el("div", { ...base, color: c.knock }, t)]);
    if (dev === "box") return el("div", { border: `${Math.round(size * 0.07)}px solid ${c.accent}`, borderRadius: size * 0.08, padding: `${size * 0.1}px ${size * 0.22}px ${size * 0.14}px`, transform: "rotate(-5deg)" }, [txt]);
    if (role === "a") return el("div", { border: `${Math.round(size * 0.08)}px solid ${c.accent}`, borderRadius: size * 0.1, padding: `${size * 0.08}px ${size * 0.25}px ${size * 0.12}px`, marginTop: size * 0.3, transform: "rotate(-6deg)" }, [txt]);
    if (dev === "strike") return el("div", { position: "relative", alignItems: "center" }, [txt, el("div", { position: "absolute", left: -size * 0.08, right: -size * 0.08, top: size * 0.46, height: Math.max(12 * S, size * 0.1), background: c.accent, transform: "rotate(-4deg)" }, [])]);
    if (dev === "under") return el("div", { flexDirection: "column", alignItems: "center" }, [txt, el("div", { width: "70%", height: Math.max(14 * S, size * 0.09), borderRadius: 99 * S, background: role === "p" ? c.ink : c.accent, marginTop: size * 0.1 }, [])]);
    if (dev === "layers") return el("div", { flexDirection: "column", alignItems: "center" }, [txt, ...[1, 0.82, 0.64].map((f) => el("div", { width: `${f * 100}%`, height: Math.max(10 * S, size * 0.06), borderRadius: 99 * S, background: c.ink, marginTop: size * 0.06 }, []))]);
    if (dev === "pause") return el("div", { alignItems: "center", gap: size * 0.18 }, [el("div", { gap: size * 0.1 }, [0, 1].map(() => el("div", { width: size * 0.16, height: size * 0.78, borderRadius: size * 0.04, background: c.ink }, []))), txt]);
    if (dev === "tilt") return el("div", { transform: "rotate(-4deg)" }, [txt]);
    if (kid && r === punch) return el("div", { transform: "rotate(-3deg)" }, [txt]);
    return txt;
  };
  return el("div", { width: W, height: H, padding: PAD, flexDirection: "column", justifyContent: "center", alignItems: mono ? "flex-start" : "center" },
    mono
      ? [el("div", { flexDirection: "column", alignItems: "flex-start", gap: 18 * S }, [
          // Terminal look: a prompt caret on the first line and a cursor block after the last.
          ...rows.map((r, i) => el("div", { alignItems: "baseline" }, [i === 0 ? el("div", { fontFamily: "Mono", fontSize: sizes[i], color: c.accent, width: sizes[i] * 0.9 }, ">") : el("div", { width: sizes[0] * 0.9 }, []), row(r, i)])),
          el("div", { width: sizes[rows.length - 1] * 0.5, height: sizes[rows.length - 1] * 0.12, background: c.accent, marginLeft: sizes[0] * 0.9, marginTop: 10 * S }, []),
        ])]
      : rows.map((r, i) => el("div", { margin: `${r[0] === "s" ? sizes[i] * 0.12 : sizes[i] * 0.03}px 0` }, [row(r, i)])));
}

const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
let n = 0;
for (const [id, item] of Object.entries(SPEC.items)) {
  if (only && !only.includes(id)) continue;
  for (const k of ["dark", "light"]) {
    const res = new ImageResponse(layout(item, k), { width: W, height: H, fonts });
    fs.writeFileSync(path.join(outDir, `${id}-${k}.png`), Buffer.from(await res.arrayBuffer()));
    n++;
  }
}
console.log("rendered", n, "at", `${W}x${H}`);
