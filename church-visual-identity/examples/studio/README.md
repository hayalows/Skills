# Twelve independent studies

[View the complete proof sheet](visual-study-proof.jpg). All twelve SVGs have editable typography and original vectors. These are independent design studies. Youth, service, conference and worship timings are intentionally provisional. There is no claim of an actual event or institutional approval.

## Ghana Light the World

The official 2026 campaign invites people to share Christ's peace through everyday actions. The original concepts below show different actions and are designed for a portrait phone feed. [Public campaign guidance](https://www.churchofjesuschrist.org/welcome/christmas/light-the-world?lang=eng)

| Editable study | Intended reading | Art direction |
| --- | --- | --- |
| [Save a seat](renders/save-a-seat.svg) | Invite someone to the Christmas meal | An empty stool placed toward an already-set table. The near seat is a visible opening. |
| [Give it a minute](renders/give-it-a-minute.svg) | Pause before replying in a tense family group chat | One phone, an unsent draft, a pause symbol and a hovering hand. The time between action and response becomes the composition. |
| [Take some over](renders/take-some-over.svg) | Set a plate aside for a neighbour | Two hands entering from opposite sides share a simple meal in an everyday bowl. The handoff reads before the headline. |
| [Write first](renders/write-first.svg) | Start reconnecting with a kind note | Two edges of an envelope are stitched together. A compact split gives the image room to register. |
| [Stop by](renders/stop-by.svg) | Visit someone who would welcome company | A doorway, low wall and slippers at a courtyard edge. The type and door keep opposing sides open. |

The working set uses English and neutral everyday situations. Captions should repeat the main invitation and identify the series as an independent local concept when shared for review. The program purpose and voluntary act are more important than the hashtag. At 150 px, the headline and dominant image survive where supporting text is small. Use a caption for that detail. Inkscape text-box checks found no text collisions. Minimum contrast against declared flat backings was 5.71:1 for the Church study set. Rights and authenticity for official publication must be confirmed separately.

## Other formats

| Editable study | Format |
| --- | --- |
| [A child is born](renders/christmas.svg) | Square Christmas reflection |
| [Hope at first light](renders/easter.svg) | Portrait Easter reflection |
| [Bring someone with you](renders/youth.svg) | Youth activity study with provisional details |
| [Blessed are the peacemakers](renders/scripture.svg) | Square scripture card, [Matthew 5:9](https://www.churchofjesuschrist.org/study/scriptures/nt/matt/5?lang=eng&id=p9#p9) |
| [Leave it better](renders/service.svg) | Landscape cleanup invitation with provisional details |
| [Stake conference](renders/stake.svg) | Conference study with provisional details |
| [You're welcome here](renders/worship.svg) | Landscape public worship invitation with provisional details |

## Rebuild and proof

```sh
python3 church-visual-identity/examples/studio/build.py ./out/study --png
python3 design-dna-engine/scripts/proof.py ./out/proofs ./out/study
python3 design-dna-engine/scripts/measure.py audit ./out/study/save-a-seat.svg ./out/study/save-a-seat.json
```

The studio builder emits editable SVG, JSON, separate vector artwork and optional PNG. [Artist and rights records](asset-manifest.csv) give the status of all art. [Source comparison](../../research/failure-analysis.md) records critique and revision.
