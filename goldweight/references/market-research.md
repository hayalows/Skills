# Market research: measure, do not remember

A colour or style you remember from a competitor is a guess. A colour you measured this week is evidence. Brands change: Vodafone Ghana became Telecel and AirtelTigo became AT, and both carry new identities.

## 1. Build the competitor set

Three rings:

1. **Direct.** Businesses a customer would choose instead.
2. **Visual neighbours.** The big brands people see every day in the same market, whatever they sell. In Ghana that means the telcos, the banks, the mobile-money and payment brands, and the big retailers. A small brand in their colour reads as their sub-brand.
3. **Doing nothing.** What people do now without any brand (a WhatsApp group, the market, a cousin).

## 2. Pull the brand data

With Firecrawl (preferred, because it returns structured colours, fonts and logos):

```text
firecrawl_scrape  url=<competitor home page>  formats=["branding"]
```

It returns `colors.primary`, `secondary`, `accent`, `background`, `fonts`, `typography`, button styles and the logo. Record the URL and the date.

For a full page read, use `formats=["markdown"]`. For a whole design system, the Firecrawl `design` skill writes a DESIGN.md from a site.

Without Firecrawl: open the site, use the browser's colour picker on the logo and main buttons, and note fonts from the page source. Record the method.

Caution: extraction reads the live website. A site's button colour is not always the official brand colour, and promotional pages can mislead. Use home pages, check against the logo, and re-measure before a final decision.

## 3. Write the map

Use the shape of [`assets/data/ghana-colour-map.json`](../assets/data/ghana-colour-map.json):

```json
{"measured": "2026-12-09", "method": "...",
 "brands": [{"name": "MTN Ghana", "sector": "telecom", "url": "...",
             "colours": {"primary": "#FFCB05", "accent": "#1863DC"}}]}
```

The bundled Ghana map holds 17 brands measured on 9 December 2026: MTN, Telecel, AT, Absa, GCB, Ecobank, Stanbic, Fidelity, CalBank, Hubtel, Paystack, Jumia, Melcom, and four Accra event and community brands. Add the client's own competitors to a copy. Do not edit the bundled values without re-measuring.

## 4. Run the engine

```bash
python3 scripts/colour_engine.py --map assets/data/ghana-colour-map.json \
  --hex "Rival A=#123456,Rival B=#ABCDEF" --candidate "#FF1A9D" \
  --ink "#141414" --paper "#FAF4E7" --svg out/colour-wheel.svg --json out/colour.json
```

Read the output in this order: the hue map (who owns which colour), the widest empty arcs, then the verdict on each candidate.

## What the Ghana map showed (9 December 2026)

Facts from the measurement, not opinions:

- **Yellow and amber are crowded**: MTN #FFCB05, CalBank #FCD200, GCB #FFC52A and Hubtel's accent all sit between hue 85 and 95 in OKLCh. A yellow brand in Ghana starts next to a telco and two banks.
- **Red is the most crowded hue**: Telecel, AT, Absa and Impact Hub all sit between hue 15 and 27.
- **Blue is shared by banks and payments**: Stanbic, Ecobank, Paystack's accent and MTN's accent.
- **The widest empty arc was pink to magenta** (hue 299 to 15, centred near 337), followed by narrow gaps in cyan, lime and teal.
- OffScript's old yellow #FFD63B measured 0.019 deltaE_OK from CalBank, under one just-noticeable difference.

These describe 17 brands. A client in fashion, food or church media has a different set: measure theirs.

## Fonts and styles

Record competitor fonts too. In the same scan, Poppins, Inter, Montserrat, Open Sans and Roboto were common. If every competitor sets rounded geometric sans, a sharp condensed face or a serif is open territory. Check any font you choose with `scripts/glyph_check.py` (see [type.md](type.md)).
