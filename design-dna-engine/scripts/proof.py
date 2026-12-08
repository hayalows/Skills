#!/usr/bin/env python3
"""Make neutral contact sheets and a simplified 390 px-wide feed from exported PNGs."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PAPER = "#EAE7E0"
INK = "#222420"


def read_scaled(file, size):
    with Image.open(file) as image:
        sample = image.convert("RGB")
        sample.thumbnail(size, Image.Resampling.LANCZOS)
    return sample


def contact(files, output, width, max_height, cols):
    tile_width = width + 18
    tile_height = max_height + 26
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols*tile_width, rows*tile_height), PAPER)
    for i, file in enumerate(files):
        sample = read_scaled(file, (width, max_height))
        x = (i % cols)*tile_width + (tile_width-sample.width)//2
        y = (i // cols)*tile_height + 6
        sheet.paste(sample, (x, y))
        ImageDraw.Draw(sheet).text((x, y+sample.height+4), file.stem, fill=INK,
                                   font=ImageFont.load_default())
    sheet.save(output, quality=92)


def feed(files, output):
    phone_width = 390
    preview_width = 364
    previews = [(file, read_scaled(file,(preview_width,850))) for file in files]
    sheet = Image.new("RGB",(phone_width, sum(pic.height+87 for _,pic in previews)+45), "#F6F4EF")
    draw = ImageDraw.Draw(sheet)
    draw.text((14,15),"SIMULATED FEED   /   390 PX",fill=INK)
    offset = 45
    for file, pic in previews:
        draw.rounded_rectangle((8,offset-6,381,offset+pic.height+66),radius=8,fill="#FFFFFF",
                               outline="#DDDDD9",width=1)
        draw.text((17,offset+4),"Independent illustration study",fill=INK)
        sheet.paste(pic,((phone_width-pic.width)//2,offset+26))
        draw.text((17,offset+pic.height+43),file.stem.replace("-"," "),fill=INK)
        offset += pic.height+87
    sheet.save(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("input", type=Path, nargs="+")
    args = parser.parse_args()
    files = list(dict.fromkeys(file for path in args.input
                      for file in (sorted(path.glob("*.png")) if path.is_dir() else [path])))
    if not files:
        parser.error("Provide at least one PNG proof.")
    args.output_dir.mkdir(parents=True, exist_ok=True)
    contact(files,args.output_dir/"phone-contact.jpg",390,495,3)
    contact(files,args.output_dir/"thumbnail-contact.jpg",150,185,5)
    feed(files,args.output_dir/"simulated-feed.png")


if __name__ == "__main__":
    main()
