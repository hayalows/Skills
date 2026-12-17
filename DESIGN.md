# Hayalows Skills: visual system

Scope: the public directory and skill reading pages in site/. This is an original Hayalows design contract, not an official brand specification or a copy of another product.

## Direction

A quiet technical library. Search and content should be visible early. Preserve Hayalows' blue identity and editorial heading; use sans-serif for the catalogue and generous line spacing for instructions. No decorative gradients or marketing illustrations.

## Tokens

| Token | Value |
| --- | --- |
| Page | #ffffff |
| Quiet surface | #f7f8fa |
| Ink | #172338 |
| Secondary text | #506074 |
| Action and focus | #254fb7 |
| Subtle border | #dbe0e8 |
| Interactive border | #8996a9 |
| Selected surface | #eaf0ff |

Use system sans-serif for controls and catalogue, system monospace for version metadata, serif for main page and detail titles. Spacing: 4, 8, 12, 16, 24, 32 px. Control radius: 8 px. Keep controls at least 44 px high and preserve visible keyboard focus. Body and descriptions: 16 px with comfortable line height; technical metadata: 12–13 px.

## Components and behavior

- Search is the dominant control; use a quiet surface and visible border.
- Primary actions use Hayalows ink. Secondary actions use blue text and a border. Never rely on colour alone for state.
- Catalogue entries form a two-column ruled directory, one column at 760 px and below. Use a light hover state, not movement or shadow. Keep descriptions unclipped. Use an accent-tinted featured entry.
- Reading pages use a maximum 72-character text measure with clearly separated headings and code blocks.
- Preserve existing URLs, keyboard interactions, search, filters, loading, retry, clipboard and downloads. No new font downloads or runtime dependencies.
- Check 320, 375, 760, 761, 768 and 1280 px layouts for horizontal overflow, search visibility, focus, route and catalogue parity, and readable text.

## References and provenance

General principles informed by the third-party analyses in [VoltAgent awesome-design-md](https://github.com/VoltAgent/awesome-design-md): [Vercel analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/vercel/DESIGN.md) (blob 987140b5394c2a4ada4ef324f2d19ef66caf4338), for restrained technical surfaces and spacing; [GitBook analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/gitbook/DESIGN.md) (blob 280521e54bddf87ab306e9f01b1caefe0bf644d0), for documentation clarity and hierarchy. The latter identifies getdesign.md as its analyst and carries its own [licence](https://getdesign.md/license). No third-party file, logo, proprietary font or branded asset is redistributed.

When editing the site, read this file alongside Product Design OS. Treat reference guidance as input; Hayalows' accessibility, brand and task requirements take priority. Update this document and the implementation together.
