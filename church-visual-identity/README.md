# Church Visual Identity 1.0

Use this for a local invitation, ward flyer or stake announcement. The [skill guide](SKILL.md) explains how to work with approved material and when to ask a local leader to review a draft. This is an independent resource. The Church of Jesus Christ of Latter-day Saints has not reviewed or endorsed it.

[The public directory lists this skill as source-only](https://skills.hayalows.com/#/specialist/church-visual-identity). Use this repository folder in an agent that reads `SKILL.md`. If you attach the guide in a chat, include the references your task needs. The [asset registry](references/asset-registry.csv) points to source material; it does not include restricted masters or fonts.

## Try a local invitation

Open the [editable sample](examples/christmas-local-draft.svg) or run this from the skill folder to make your own SVG:

```sh
python scripts/make_poster.py --title "Ward activity" --kicker "An invitation" --message "Join us for an evening together." --footer "Ask your local leader for the details." --out invitation.svg
```

Open the result in a browser to check the wording and line breaks. It is a local typographic draft without an official Church mark. The [review cases](examples/test-cases.md) show when a request needs different handling.

## Source limits

The original research covered 113 pages of extracted text from the Global Visual Style Guide v1.1 and selected pages of the January 2026 local-leader guide. The team could not verify screenshots of the full visual guide, the pass-along downloads, the original announcement letter or exact CMYK and HEX values. No private asset portal was accessed. Check the [authority and rights notes](references/authority-and-rights.md) before using an asset for a new campaign.
