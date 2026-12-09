#!/usr/bin/env node
// Divergence Engine: deal distinct, cliché-aware creative genomes for a brief.
// A genome is a set of provocations across eleven design axes. It is not a design.
//
// Usage:
//   node diverge.mjs deal brief.json [--seed S] [--directions 3] [--ledger file.jsonl] [--out genomes.json] [--md genomes.md]
//   node diverge.mjs stats brief.json [--runs 200]
import { readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { AXES, AXIS_ORDER, INCOMPATIBLE, TYPE_LIBRARY, SECTORS, GLOBAL_CLICHES, DEFAULT_FACES } from "./genome-data.mjs";
const COVERAGE = JSON.parse(readFileSync(new URL("./type-coverage.json", import.meta.url), "utf8"));

// Faces that carry every language and currency the brief needs. Unknown faces are treated as failing.
export function supports(family, needs) {
  if (!needs || !needs.length) return true;
  const have = COVERAGE.supports[family];
  return !!have && needs.every(n => have.includes(n));
}

const LENSES = ["observational", "analogical", "typographic", "material"];

export function rng(seed) {
  const h = createHash("sha256").update(String(seed)).digest();
  let a = h.readUInt32LE(0);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function briefText(brief) {
  // Sector detection reads the name, sector and description only. Facts mention too many incidental words.
  return [brief.name, brief.sector, brief.description]
    .flat().filter(Boolean).join(" ").toLowerCase();
}

export function detectSectors(brief) {
  const declared = [brief.sector].flat().filter(Boolean).map(s => String(s).toLowerCase());
  const text = briefText(brief);
  const found = new Set(declared.filter(s => SECTORS[s]));
  for (const [key, s] of Object.entries(SECTORS)) {
    if (s.match.some(m => new RegExp(`(^|[^a-z])${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(text))) found.add(key);
  }
  return [...found];
}

function readLedger(path) {
  if (!path || !existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

function penaltyMap(sectors) {
  const p = {};
  for (const s of sectors) for (const [axis, ids] of Object.entries(SECTORS[s].penalise || {})) for (const id of ids) p[`${axis}:${id}`] = true;
  return p;
}

function pickWeighted(rand, items) {
  const total = items.reduce((s, i) => s + i.w, 0);
  if (total <= 0) return items[Math.floor(rand() * items.length)].opt;
  let r = rand() * total;
  for (const i of items) { r -= i.w; if (r <= 0) return i.opt; }
  return items[items.length - 1].opt;
}

function incompatible(genome, axis, id) {
  const key = `${axis}:${id}`;
  return INCOMPATIBLE.some(([a, b]) => (a === key && Object.entries(genome).some(([ax, o]) => `${ax}:${o.id}` === b)) || (b === key && Object.entries(genome).some(([ax, o]) => `${ax}:${o.id}` === a)));
}

export function distance(g1, g2) {
  return AXIS_ORDER.filter(a => g1[a].id !== g2[a].id).length;
}

export function signature(genome) {
  return createHash("sha256").update(AXIS_ORDER.map(a => `${a}:${genome[a].id}`).join("|")).digest("hex").slice(0, 16);
}

function suggestType(rand, stance, needs = []) {
  const pickRaw = arr => arr[Math.floor(rand() * arr.length)];
  const passing = arr => arr.filter(x => supports(x, needs));
  // Display: stay inside the dealt stance. If no face in it carries the brief's letters, say "draw it".
  const display_ = list => { const p = passing(list); return p.length ? pickRaw(p) : null; };
  if (stance === "clash-pair") {
    const stances = ["crisp-serif", "soft-serif", "grotesk-extreme", "condensed-poster", "wide-extended", "mono-utility", "slab-vernacular"];
    const usable = stances.filter(st => passing(TYPE_LIBRARY[st]).length);
    const pool = usable.length >= 2 ? usable : stances;
    const a = pickRaw(pool); let b = pickRaw(pool); let guard = 0;
    while (b === a && guard++ < 20) b = pickRaw(pool);
    return { display: display_(TYPE_LIBRARY[a]) || `Draw ${a} lettering`, support: display_(TYPE_LIBRARY[b]) || `Draw ${b} lettering`, needs, note: `Clash ${a} with ${b}. Give each face one job. The wordmark is still drawn.` };
  }
  const display = stance === "hand-drawn" ? "Draw the display lettering (Logo Design Intelligence, Custom Lettering Lab)" : (display_(TYPE_LIBRARY[stance]) || `Draw the display lettering: no ${stance} face in the library carries ${needs.join(", ")}`);
  const serifish = ["crisp-serif", "soft-serif", "slab-vernacular"].includes(stance);
  const base = rand() < 0.7 ? (serifish ? TYPE_LIBRARY.textSans : TYPE_LIBRARY.textSerif) : [...TYPE_LIBRARY.textSans, ...TYPE_LIBRARY.textSerif];
  const pool = passing(base).length ? passing(base) : base;
  let text = pickRaw(pool); let guard = 0;
  while (text === display && guard++ < 20) text = pickRaw(pool);
  return { display, text, needs, note: display.startsWith("Draw") ? "Draw the display lettering (or recommend a commercial face that carries the letters); the text face carries the brief's languages." : "A starting pair that carries the brief's languages and currency. The wordmark must still be drawn, not typed." };
}

export function deal(brief, { seed, directions = 3, ledger = [] } = {}) {
  seed = seed ?? randomBytes(6).toString("hex");
  const rand = rng(seed);
  const sectors = detectSectors(brief);
  const penal = penaltyMap(sectors);
  const allow = new Set(brief.allow || []);
  const avoid = new Set(brief.avoid || []);
  const locked = brief.lockedAxes || {};
  const needs = [...(brief.languages || []), ...(brief.currency ? [brief.currency] : [])].map(x => String(x).toLowerCase());
  const relevantLedger = ledger.filter(e => !e.sectors || e.sectors.some(s => sectors.includes(s)) || sectors.length === 0);
  const ledgerCount = {};
  for (const e of relevantLedger) for (const [a, id] of Object.entries(e.values || {})) ledgerCount[`${a}:${id}`] = (ledgerCount[`${a}:${id}`] || 0) + 1;

  const lensOffset = Math.floor(rand() * LENSES.length);
  const minDistance = Math.ceil(AXIS_ORDER.length * 0.7) - Object.keys(locked).length;
  const results = [];
  for (let d = 0; d < directions; d++) {
    const lens = LENSES[(lensOffset + d) % LENSES.length];
    let best = null, bestScore = -1;
    for (let attempt = 0; attempt < 200; attempt++) {
      const genome = {};
      for (const axis of AXIS_ORDER) {
        if (locked[axis]) { genome[axis] = AXES[axis].find(o => o.id === locked[axis]) || { id: locked[axis], label: locked[axis] }; continue; }
        const items = AXES[axis].map(opt => {
          const key = `${axis}:${opt.id}`;
          let w = 1;
          if (avoid.has(key)) w = 0;
          if (penal[key] && !allow.has(key)) w *= 0.12;
          if (ledgerCount[key]) w *= Math.max(0.15, Math.pow(0.6, ledgerCount[key]));
          if (results.some(r => r.genome[axis].id === opt.id)) w *= 0.08;
          if (axis === "idea_source" && opt.lens !== lens) w = 0;
          if (axis === "idea_source" && results.some(r => r.genome.idea_source.id === opt.id)) w = 0;
          if (incompatible(genome, axis, opt.id)) w = 0;
          return { opt, w };
        });
        if (items.every(i => i.w === 0)) items.forEach(i => { if (!avoid.has(`${axis}:${i.opt.id}`) && !incompatible(genome, axis, i.opt.id)) i.w = 0.01; });
        genome[axis] = pickWeighted(rand, items);
      }
      const minD = results.length ? Math.min(...results.map(r => distance(r.genome, genome))) : AXIS_ORDER.length;
      if (minD >= minDistance) { best = genome; break; }
      if (minD > bestScore) { bestScore = minD; best = genome; }
    }
    results.push({
      id: String.fromCharCode(65 + d),
      lens,
      genome: best,
      signature: signature(best),
      type: suggestType(rand, best.type_stance.id, needs),
      mustAnswer: [
        best.idea_source.ask,
        best.mark_form.ask,
        `Which fact of the brief makes "${best.colour_logic.label.toLowerCase()}" the right colour logic here?`,
        `What would "${best.composition.label.toLowerCase()}" look like on the single most important touchpoint?`,
        `How does the device ("${best.device.label.toLowerCase()}") come from the idea, not from decoration?`
      ]
    });
  }
  const pairDistances = [];
  for (let i = 0; i < results.length; i++) for (let j = i + 1; j < results.length; j++) pairDistances.push({ pair: results[i].id + results[j].id, distance: distance(results[i].genome, results[j].genome) });
  const cliches = {
    sectors,
    symbols: [...new Set(sectors.flatMap(s => SECTORS[s].symbols))],
    colours: [...new Set(sectors.flatMap(s => SECTORS[s].colours))],
    type: [...new Set([...sectors.flatMap(s => SECTORS[s].type), ...DEFAULT_FACES.slice(0, 6)])],
    phrases: [...new Set(sectors.flatMap(s => SECTORS[s].phrases))],
    global: GLOBAL_CLICHES
  };
  return {
    engine: "creative-studio/diverge", version: 1, seed: String(seed), brief: brief.name || null,
    axes: AXIS_ORDER.length, minDistanceTarget: minDistance, pairDistances,
    rule: "Each genome is a provocation. Tie every axis to a real fact of the brief or reroll that axis with a recorded reason. A veto may not replace an option with a listed cliché.",
    cliches, directions: results
  };
}

export function toMarkdown(out) {
  const lines = [`# Creative genomes for ${out.brief || "the brief"}`, "", `Seed \`${out.seed}\`. Sectors: ${out.cliches.sectors.join(", ") || "none detected"}. Pair distances: ${out.pairDistances.map(p => `${p.pair} ${p.distance}/${out.axes}`).join(", ")}.`, "", out.rule, ""];
  for (const d of out.directions) {
    lines.push(`## Direction ${d.id} (${d.lens} lens)`, "");
    for (const a of AXIS_ORDER) lines.push(`- **${a.replace(/_/g, " ")}:** ${d.genome[a].label}`);
    lines.push(`- **type to try:** ${d.type.display}${d.type.text ? " with " + d.type.text : ""}${d.type.support ? " against " + d.type.support : ""}`, "", "Answer before drawing:", ...d.mustAnswer.map(q => `1. ${q}`), "");
  }
  lines.push("## Do not use unless the brief makes it specific", "", `- Symbols: ${out.cliches.symbols.join(", ") || "none"}`, `- Colours: ${out.cliches.colours.join(", ") || "none"}`, `- Type: ${out.cliches.type.join(", ")}`, `- Phrases: ${out.cliches.phrases.join(", ") || "none"}`, ...out.cliches.global.goldweight_defaults.map(x => `- ${x}`), ...out.cliches.global.place.map(x => `- ${x}`), ...out.cliches.global.ai_tells.map(x => `- ${x}`), "");
  return lines.join("\n");
}

export function stats(brief, runs = 200) {
  const sigs = new Map(); let pass = 0; let distSum = 0; let pairCount = 0; let penalHits = 0; let penalSlots = 0;
  const sectors = detectSectors(brief); const penal = penaltyMap(sectors);
  for (let i = 0; i < runs; i++) {
    const out = deal(brief, { seed: `stats-${i}` });
    if (out.pairDistances.every(p => p.distance >= out.minDistanceTarget)) pass++;
    for (const p of out.pairDistances) { distSum += p.distance; pairCount++; }
    for (const d of out.directions) {
      sigs.set(d.signature, (sigs.get(d.signature) || 0) + 1);
      for (const a of AXIS_ORDER) { penalSlots++; if (penal[`${a}:${d.genome[a].id}`]) penalHits++; }
    }
  }
  const total = runs * 3;
  const penalisedShare = Object.keys(penal).length ? penalHits / penalSlots : 0;
  return { runs, sectors, directionsDealt: total, uniqueGenomes: sigs.size, uniqueShare: +(sigs.size / total).toFixed(4), allPairsMeetDistance: +(pass / runs).toFixed(4), meanPairDistance: +(distSum / pairCount).toFixed(2), axes: AXIS_ORDER.length, penalisedOptionShare: +penalisedShare.toFixed(4), penalisedOptions: Object.keys(penal) };
}

function arg(argv, name, fallback) { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; }

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("diverge.mjs")) {
  const [cmd, briefPath, ...rest] = process.argv.slice(2);
  if (!cmd || !briefPath || !["deal", "stats"].includes(cmd)) {
    console.error("usage: diverge.mjs deal brief.json [--seed S] [--directions 3] [--ledger file.jsonl] [--out f.json] [--md f.md]\n       diverge.mjs stats brief.json [--runs 200]");
    process.exit(2);
  }
  const brief = JSON.parse(readFileSync(briefPath, "utf8"));
  if (cmd === "stats") { console.log(JSON.stringify(stats(brief, Number(arg(rest, "--runs", 200))), null, 2)); process.exit(0); }
  const ledgerPath = arg(rest, "--ledger");
  const out = deal(brief, { seed: arg(rest, "--seed"), directions: Number(arg(rest, "--directions", 3)), ledger: readLedger(ledgerPath) });
  const outPath = arg(rest, "--out"); const mdPath = arg(rest, "--md");
  if (outPath) { mkdirSync(dirname(resolve(outPath)), { recursive: true }); writeFileSync(outPath, JSON.stringify(out, null, 2)); }
  if (mdPath) { mkdirSync(dirname(resolve(mdPath)), { recursive: true }); writeFileSync(mdPath, toMarkdown(out)); }
  if (ledgerPath) {
    mkdirSync(dirname(resolve(ledgerPath)), { recursive: true });
    for (const d of out.directions) appendFileSync(ledgerPath, JSON.stringify({ at: new Date().toISOString(), brief: out.brief, sectors: out.cliches.sectors, seed: out.seed, direction: d.id, signature: d.signature, values: Object.fromEntries(AXIS_ORDER.map(a => [a, d.genome[a].id])) }) + "\n");
  }
  if (!outPath && !mdPath) console.log(toMarkdown(out)); else console.log(JSON.stringify({ seed: out.seed, sectors: out.cliches.sectors, pairDistances: out.pairDistances, directions: out.directions.map(d => ({ id: d.id, lens: d.lens, signature: d.signature })) }, null, 2));
}
