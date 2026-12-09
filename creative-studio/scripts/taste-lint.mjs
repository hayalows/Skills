#!/usr/bin/env node
// Taste lint: flags the visible habits of generic and AI-made design in HTML, CSS or SVG.
// It cannot judge taste. It finds questions a designer must answer. Findings:
//   block  - must fix (placeholder text, emoji in brand material, missing fonts)
//   ask    - must justify in the decision record or fix
//   note   - worth a look
// Usage: node taste-lint.mjs file.html [more files] [--brief brief.json] [--internal] [--json] [--strict]
//   --brief flags times in the work that the brief does not contain; --internal skips the process-jargon check for working files
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { DEFAULT_FACES } from "./genome-data.mjs";

const SLOP_WORDS = ["elevate", "elevated", "seamless", "seamlessly", "unlock", "empower", "empowering", "curated", "journey", "redefine", "redefined", "next-level", "cutting-edge", "world-class", "game-changer", "revolutionize", "supercharge", "synergy", "delve", "tapestry", "unleash", "bespoke experience", "home away from home", "taste the difference", "made with love", "luxury redefined"];
const PLACEHOLDER = [/lorem ipsum/i, /dolor sit amet/i, /\bplaceholder\b/i, /\bTODO\b/, /\bTBD\b/, /your (logo|text|headline) here/i, /\[(insert|name|company)[^\]]*\]/i, /\[[A-Z][A-Z _-]{2,}\]/];
const AI_HEXES = ["#6366f1", "#8b5cf6", "#7c3aed", "#a855f7", "#4f46e5", "#3b82f6", "#0ea5e9", "#06b6d4", "#14b8a6", "#0f172a", "#1e293b", "#f8fafc", "#e2e8f0"];
const EMOJI = /\p{Extended_Pictographic}/u;
// Words that belong in the studio's working files, not in a client book.
const PROCESS_JARGON = ["divergence engine", "genome", "seed", "crit panel", "taste-lint", "taste lint", "lint", "goldweight", "proof studio", "identity studio", "logo design intelligence", "lunour", "visual intelligence", "timed test", "creative studio", "kiln", "self-review", ".py", ".mjs", "agent team architect"];

function hexToRgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(c => c + c).join(""); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function hue([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return null; let h; if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; return (h * 60 + 360) % 360; }
function sat([r, g, b]) { const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255; return mx === 0 ? 0 : (mx - mn) / mx; }

function toPx(v, unit) { const n = parseFloat(v); if (unit === "pt") return n * 1.333; if (unit === "rem" || unit === "em") return n * 16; if (unit === "mm") return n * 3.78; return n; }

// Remove elements marked data-lint="ignore" (counter-examples, competitor studies, rejected concepts).
export function stripIgnored(src, value = "ignore") {
  let out = src, guard = 0;
  const re = new RegExp(`<(\\w+)([^>]*\\sdata-lint="${value}"[^>]*)>`, "i");
  while (guard++ < 500) {
    const m = re.exec(out); if (!m) break;
    const tag = m[1].toLowerCase(); let depth = 0, i = m.index, end = -1;
    const scan = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, "gi"); scan.lastIndex = i;
    let t; while ((t = scan.exec(out))) { if (t[2] === "/") continue; depth += t[1] ? -1 : 1; if (depth === 0) { end = scan.lastIndex; break; } }
    out = out.slice(0, i) + (end > 0 ? out.slice(end) : out.slice(i + m[0].length));
  }
  return out;
}

