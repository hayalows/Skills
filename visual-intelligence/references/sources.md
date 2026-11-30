# Research sources and access

## Choose the source for the question

| Source | Best use | Limits |
| --- | --- | --- |
| [Inspora](https://www.inspora.design/) | Contemporary web, brand, product, motion, illustration, 3D and print references | Curated work, not usability evidence; some direct retrieval may fail |
| [Inspora websites](https://www.inspora.design/websites) | Filter by industry, visual theme and colour | Catalogue text alone does not establish appearance |
| [Inspora logos](https://www.inspora.design/logos) | Identity and typography exploration | Logos remain the creators' property |
| [Mobbin](https://mobbin.com/) | Real app screens and task flows where authorized access exists | Screens may be incomplete, outdated or plan-limited |
| Original creator sites and live products | Primary visual and interaction evidence | Observe within normal access; do not assume a feature works without operating it |
| MiroMiro or browser inspection | Extract available design properties and component structure | Use only supported, authorized access; extracted code and assets are not permission to reuse |
| Firecrawl or ordinary web search | Find candidate pages and read public descriptions | Text retrieval is discovery, not visual inspection |
| Figma or an available prototype tool | Explore and compare original directions | A mockup is not proof of a working flow |

Inspora's [information page](https://www.inspora.design/info) describes its coverage, attribution and paid placements. Its [terms](https://www.inspora.design/terms) describe its archive and ownership. Ordinary web retrieval was inconsistent on 30 November 2026, but the visual access route below was tested successfully on the same date. No public API was established.

## Inspora visual access: tested route

1. Open the public website catalogue with Firecrawl using normal access (rendered HTML, optionally markdown). A fresh fetch returned HTTP 200 and 55 titled reference cards. Use only a small relevant sample. The catalogue markdown may show the small project icon rather than the actual website preview; do not treat its image list as design screenshots.
2. Match project title, creator and public detail path in the rendered card. At the time of testing these appeared as data-feed-post-title, data-feed-creator-name and data-feed-post-pathname. Use the discovered path, not a guessed slug. A normal browser can also open the card.
3. Open the selected public detail page. Find its own displayed video poster or reference image, not an unrelated thumbnail elsewhere in the feed. Check that the title and media label match the requested work. If the poster is absent, capture the rendered public page instead.
4. Use a permitted image-capable browser or image-reading tool to inspect the actual public poster pixels. Desktop Commander's read_file with isUrl=true successfully returned a viewable WebP image from a published poster URL. Read only selected public references. Do not download recordings marked nodownload, enumerate storage, bypass access restrictions, or retain media in the project repository.
5. Record the archive detail URL and creator, what is visible, which part is a hypothesis, and a transferable principle. A poster is one static frame, not proof of animation, responsiveness, accessibility or usability. Follow the original creator link for deeper inspection where available. Recheck this procedure when the site's markup changes.

### Verified static reference smoke test (30 November 2026)

- [Cassette](https://www.inspora.design/websites?website=cassette), Highly Necessary: inspected the actual poster showing enormous yellow lettering on a nearly black canvas and small city labels along the top. Principle: a strong typographic signature with restrained supporting information. Do not copy its wordmark or palette.
- [Superlist](https://www.inspora.design/websites?website=superlist), Unseen Studio: inspected the poster showing white centered headline text, a vivid red field, dark physical office objects and a compact top navigation. Principle: subject-specific objects can express identity; do not import a marketing hero into an everyday task screen.
- [Grids](https://www.inspora.design/websites?website=frids), obys: inspected the poster showing a monochrome composition, visible grid rules, small navigation and controls, large cropped typography and a tilted square. Principle: visible alignment and a clear structural system can carry visual identity. Avoid cropped text where information must be readable.

All three were actual visually inspected static poster frames, not operated original sites or watched motion recordings. The route used normal public access; Firecrawl returned a screenshot link but screenshot pixels could not be inspected through the ordinary web tool. Do not store connector account IDs, signed screenshot URLs or copyrighted media. If tools are unavailable, fall back to normal browser or supplied images, then explicitly report any remaining visual gap. Recheck actual access per task. Distinguish sponsored entries from editorial selections. Follow the original-source link when available.

## Access ladder

1. Use the relevant public catalogue or permitted connector to identify candidate references.
2. Follow a permitted original link. Use a browser or user-provided screenshots to inspect the relevant view.
3. Record which of these were available: indexed description, rendered screenshot, live operated behavior, extracted properties.
4. If a site blocks access, stop that route. Use other public sources, an authorized connector or ask for supplied references only if necessary.
5. If no visual inspection is possible, label the direction **NOT VISUALLY VERIFIED** and avoid attributing visual features to the references. Do not infer appearance from project names or metadata.

Use a small, diverse sample: direct comparables, adjacent domains and distant analogues. Search for the problem (e.g. comparing time-series uncertainty on a small screen), not just an aesthetic word (e.g. premium). Inspect failed examples where possible. Keep the user task, real content and constraints in view.

## Reference record

- ID, creator/project, archive URL if used, original URL, date, source type, sponsorship status if known.
- Inspection status: lead only / seen / operated / properties inspected. Include viewport or device and evidence pointer where permitted.
- Observation: what is visible or what actually happened.
- Interpretation: why it may work; distinguish hypothesis from fact.
- Transfer: principle to apply, target surface, test.
- Exclusion: what not to copy or use; ownership, context and accessibility risks.

Keep only necessary links and original analytical notes. Do not bulk download or redistribute gallery images, use proprietary assets without rights, or transmit private project details to outside research services without authorization.
