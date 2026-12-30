# Hayalows Skills: visual system

Scope: the [public directory](https://skills.hayalows.com/) and its skill reading pages. Their source is in [site/](site/). This is an original Hayalows design contract, not an official brand specification or a copy of another product.

## Direction

A quiet technical library. Search and content should be visible early. Preserve Hayalows' blue identity and editorial heading; use sans-serif for the catalogue and generous line spacing for instructions. The library mark, book stack and open book in the footer share blue linework and a pink bookmark. Keep the artwork out of reading and search controls.

## Tokens

| Token | Value |
| --- | --- |
| Page | #ffffff |
| Quiet surface | #f3f7ff |
| Ink | #102044 |
| Secondary text | #4b5b74 |
| Action and focus | #204ac8 |
| Subtle border | #d5ddec |
| Interactive border | #8497bc |
| Selected surface | #e9f0ff |

Use system sans-serif for controls and catalogue, system monospace for version metadata, serif for main page and detail titles. Spacing: 4, 8, 12, 16, 24, 32 px. Control radius: 8 px. Keep controls at least 44 px high and preserve visible keyboard focus. Body and descriptions: 16 px with comfortable line height; technical metadata: 12–13 px.

## Components and behavior

- Search is the dominant control; use a quiet surface and visible border.
- Primary actions use Hayalows blue. Secondary actions use blue text and a border. Never rely on colour alone for state.
- Catalogue entries form a two-column card directory, one column at 760 px and below. Use a light hover state, not movement or shadow. Keep descriptions unclipped. Use an accent-tinted featured entry.
- Reading pages use a maximum 72-character text measure with clearly separated headings and code blocks.
- Highlight the section being read with a blue rule, tinted surface, heavier text and aria-current. Keep it within the sidebar without moving page focus. On small screens use a sticky native section picker with a separate return to top.
- Keep a dark footer with library, installation, source and licence links. The book is decorative. All navigation must work without it.
- Preserve existing URLs, keyboard interactions, search, filters, loading, retry, clipboard and downloads. No new font downloads or runtime dependencies.
- Check 320, 375, 760, 761, 768 and 1280 px layouts for horizontal overflow, search visibility, focus, route and catalogue parity, and readable text.

## Illustration and depth

Keep the grid behind the stack, with a soft pool of light, printed shadows and pink bookmark in front. Let the volumes settle in sequence on entry. Fan them apart on fine-pointer hover. In the footer turn a leaf around the spine when the book enters view. Limit motion to short sequences, with no idle loop. Keep cards stationary, accent the arrow and give search a raised edge. Show all content immediately and keep a static composition for reduced motion.

## References and provenance

General principles informed by the third-party analyses in [VoltAgent awesome-design-md](https://github.com/VoltAgent/awesome-design-md): [Vercel analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/vercel/DESIGN.md) (blob 987140b5394c2a4ada4ef324f2d19ef66caf4338), for restrained technical surfaces and spacing; [GitBook analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/gitbook/DESIGN.md) (blob 280521e54bddf87ab306e9f01b1caefe0bf644d0), for documentation clarity and hierarchy. The latter identifies getdesign.md as its analyst and carries its own [licence](https://getdesign.md/license). No third-party file, logo, proprietary font or branded asset is redistributed.

When editing the site, read this file alongside Product Design OS. Treat reference guidance as input; Hayalows' accessibility, brand and task requirements take priority. Update this document and the implementation together.