export function lint(src, file = "input", linkedCss = "", opts = {}) {
  src = stripIgnored(src);
  const findings = [];
  const add = (level, code, message, evidence) => findings.push({ level, code, message, ...(evidence !== undefined ? { evidence } : {}) });
  const text = src.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");

  const lower = text.toLowerCase();
  for (const re of PLACEHOLDER) { const m = text.match(re); if (m) add("block", "placeholder", "Placeholder text left in the work.", m[0]); }
  const emo = [...text].filter(ch => EMOJI.test(ch) && !/[©®™]/.test(ch));
  if (emo.length) add("block", "emoji", "Emoji in brand material. Draw a real glyph or remove it.", [...new Set(emo)].join(" "));

  const families = [...src.matchAll(/font-family\s*:\s*([^;}"]+|"[^"]+")/gi), ...src.matchAll(/font-family="([^"]+)"/gi)]
    .map(m => m[1].split(",")[0].replace(/['"]/g, "").trim()).filter(f => f && !/^(var\(|inherit|initial|serif|sans-serif|monospace)/i.test(f));
  const famSet = [...new Set(families)];
  const defaults = famSet.filter(f => DEFAULT_FACES.some(d => d.toLowerCase() === f.toLowerCase()));
  if (defaults.length) add("ask", "default-face", "Default face in use. State why this face, here, beats a face with a point of view.", defaults);
  if (famSet.length > 3) add("ask", "too-many-families", `${famSet.length} type families. Studios rarely need more than two or three.`, famSet);
  const declared = [...(src + linkedCss).matchAll(/@font-face[\s\S]*?font-family\s*:\s*['"]?([^;'"]+)/gi)].map(m => m[1].trim().toLowerCase());
  const systemOk = ["arial", "helvetica", "georgia", "times new roman", "system-ui", "courier new"];
  const undeclared = famSet.filter(f => !declared.includes(f.toLowerCase()) && !systemOk.includes(f.toLowerCase()));
  if (/<html|<style/i.test(src) && undeclared.length) add("block", "font-not-loaded", "Font named but not loaded with @font-face. The render will silently fall back.", undeclared);

  const sizes = [...src.matchAll(/font-size\s*:\s*([\d.]+)(px|pt|rem|em|mm)/gi), ...src.matchAll(/font-size="([\d.]+)(px|pt)?"/gi)].map(m => toPx(m[1], m[2] || "px")).filter(n => n > 0);
  if (sizes.length >= 3) {
    const ratio = Math.max(...sizes) / Math.min(...sizes);
    if (ratio < 4) add("ask", "flat-scale", `Largest type is only ${ratio.toFixed(1)}x the smallest. Expert layouts usually have a bold jump in scale somewhere.`, ratio.toFixed(2));
    const distinct = [...new Set(sizes.map(s => Math.round(s)))];
    if (distinct.length > 9) add("note", "many-sizes", `${distinct.length} distinct type sizes. A tighter scale reads as more deliberate.`, distinct.sort((a, b) => a - b));
  }

  const grads = [...src.matchAll(/(linear|radial|conic)-gradient\(([^)]*\)?[^)]*)\)/gi)];
  if (grads.length) {
    const purple = grads.filter(g => [...g[0].matchAll(/#([0-9a-f]{3,6})\b/gi)].some(h => { const c = hexToRgb(h[1]); const hu = hue(c); return hu !== null && hu >= 230 && hu <= 290 && sat(c) > 0.35; }));
    if (purple.length) add("ask", "ai-gradient", "Violet or indigo gradient: the most common AI default.", purple.length);
    else add("note", "gradient", `${grads.length} gradient(s). Make sure each one means something.`);
  }
  if (/backdrop-filter\s*:\s*blur/i.test(src)) add("ask", "glass", "Glass blur panels read as a template.");

  const hexes = [...new Set([...src.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => "#" + m[1].toLowerCase()))];
  const aiHex = hexes.filter(h => AI_HEXES.includes(h));
  if (aiHex.length) add("ask", "framework-palette", "Framework default colours (Tailwind slate, indigo, violet, sky). Choose colours for this brand.", aiHex);

  const sat_ = hexes.map(h => hexToRgb(h)).filter(c => sat(c) > 0.55 && Math.max(...c) > 120);
  const hues = sat_.map(hue).filter(h => h !== null);
  const hasRed = hues.some(h => h < 14 || h > 350), hasGold = hues.some(h => h >= 38 && h <= 56), hasGreen = hues.some(h => h >= 95 && h <= 165);
  if (hasRed && hasGold && hasGreen) add("ask", "flag-palette", "Red, gold and green together read as the Ghana flag (and other pan-African flags). Use only if the brief is about the nation.");

  const radius = (src.match(/border-radius\s*:\s*(1[2-9]|[2-9]\d)px/gi) || []).length;
  const shadow = (src.match(/box-shadow\s*:/gi) || []).length;
  if (radius >= 3 && shadow >= 3) add("ask", "card-soup", "Many rounded, shadowed boxes. Cards are a product-UI habit, rarely an identity's.", { radius, shadow });

  const eyebrows = (src.match(/text-transform\s*:\s*uppercase[^}]*letter-spacing\s*:\s*0?\.[1-9]/gi) || []).length + (src.match(/letter-spacing\s*:\s*0?\.[1-9][^}]*text-transform\s*:\s*uppercase/gi) || []).length;
  if (eyebrows >= 4) add("ask", "eyebrow-labels", "Small tracked capitals used as labels in many places. Keep only those a reader needs.", eyebrows);

  const centred = (src.match(/text-align\s*:\s*center/gi) || []).length + (src.match(/text-anchor="middle"/gi) || []).length;
  const lefted = (src.match(/text-align\s*:\s*(left|start)/gi) || []).length + (src.match(/text-anchor="start"/gi) || []).length;
  if (centred >= 4 && centred > lefted * 2) add("ask", "centred-everything", "Most text is centred. Centring everything is the median layout.", { centred, lefted });

  const slop = SLOP_WORDS.filter(w => new RegExp(`\\b${w.replace(/[-]/g, "[- ]")}\\b`).test(lower));
  if (slop.length) add("ask", "slop-words", "Words that sound generated. Say the specific thing instead.", slop);
  const dashes = (text.match(/—/g) || []).length;
  if (dashes >= 3) add("note", "em-dashes", `${dashes} em dashes in the copy. Heavy em dash use reads as generated.`, dashes);

  // Font names with digits or spaces must be quoted, or CSS and SVG fall back silently ("Source Sans 3", "Brygada 1918").
  const unquoted = [...src.matchAll(/font-family\s*[:=]\s*([^;"'}>]+)/gi), ...src.matchAll(/font\s*:\s*[^;"'}]*?\d+(?:\.\d+)?(?:pt|px|rem|em|mm)(?:\/[\d.]+)?\s+([^;"'}]+)/gi)]
    .map(m => m[1].split(",")[0].trim()).filter(f => /\d/.test(f) && /\s/.test(f) && !/^var\(/.test(f));
  if (unquoted.length) add("block", "unquoted-font-name", "Font family names that contain digits or spaces must be quoted, or the browser and SVG renderers fall back.", [...new Set(unquoted)]);

  if (opts.client !== false) {
    const jar = PROCESS_JARGON.filter(w => new RegExp(`(^|[^a-z])${w.replace(/[.]/g, "\\.")}([^a-z]|$)`).test(lower));
    if (jar.length) add("ask", "process-jargon", "Studio tools and process words in client-facing work. Move them to the working files or an appendix the client asked for.", jar);
  }
  if (opts.brief) {
    const factText = JSON.stringify(opts.brief).toLowerCase();
    // Content marked data-lint="sample" is labelled sample copy and is not traced.
    const figText = stripIgnored(src, "sample").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
    const figures = [...new Set([...figText.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m => m[0]))];
    const norm = t => t.replace(/^0(\d:)/, "$1");
    const factTimes = new Set([...factText.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m => norm(m[0])));
    const untraced = figures.filter(t => !factTimes.has(norm(t)));
    if (untraced.length) add("ask", "untraced-figure", "Times in the work that are not in the brief. Trace each to a fact, label it as a sample, or remove it. Check they do not contradict each other.", untraced);
  }

  const counts = { block: 0, ask: 0, note: 0 };
  findings.forEach(f => counts[f.level]++);
  return { file, families: famSet, sizes: sizes.length, colours: hexes.length, counts, findings };
}

if (process.argv[1]?.endsWith("taste-lint.mjs")) {
  const args = process.argv.slice(2);
  const bi = args.indexOf("--brief");
  const brief = bi >= 0 ? JSON.parse(readFileSync(args[bi + 1], "utf8")) : null;
  const files = args.filter((a, i) => !a.startsWith("--") && i !== bi + 1);
  if (!files.length) { console.error("usage: taste-lint.mjs file.html [...] [--brief brief.json] [--internal] [--json] [--strict]"); process.exit(2); }
  const results = files.map(f => {
    const src = readFileSync(f, "utf8");
    // Include local linked stylesheets so @font-face rules declared there count.
    const linked = [...src.matchAll(/<link[^>]+href="([^"]+\.css)"/gi)].map(m => join(dirname(f), m[1])).filter(existsSync).map(p => readFileSync(p, "utf8")).join("\n");
    return lint(src, f, linked, { brief, client: !args.includes("--internal") });
  });
  if (args.includes("--json")) console.log(JSON.stringify(results, null, 2));
  else for (const r of results) {
    console.log(`${r.file}: ${r.counts.block} block, ${r.counts.ask} ask, ${r.counts.note} note. Families: ${r.families.join(", ") || "none"}`);
    for (const f of r.findings) console.log(`  [${f.level}] ${f.code}: ${f.message}${f.evidence !== undefined ? " " + JSON.stringify(f.evidence) : ""}`);
  }
  const blocks = results.reduce((s, r) => s + r.counts.block, 0);
  process.exit(args.includes("--strict") && blocks ? 1 : 0);
}
