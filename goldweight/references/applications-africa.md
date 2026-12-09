# The brand in use, where it actually lives

Studio mockups show a coffee cup, a tote bag and a billboard. A Ghanaian small business lives on WhatsApp, a painted wall, a kiosk and a printed receipt. Design for those first.

## Touchpoints to show (pick what the business really uses)

| Touchpoint | What to design | Watch for |
| --- | --- | --- |
| WhatsApp Business profile | the circle avatar, the cover line, the catalogue thumbnails | the circle crop, heavy compression on slow networks, reading at about 1 cm |
| WhatsApp status and Instagram story | 9:16 templates for offers, events, new stock | the top and bottom of the frame are covered by interface; keep key text in the middle |
| Flyer and poster | A5, A4 and A3 versions, one template | photocopying, cheap paper, readable from 2 metres |
| Flex banner and wall sign | wide formats, one idea, huge type | sun fade, printing on vinyl, viewing from across a road |
| Hand-painted sign | a simplified version a painter can copy from a phone photo | thin lines vanish, gradients are impossible |
| Mobile money and payment sticker | "Pay with MoMo" style panel with the brand, the merchant name and number placeholder | use the network's own artwork for its logo; never redraw another company's mark |
| Receipt and invoice | thermal-printer friendly black and white version | grey disappears; only solid black survives |
| Uniform, T-shirt, cap | one-colour screen print or embroidery version | fine detail fills in; minimum line weight |
| Vehicle | delivery bike box, car door, trotro back window | reading at speed, one line only |
| Packaging and label | sticker labels, bags, boxes | label printers, local suppliers' colour limits |
| Event pieces | ticket, wristband, name badge, backdrop | GH₵ price in a font that has the sign; placeholders for dates and venues |
| Website and social header | the same system online | the 16 px tab icon |

`render.py` draws posters, badges, stories, tickets, wristbands and a WhatsApp profile from `brand.json`. Add new kinds in `app_html()`.

## Production realities

- **Printers.** Many local printers work from a PDF or a PNG sent on WhatsApp. Supply both, with fonts outlined in the PDF and a 3 mm bleed for trimmed pieces.
- **Colour.** Give each colour as hex, RGB and, once printed proofs are approved, the printer's CMYK values. Do not invent CMYK or Pantone values: get them from a proof.
- **Paper.** Uncoated and recycled papers print darker and duller. Check contrast on the real stock.
- **Power and data.** Keep image files light. A 2 MB poster will not open on a slow connection.

## Reference sizes (common practice, check the platform before printing)

| Item | Size |
| --- | --- |
| Feed post (portrait) | 1080 x 1350 px |
| Story and status | 1080 x 1920 px |
| A5 flyer | 148 x 210 mm |
| A4 | 210 x 297 mm |
| A3 poster | 297 x 420 mm |
| Business card (common) | 85 x 55 mm |

For full platform specs and safe zones, see Proof Studio's [formats-and-platforms.md](../../proof-studio/references/formats-and-platforms.md) if that skill is installed beside this one.
