import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deal, stats, detectSectors, distance } from "../scripts/diverge.mjs";
import { lint } from "../scripts/taste-lint.mjs";
import { AXIS_ORDER, SECTORS } from "../scripts/genome-data.mjs";

const brief = JSON.parse(readFileSync(new URL("../examples/brief-food-hotel.json", import.meta.url)));

test("detects hotel and food sectors from name, sector and description only", () => {
  assert.deepEqual(detectSectors(brief).sort(), ["food", "hospitality"]);
  assert.deepEqual(detectSectors({ name: "Relay", description: "Mobile bicycle repair in Kumasi" }), []);
});

test("same seed gives the same genomes; different seeds differ", () => {
  const a = deal(brief, { seed: "s1" }), b = deal(brief, { seed: "s1" }), c = deal(brief, { seed: "s2" });
  assert.deepEqual(a.directions.map(d => d.signature), b.directions.map(d => d.signature));
  assert.notDeepEqual(a.directions.map(d => d.signature), c.directions.map(d => d.signature));
});

test("directions in one run are far apart and use different lenses and idea sources", () => {
  for (const seed of ["a", "b", "c", "d", "e"]) {
    const out = deal(brief, { seed });
    assert.equal(new Set(out.directions.map(d => d.lens)).size, 3);
    assert.equal(new Set(out.directions.map(d => d.genome.idea_source.id)).size, 3);
    for (const p of out.pairDistances) assert.ok(p.distance >= out.minDistanceTarget, `${seed} ${p.pair} ${p.distance}`);
  }
});

test("over many runs genomes do not repeat and category-penalised options are rare", () => {
  const s = stats(brief, 120);
  assert.equal(s.uniqueShare, 1);
  assert.equal(s.allPairsMeetDistance, 1);
  assert.ok(s.penalisedOptionShare < 0.05, String(s.penalisedOptionShare));
});

test("the ledger pushes a later run away from options already used in the sector", () => {
  const first = deal(brief, { seed: "ledger-1" });
  const ledger = first.directions.map(d => ({ sectors: first.cliches.sectors, values: Object.fromEntries(AXIS_ORDER.map(a => [a, d.genome[a].id])) }));
  let reused = 0, total = 0;
  for (let i = 0; i < 40; i++) {
    const next = deal(brief, { seed: `ledger-next-${i}`, ledger });
    for (const d of next.directions) for (const a of AXIS_ORDER) { total++; if (ledger.some(l => l.values[a] === d.genome[a].id)) reused++; }
  }
  const baseline = 40 * 3 * AXIS_ORDER.length;
  assert.ok(reused / total < 0.25, `reuse share ${reused / total}`);
  assert.equal(total, baseline);
});

test("locked axes and avoid lists are respected", () => {
  const out = deal({ ...brief, lockedAxes: { mark_form: "custom-wordmark" }, avoid: ["type_stance:mono-utility"] }, { seed: "lock" });
  for (const d of out.directions) {
    assert.equal(d.genome.mark_form.id, "custom-wordmark");
    assert.notEqual(d.genome.type_stance.id, "mono-utility");
  }
});

test("every sector lists clichés to avoid and penalises at least one option", () => {
  for (const [k, s] of Object.entries(SECTORS)) {
    assert.ok(s.symbols.length && s.colours.length && s.phrases.length, k);
    assert.ok(Object.values(s.penalise).flat().length >= 1, k);
  }
});

test("taste lint flags the generic AI look and passes considered work", () => {
  const generic = `<html><style>h1{font-family:Inter;font-size:32px;text-align:center}p{font-family:Inter;font-size:16px;text-align:center}h2{font-size:20px}
  .c{border-radius:16px;box-shadow:0 2px 8px #0002}.d{border-radius:16px;box-shadow:0 2px 8px #0002}.e{border-radius:16px;box-shadow:0 2px 8px #0002}
  .x{text-align:center}.y{text-align:center} body{background:linear-gradient(90deg,#6366f1,#8b5cf6)}</style>
  <h1>Elevate your journey ✨</h1><p>Seamless and world-class. Call [CONTACT]</p><p>Lorem ipsum</p></html>`;
  const r = lint(generic);
  const codes = r.findings.map(f => f.code);
  for (const c of ["placeholder", "emoji", "default-face", "ai-gradient", "framework-palette", "card-soup", "centred-everything", "slop-words", "flat-scale"]) assert.ok(codes.includes(c), c);
  const good = `<html><style>@font-face{font-family:"Brygada 1918";src:url(x.ttf)}h1{font-family:"Brygada 1918";font-size:120pt;text-align:left}p{font-family:"Brygada 1918";font-size:9.5pt}small{font-size:7.5pt}</style><h1>Dinner was decided at six.</h1><p>The chef walks to Kejetia at 6:00.</p></html>`;
  assert.equal(lint(good).counts.block + lint(good).counts.ask, 0);
});

test("taste lint skips marked counter-examples and flags flag palettes", () => {
  const src = `<div data-lint="ignore"><p>Luxury redefined, your home away from home.</p></div><p>Six o'clock people.</p>`;
  assert.equal(lint(src).findings.filter(f => f.code === "slop-words").length, 0);
  const flag = `<div style="color:#E5402A"></div><div style="color:#F2A71B"></div><div style="color:#1E7F5C"></div>`;
  assert.ok(lint(flag).findings.some(f => f.code === "flag-palette"));
});

test("distance counts differing axes", () => {
  const out = deal(brief, { seed: "dist" });
  assert.equal(distance(out.directions[0].genome, out.directions[0].genome), 0);
});

test("type suggestions respect the brief's languages and currency", async () => {
  const { supports } = await import("../scripts/diverge.mjs");
  for (const seed of ["t1", "t2", "t3", "t4", "t5", "t6"]) {
    const out = deal({ ...brief, languages: ["twi"], currency: "cedi" }, { seed });
    for (const d of out.directions) {
      for (const f of [d.type.display, d.type.text, d.type.support].filter(Boolean)) {
        if (!f.startsWith("Draw")) assert.ok(supports(f, ["twi", "cedi"]), `${seed}: ${f}`);
      }
    }
  }
  assert.equal(supports("Fraunces", ["twi"]), false);
  assert.equal(supports("Gentium Book Plus", ["twi", "cedi"]), true);
});

test("taste lint traces times to the brief, flags studio jargon and unquoted font names", () => {
  const html = `<style>p{font-family: Source Sans 3}</style><p>Menu written at 07:40. Dinner at 19:30.</p><p>Divergence Engine seed 59b8.</p><div data-lint="sample"><p>Bought 6:12</p></div>`;
  const r = lint(html, "x", "", { brief: { facts: [{ text: "Dinner is at 19:30." }] } });
  const by = c => r.findings.find(f => f.code === c);
  assert.deepEqual(by("untraced-figure").evidence, ["07:40"]);
  assert.ok(by("process-jargon").evidence.includes("divergence engine"));
  assert.ok(by("unquoted-font-name"));
  assert.equal(lint(html, "x", "", { client: false }).findings.some(f => f.code === "process-jargon"), false);
});
