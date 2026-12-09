# Culture and rights

This is not legal advice. It is a working checklist. Where money or reputation is at stake, the client should speak to a lawyer and to the relevant authority.

## Ghana: folklore belongs to the people, held by the state

- Ghana's **Copyright Act, 2005 (Act 690)** protects folklore. Section 4 vests the rights in folklore in the President, on behalf of and in trust for the people of the Republic.
- The Act's definition of folklore names **kente and adinkra designs** where the author is not known.
- Section 64 requires a person who wants to use folklore outside the permitted uses to apply to the **National Folklore Board** and pay a fee the Board decides.
- The National Folklore Board has stated publicly that using folklore, including kente, Adinkra symbols, music and dance, for **corporate branding, promotional and commercial purposes** needs its authorisation.
- Commentators have argued that the law makes it harder for Ghanaian creatives to reuse their own heritage. That debate is real; the law still applies.

Sources and links: [sources.md](sources.md).

### Decision path for a Ghanaian brand

1. Does the design use a kente pattern, an Adinkra symbol, an Asafo design, a goldweight form or another traditional expression?
   - No: record "no traditional motif used" in `cultural.note`. Done.
   - Yes: go on.
2. Is the use commercial or for branding? Almost always yes for a business.
3. Choose one:
   - **Apply for permission** from the National Folklore Board and record the status (`permission-requested`, then `permission-granted`).
   - **Redraw from the meaning**: build an original mark that carries the same idea without copying the design. Record `original-inspired`. Keep the sketches that show it is your own construction.
   - **Drop it.**
4. Record in `brand.json` under `cultural.motifs_used`: name, origin, meaning, status, and `sacred: true` where it applies. `check_brand.py` fails a Ghanaian folklore motif whose status is not one of the accepted ones.

## Other countries

Many countries protect traditional cultural expressions in different ways, and some communities have their own rules. For any traditional design outside Ghana:

- Check the national copyright or traditional knowledge law, or the WIPO Traditional Knowledge Laws database.
- Ask who the custodians are: a community, a guild, a family, a society.
- Ask whether any part is sacred, secret or restricted.

## Sacred and restricted signs

Do not use as decoration:

- Signs tied to religious practice, such as Gye Nyame, unless the client's brand is itself faith-based and the client asks for it.
- Signs restricted to initiates, such as parts of Nsibidi associated with closed societies.
- Funeral cloth patterns and colours for a celebratory product, without asking.
- Royal or chiefly regalia and stool designs.

## Stereotypes to avoid

- Africa as one country. Name the place.
- Safari, savannah sunsets, masks, drums, baobabs and the continent outline as shorthand for "African".
- "Tribal" fonts and fake hand-drawn patterns.
- Treating every client from the continent as wanting kente and Adinkra. Most Ghanaian businesses want to look excellent and specific, not ethnographic.

## Working with makers

When the brand draws on a craft, the best route is often to work with the people who make it: commission a weaver, a sign painter, a stamp carver. Credit them in the brand book. Pay them. Get written permission for the use agreed.

## Photography of people

- Light dark skin properly: expose for the skin, use warm fill, avoid crushing shadows. Never lighten skin.
- Use real customers or licensed images with model releases.
- Never use photos of minors without guardian consent.
- Never use a photo of a public figure in a brand piece without permission.
