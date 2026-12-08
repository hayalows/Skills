"""Original illustrations. Each scene is drawn in a local vector coordinate system."""
from random import Random


def rect(x, y, w, h, fill, radius=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}"/>'


def ellipse(x, y, rx, ry, fill):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}"/>'


def path(d, fill="none", stroke="none", width=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'


def group(markup, transform):
    return f'<g transform="{transform}">{markup}</g>'


def grain(w, h, seed, color, count=260, opacity=.22):
    random = Random(seed)
    d = ''.join(
        f'M{random.randrange(w)} {random.randrange(h)}h{random.choice([1, 2, 3])}'
        for _ in range(count)
    )
    return f'<g opacity="{opacity}">{path(d, stroke=color, width=1.6)}</g>'


def stool():
    return (
        ellipse(178, 305, 166, 45, "#827454")
        + path("M43 151 52 279 77 290 93 172M252 170 267 290 297 280 306 149", "#2C4236")
        + path("M77 208 280 205 273 220 81 227Z", "#263C33")
        + path("M26 99 268 78 325 132 67 158Z", "#BDCF9C")
        + path("M67 158 325 132 323 154 66 183 27 127 26 99Z", "#597950")
        + path("M48 119 273 98M63 138 296 114", stroke="#799364", width=3)
        + path("M124 106l32-4m-29 25 19-2m65-20 25-3m-19 26 28-2", stroke="#E2E4BF", width=2)
    )


def seat():
    return (
        rect(0, 0, 930, 680, "#AF9A70")
        + path("M0 523 584 285 930 374V680H0Z", "#BAA57A")
        + path("M0 640 930 241M0 555 930 156M190 680 930 357", stroke="#9C8860", width=2)
        + path("M0 0H241L0 166ZM0 207 297 0H401L0 287Z", "#CFBC8D")
        + path("M662 0H930V448H749Q691 434 675 378L604 140Q585 65 662 0Z", "#5E4837")
        + path("M688 0H930V414H761Q722 411 707 366L637 113Q624 40 688 0Z", "#A7744C")
        + ellipse(829, 212, 76, 68, "#E5D9AE")
        + ellipse(829, 212, 58, 51, "#C9BD93")
        + path("M751 290l96 14 23 77-95-12Z", "#6C8A76")
        + path("M768 310l71 12m-66 11 69 11m-66 11 65 11", stroke="#8FA58B", width=2)
        + grain(930, 680, 5, "#776746", 460, .33)
        + group(stool(), "translate(474 90) rotate(13 175 170) scale(.75)")
        + group(stool(), "translate(172 248) rotate(-11 175 170) scale(1.12)")
        + path("M377 570C429 594 508 590 568 560", stroke="#E7D5A8", width=2)
    )


def phone():
    return (
        path("M369 555Q455 566 505 525L660 267Q691 227 736 247L740 669H425Z", "#1D4160")
        + ellipse(467, 515, 224, 95, "#102D48")
        + group(
            rect(46, 24, 318, 542, "#0C2B4C", 43)
            + rect(62, 43, 287, 499, "#A2C5DE", 30)
            + rect(76, 56, 258, 461, "#E7EEF2", 19)
            + rect(159, 68, 90, 8, "#62859F", 4)
            + path("M94 138Q94 116 118 116H248Q274 116 274 140V176Q274 201 250 201H137L105 225V201Q94 197 94 181Z", "#427CA5")
            + path("M127 151h112M127 172h78", stroke="#E1EAF1", width=5)
            + path("M310 257Q310 233 286 233H149Q125 233 125 257V293Q125 317 149 317H268L299 341V317Q310 314 310 295Z", "#8EB4A6")
            + path("M153 269h125M174 289h104", stroke="#304D46", width=4)
            + rect(92, 422, 221, 61, "#BBD1DB", 17)
            + path("M115 446h110m-110 13h75", stroke="#6B8999", width=3)
            + ellipse(276, 452, 18, 18, "#E0AB56")
            + path("M272 445v14m8-14v14", stroke="#172F4B", width=3),
            "translate(185 65) rotate(-13 205 272)"
        )
        + group(
            path("M740 599 550 589Q510 581 494 542L460 463Q451 436 470 428 489 422 504 452L545 511 621 477 740 494Z", "#99654A")
            + path("M610 582 648 480 740 494V600Z", "#46685D")
            + path("M464 449q6-12 18-6l9 12", stroke="#CF9D73", width=3),
            "translate(150 62)"
        )
    )


def food():
    return (
        rect(0, 0, 840, 720, "#E2B56C")
        + path("M0 38 840 0V111L0 150ZM0 302 840 196V333L0 411ZM0 530 840 401V541L0 653Z", "#EABE78")
        + grain(840, 720, 47, "#855828", 600, .29)
        + ellipse(438, 376, 263, 239, "#573420")
        + ellipse(429, 352, 260, 238, "#AD652F")
        + ellipse(429, 350, 233, 211, "#C38443")
        + ellipse(430, 356, 198, 178, "#D5A669")
        + group(
            ellipse(0, 30, 156, 128, "#526F67")
            + ellipse(0, 7, 155, 111, "#DDE3C2")
            + ellipse(0, 10, 137, 93, "#697B44")
            + path("M-126 14Q-80-63 8-66 87-66 133-18 113 56 59 69-23 91-95 66Z", "#A3613C")
            + path("M-117 4Q-69-42 11-52 50-49 67-24 46 6 64 35 16 70-55 58-100 53-117 4Z", "#D39A5C")
            + path("M38-58C92-67 137-28 131 13 129 46 100 66 65 69L37 39 83 22 66 4Z", "#824537")
            + path("M-112-5Q-69-45 10-48l31 8-2 7-64 16-51 53Z", "#E4B676")
            + group(grain(130, 62, 72, "#F0CC8C", 115, .55), "translate(-91 -28)"),
            "translate(437 352) rotate(10)"
        )
        + path("M0 510 252 444Q297 426 323 442L331 452Q336 463 318 471L285 484 335 488Q357 491 357 509Q359 525 337 529L296 533Q272 582 211 592L0 659Z", "#63402E")
        + path("M0 545 92 519 139 617 0 662Z", "#385955")
        + path("M840 69 637 148Q596 161 575 190L554 222Q545 241 561 249Q576 254 586 238L608 217 588 254Q577 274 594 281Q609 284 622 266L655 229 638 265Q635 280 651 283Q670 284 684 249L708 211 840 167Z", "#8D563A")
        + path("M730 111 840 63V176L777 203Z", "#355E57")
        + path("M302 491 271 498M587 233l18-24M624 247l16-24", stroke="#B57F55", width=3)
    )


def mend():
    return (
        path("M64 15 526 61 494 341 25 291Z", "#A54B35")
        + path("M47 0 511 47 472 320 9 269Z", "#EACF99")
        + path("M47 0 278 181 511 47M9 269 163 148M472 320 351 173", stroke="#956C44", width=3)
        + path("M303 26 284 57 307 97 282 121 302 158 282 190 302 225 283 250 298 300",
               stroke="#65352B", width=4)
        + path("M279 53l25 8m-17 28 21 8m-33 28 16 4m-6 28 25 8m-34 24 19 7m-2 25 15 6m-39 24 25 7",
               stroke="#B85B43", width=6)
        + grain(500, 265, 12, "#B19863", 240, .22)
    )


def court():
    return (
        rect(0, 0, 960, 570, "#D4C6A1")
        + path("M0 448 960 272V570H0Z", "#B19F76")
        + path("M0 509 960 335M129 570 960 413M545 570 960 491", stroke="#E5D1A5", width=3)
        + rect(87, 20, 294, 460, "#3F4E43")
        + rect(114, 45, 242, 421, "#23392E")
        + path("M114 56 220 20V449l-106 17Z", "#60735E")
        + path("M220 461 357 459 551 571 306 570Z", "#DBBE7D")
        + path("M91 467 349 449 403 471 116 497Z", "#9B724D")
        + path("M91 468 116 496 114 528 97 527ZM386 469 403 470 396 512 382 512Z", "#6E583D")
        + path("M418 472q21-14 35 7l-9 30q-11 15-25 4-10-9-1-41zm38 12q22-12 32 9l-8 25q-9 15-24 7-10-8 0-41z", "#628073")
        + path("M433 478v22m39-12v20", stroke="#3E6053", width=3)
        + path("M659 323V160M765 310V127", stroke="#3D584B", width=11)
        + path("M615 169Q572 108 608 55 640 37 665 76 669 15 730 18 768 25 774 58 833 24 862 79 884 121 832 155L704 184Z", "#587660")
        + path("M526 328 911 240V365L526 432Z", "#C6B18A")
        + path("M562 349l25-36 25 24-25 35zm73-17 25-35 25 22-25 37zm73-17 25-34 25 22-25 34zm73-16 25-35 25 23-25 34zm73-17 25-35 25 23-25 36z", "#876F54")
        + path("M527 328 911 240", stroke="#9E8963", width=7)
        + grain(960, 570, 51, "#7F7456", 450, .26)
    )


def star():
    return (
        path("M430 74 442 224 526 243 442 255 430 353 418 255 334 243 418 224Z", "#F4E4B7")
        + path("M389 288l82-90m-4 92-74-84", stroke="#BFA671", width=3)
        + path("M0 488Q186 431 356 490T695 487Q774 462 860 471V568H0Z", "#465650")
        + path("M0 545Q286 496 542 552T860 525V570H0Z", "#344744")
        + path("M316 507l110-48 112 48", stroke="#E1BF8A", width=3)
        + grain(860, 560, 2, "#AB9E7F", 340, .31)
    )


def morning():
    return (
        ellipse(472, 343, 267, 262, "#E8BA87")
        + path("M0 577Q215 426 393 456T850 497V630H0Z", "#826F88")
        + path("M77 628Q267 514 456 550T849 520V630Z", "#534C69")
        + path("M157 629V397C157 304 250 234 333 234S507 303 507 397V629Z", "#D1C2BC")
        + path("M207 629V403C207 332 269 285 327 285S449 331 449 403V629Z", "#494256")
        + path("M258 629H416l32-177-174 79Z", "#EBD6AF")
        + grain(850, 630, 13, "#504759", 380, .25)
    )


def youth():
    tracks = [
        (189, 616, -24), (240, 512, -10), (242, 400, 12), (320, 278, 33), (433, 173, 54),
        (291, 643, -24), (321, 540, -10), (328, 434, 12), (412, 327, 42), (527, 264, 56),
    ]
    sole = path("M-19 37Q-27 4-20-22-17-48 5-48 24-47 24-26L17 29Q13 50-2 52-15 52-19 37Z", "#293D49")
    tread = path("M-12-20h28m-30 16h25m-26 17h23m-23 16h20", stroke="#B6B299", width=3)
    steps = ''.join(group(sole+tread, f"translate({x} {y}) rotate({angle})") for x,y,angle in tracks)
    return (
        rect(0, 0, 760, 760, "#E6B079")
        + path("M0 627Q120 468 134 317T460 0H691Q379 205 361 405T270 760H0Z", "#F0D684")
        + path("M274 760Q345 548 365 460T598 270L760 233V498Q556 433 508 584L461 760Z", "#D7795F")
        + steps + grain(760, 760, 83, "#7B4536", 550, .23)
    )


def passage():
    return (
        path("M0 358Q91 225 185 265T374 161Q446 50 541 80T662 2", stroke="#B39F67", width=8)
        + path("M0 387Q94 303 176 303T365 225Q416 135 518 127T662 39", stroke="#8A8A69", width=3)
        + path("M0 423Q81 352 158 347T316 292Q424 175 503 170T662 102", stroke="#5C6D62", width=3)
        + ellipse(547, 72, 32, 32, "#78877A")
    )


def service():
    return (
        rect(0, 0, 600, 870, "#87A08B")
        + path("M0 361 600 159V870H0Z", "#ABB291")
        + path("M0 590Q260 465 600 396V565Q260 664 0 748Z", "#C8BC95")
        + path("M0 629Q248 515 600 437M0 661Q266 548 600 477M0 695Q281 573 600 512", stroke="#E0CD9D", width=3)
        + group(
            rect(8, 154, 286, 180, "#754D36", 11)
            + path("M0 134H310V185H0Z", "#403D2E")
            + path("M43 134Q43 68 153 62T265 134", stroke="#403D2E", width=12)
            + path("M38 209h228m-226 38h225m-224 39h224", stroke="#A6744D", width=9),
            "translate(254 454) rotate(13 155 167) scale(.86)"
        )
        + group(path("M92 0v388m-84 0h163m-148-3v82m24-82v86m27-86v91m26-91v90m26-90v86m27-86v78",
                     stroke="#334A3F", width=10), "translate(223 113) rotate(25)")
        + grain(600, 870, 1, "#443924", 440, .24)
    )


def conference():
    return (
        rect(0, 0, 650, 700, "#D0C5AA")
        + ellipse(443, 237, 116, 116, "#DFC48C")
        + path("M0 381 183 319 379 406 650 288V700H0Z", "#918F73")
        + path("M0 495 192 362 452 482 650 423V700H0Z", "#6E785C")
        + path("M0 615 196 457 346 522 650 473V700H0Z", "#4C6253")
        + path("M169 700Q221 570 370 558T427 461L462 452Q552 536 479 574Q456 587 437 595Q520 600 650 567V626Q447 646 361 623Q299 615 280 700Z", "#E8D8AD")
        + grain(650, 700, 98, "#514B39", 390, .33)
    )


def worship():
    return (
        rect(0, 0, 580, 670, "#DDAE76")
        + path("M0 496H580V670H0Z", "#BA9066")
        + path("M45 494V95H553V494Z", "#E6C596")
        + path("M61 95H544M45 132H553", stroke="#B98857", width=8)
        + path("M105 183h350v219H105Z", "#765438")
        + path("M122 201h139v181H122ZM280 201h157v181H280Z", "#F1D49C")
        + path("M122 201l86 0-86 140ZM280 201h112L280 365Z", "#F9E8B9")
        + path("M105 276H453M179 184v219m160-214v211", stroke="#8A653F", width=8)
        + path("M173 498 397 498 456 670 94 670Z", "#EACA8F")
        + path("M0 498H169m230 0h181M0 555H138m283 0h159M0 616H113m324 0h143", stroke="#886C53", width=3)
        + path("M31 479Q74 350 107 459M463 471q55-67 82-19", stroke="#6A795B", width=8)
        + grain(580, 670, 67, "#664C3A", 400, .30)
    )


SCENES = {
    "save-a-seat": (930, 680, seat), "give-it-a-minute": (740, 670, phone),
    "take-some-over": (840, 720, food), "write-first": (530, 345, mend),
    "stop-by": (960, 570, court), "christmas": (860, 570, star),
    "easter": (850, 630, morning), "youth": (760, 760, youth),
    "scripture": (662, 430, passage), "service": (600, 870, service),
    "stake": (650, 700, conference), "worship": (580, 670, worship),
}
