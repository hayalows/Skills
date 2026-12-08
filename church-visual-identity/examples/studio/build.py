#!/usr/bin/env python3
"""Build twelve independent Church-inspired studies and optional rendered previews."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "design-dna-engine/scripts"))
from compose import export_png, render  # noqa: E402
from art import SCENES  # noqa: E402

SERIF = "Nimbus Roman, Liberation Serif, serif"
SANS = "Nimbus Sans, Liberation Sans, sans-serif"
LABEL = "Independent design study"
CAMPAIGN = "Share Christ’s peace this Christmas"


def text(identifier, lines, x, y, size, color, *, leading=None, family=SANS,
         anchor="start", weight=400, backing=None, style="normal", tracking=0):
    return dict(
        kind="text", id=identifier, lines=lines if isinstance(lines, list) else [lines],
        x=x, y=y, size=size, leading=leading or round(size*1.16), family=family,
        anchor=anchor, weight=weight, fill=color, style=style, tracking=tracking,
        target_ratio=4.5, min_margin=25, **({"backing": backing} if backing else {})
    )


def artwork(x, y, w, h):
    return dict(kind="asset", id="illustration", asset="scene", x=x, y=y,
                width=w, height=h, fit="xMidYMid meet")


def box(identifier, x, y, w, h, color):
    return dict(kind="rect", id=identifier,
                attrs={"x": x, "y": y, "width": w, "height": h, "fill": color})


def case(key, title, size, background, alt, layers):
    return dict(
        key=key, title=title, size=size, background=background,
        alt=alt + " Independent design study.",
        assets={
            "scene": {
                "file": f"art/{key}.svg", "rights": "original",
                "source": "Original illustrative artwork made for this study. See art.py.",
                "restriction": "Fictional concept artwork. No depicted real person or recorded event.",
            }
        },
        layers=layers,
    )


def layouts():
    return [
        case("save-a-seat", "Save a seat.", (1080, 1350), "#EBDFC1",
             "Two painted wooden stools sit on a courtyard floor. Save a seat for someone at Christmas lunch.", [
                 text("headline", "Save a seat.", 82, 217, 151, "#233C30", family=SERIF),
                 text("prompt", "Invite someone to your Christmas lunch.", 86, 287, 41, "#304A3E"),
                 artwork(76, 373, 928, 679),
                 text("campaign", CAMPAIGN, 81, 1161, 41, "#233C30", family=SERIF, style="italic"),
                 text("status", LABEL, 82, 1264, 31, "#4A5847"),
             ]),
        case("give-it-a-minute", "Give it a minute.", (1080, 1350), "#143654",
             "An illustrated phone shows an exchange. Pause before replying to a difficult group chat message.", [
                 text("headline-one", "Give it a", 78, 168, 119, "#F0F0DE", family=SERIF),
                 text("headline-two", "minute.", 79, 272, 137, "#F0F0DE", family=SERIF, style="italic"),
                 artwork(253, 306, 734, 665),
                 text("prompt", ["Pause before you reply", "in a tense family group chat."], 78, 1066, 40, "#EFF3EA", leading=48),
                 text("campaign", CAMPAIGN, 79, 1203, 41, "#E5CB8F"),
                 text("status", LABEL, 79, 1271, 31, "#D0DADE"),
             ]),
        case("take-some-over", "Take some over.", (1080, 1350), "#E8BB72",
             "Two hands reach across a tray with a bowl of food. Set a plate aside for a neighbour.", [
                 artwork(0, 0, 1080, 926),
                 box("copy-field", 0, 876, 1080, 474, "#593822"),
                 text("headline", "Take some over.", 75, 1012, 110, "#F5E9CA", family=SERIF, backing="#593822"),
                 text("prompt", "Set aside a plate for a neighbour.", 79, 1089, 42, "#F5E9CA", backing="#593822"),
                 text("campaign", CAMPAIGN, 79, 1204, 41, "#F2C785", family=SERIF, backing="#593822"),
                 text("status", LABEL, 80, 1268, 31, "#F1DBB7", backing="#593822"),
             ]),
        case("write-first", "Write first.", (1080, 1350), "#763B35",
             "A paper envelope has a stitched seam. Send a short kind note when you are ready to reconnect.", [
                 box("paper-field", 0, 0, 1080, 720, "#E8DDC9"),
                 artwork(193, 118, 694, 451),
                 text("headline", "Write first.", 540, 929, 139, "#FFF0D2", family=SERIF, anchor="middle"),
                 text("prompt", ["Ready to reconnect?", "Start with a kind note."], 540, 1032, 43, "#FFF0D2", anchor="middle"),
                 text("campaign", CAMPAIGN, 540, 1196, 41, "#F3D9C1", family=SERIF, anchor="middle"),
                 text("status", LABEL, 540, 1264, 31, "#F3D9C1", anchor="middle"),
             ]),
        case("stop-by", "Stop by.", (1080, 1350), "#E5E4CA",
             "An empty courtyard bench sits near an open door. Visit someone who would welcome your company.", [
                 text("headline", "Stop by.", 997, 229, 158, "#233B31", family=SERIF, anchor="end"),
                 text("prompt", ["Make time for someone", "who’d welcome a visit."], 998, 312, 42, "#233B31", anchor="end"),
                 artwork(0, 470, 1080, 641),
                 text("campaign", CAMPAIGN, 74, 1198, 41, "#233B31", family=SERIF),
                 text("status", LABEL, 75, 1270, 31, "#354A40"),
             ]),
        case("christmas", "A child is born.", (1080, 1080), "#263A3B",
             "A star hangs over a simple roofline. A Christmas reflection on the Savior’s birth.", [
                 artwork(109, 82, 862, 571),
                 text("headline", "A child is born.", 540, 794, 110, "#F6EACC", family=SERIF, anchor="middle"),
                 text("prompt", "Christmas reflection · Isaiah 9:6", 540, 878, 34, "#F1D59E", anchor="middle"),
                 text("status", LABEL, 540, 1002, 25, "#E9DEBF", anchor="middle"),
             ]),
        case("easter", "Hope at first light.", (1080, 1350), "#EEE1D6",
             "A pale sun rises over an illustrated open tomb. The Easter reflection cites Luke 24.", [
                 text("prompt", "Easter reflection · Luke 24:1–8", 84, 122, 35, "#4B4254"),
                 text("headline", ["Hope at", "first light."], 78, 261, 133, "#3E3748", family=SERIF, leading=109),
                 artwork(0, 511, 1080, 801),
                 text("status", LABEL, 83, 491, 29, "#4B4254"),
             ]),
        case("youth", "Bring someone with you.", (1080, 1350), "#F2DBA2",
             "Two sets of shoe prints follow a curving path. A fictional youth activity invitation.", [
                 artwork(281, 0, 799, 799),
                 box("copy-field", 0, 735, 1080, 615, "#263948"),
                 text("headline", ["Bring someone", "with you."], 74, 868, 102, "#FFF0CF",
                      leading=97, weight=700, backing="#263948"),
                 text("prompt", "Youth activity · Details to be confirmed", 76, 1090, 38, "#FFF0CF", backing="#263948"),
                 text("status", LABEL, 76, 1275, 27, "#F2DBA2", backing="#263948"),
             ]),
        case("scripture", "Blessed are the peacemakers", (1080, 1080), "#E9E2CB",
             "Matthew 5:9 appears alongside an illustration of paths curving through a field.", [
                 artwork(417, 500, 663, 431),
                 text("headline", ["Blessed are", "the peacemakers:"], 82, 263, 104, "#283F38",
                      family=SERIF, leading=100),
                 text("quotation-ending", ["for they shall be called", "the children of God."], 87, 475, 56, "#283F38", family=SERIF),
                 text("prompt", "Matthew 5:9 · King James Version", 88, 696, 33, "#384E43"),
                 text("status", LABEL, 89, 1018, 27, "#384E43"),
             ]),
        case("service", "Leave it better.", (1200, 900), "#DDE4D2",
             "A rake and basket suggest a community cleanup. A fictional event with details to be confirmed.", [
                 artwork(606, 0, 594, 900) | {"fit": "xMidYMid slice"},
                 box("copy-field", 0, 0, 617, 900, "#DDE4D2"),
                 text("headline", ["Leave it", "better."], 70, 278, 115, "#27392F", family=SERIF, leading=104),
                 text("prompt", ["Community clean-up", "Details to be confirmed"], 74, 559, 42, "#283C32", leading=57),
                 text("status", LABEL, 74, 814, 27, "#3C5044"),
             ]),
        case("stake", "Stake conference", (1080, 1350), "#E6DCC3",
             "Two illustrated roads join on their way into the hills. A sample stake conference poster with logistics to be confirmed.", [
                 artwork(524, 0, 556, 599),
                 text("headline", ["Stake", "conference"], 83, 743, 136, "#2A4334", family=SERIF, leading=116),
                 text("prompt", "Date, time and venue to be confirmed", 87, 1029, 38, "#33483A"),
                 text("status", LABEL, 87, 1264, 27, "#435343"),
             ]),
        case("worship", "You’re welcome here.", (1350, 1080), "#EBE2CB",
             "Sunlight falls through a set of meeting-room windows. Sample Sunday worship invitation with details to be confirmed.", [
                 artwork(790, 138, 560, 805) | {"fit": "xMidYMid slice"},
                 text("headline", ["You’re", "welcome here."], 77, 341, 112, "#273C34", family=SERIF, leading=104),
                 text("prompt", ["Come worship with us on Sunday.", "Time and address to be confirmed."], 83, 648, 40, "#30463C", leading=55),
                 text("status", LABEL, 84, 987, 27, "#3F4C3F"),
             ]),
    ]


def build(output, png=False):
    for spec in layouts():
        key = spec["key"]
        art_dir = output / "art"
        art_dir.mkdir(parents=True, exist_ok=True)
        width, height, picture = SCENES[key]
        (art_dir / f"{key}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">{picture()}</svg>\n',
            encoding="utf-8",
        )
        (output / f"{key}.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        svg = output / f"{key}.svg"
        svg.write_text(render(spec, output), encoding="utf-8")
        if png:
            export_png(svg, svg.with_suffix(".png"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--png", action="store_true")
    args = parser.parse_args()
    build(args.output, args.png)
