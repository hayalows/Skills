# Perception and attention

How a viewer's eye and brain meet a poster or a post, and what that means for layout. Codes in brackets point to [evidence-ledger.md](evidence-ledger.md).

## The three moments

A design gets judged three times, fast.

1. **The glance (under a quarter of a second).** The viewer forms a gut feeling about quality and decides whether to stay. Appeal is judged in about 50 ms and that first verdict sticks [P1]. Simple, typical-looking designs win this moment [P2]. In a feed the whole decision takes under two seconds [P11].
2. **The gist (about a tenth of a second to one second).** The viewer works out what kind of thing this is: an event, an offer, a quote, a product [P3]. One big, clear idea survives this moment. Three competing ideas do not.
3. **The read (one to ten seconds, only if earned).** The viewer reads the headline, then perhaps a line or two. Only a fraction ever reach the body [O1].

**Design implication.** Build the piece so each moment pays off on its own. The glance needs a strong, simple shape. The gist needs one dominant element that says what this is. The read needs a short, specific headline and one clear action.

## What pulls the eye first

Bottom-up attention goes to whatever differs most from its surroundings: size, colour contrast, brightness contrast, and edges [P4, P9]. The centre also gets early looks, whatever is there [P8]. Faces are strong attractors in photographs, but a static face alone does not guarantee a look at an ad [F4].

Use this on purpose:

- **Make the most important thing the most different thing.** Biggest, highest contrast, or the only thing in colour.
- **Give it room.** Contrast is relative. A headline surrounded by space beats a bigger headline surrounded by clutter [P5].
- **Do not fight the centre.** Early fixations land near the centre. If your hero sits off-centre, make sure the centre is empty or leads the eye toward the hero.

The analyser in `scripts/analyse.py` draws a saliency map and a predicted scan path so you can check this before posting. Treat it as a model of bottom-up attention, not eye-tracking data. See [measurement.md](measurement.md).

## Where the eye goes next

After the first fixation, goals take over [P9, P10]. A person looking for the date will hunt for the date. So:

- **Group facts so they can be found.** Date, time and place together, set the same way [C6, C7].
- **Use consistent positions in a series.** Followers learn where the date lives.
- **Do not count on a fixed reading path.** Z-patterns and the Gutenberg diagram are habits, not findings [C12]. On text-heavy pages people often scan in an F shape, and that is a sign the text was not scannable [C13].

## Faces and gaze

The strongest evidence-backed layout move for people photography:

- **Point the gaze at the message.** When the model looks toward the headline or product, people look there longer and remember the brand better [F1, F2, F3].
- **Use mutual gaze when the person is the message.** Eye contact holds attention on the face. Good for a testimonial where trust in the person matters; weaker for selling a product beside them.
- **Mind the head versus the eyes.** The detector in this skill reads head direction. A three-quarter head can glance the other way. Check, and set `image.gaze` in the brief.

The `photo-gaze` layout detects the face and places the text on the side the person faces. It also leaves the face in the outer third so the person looks across the frame (inward bias, [C3]).

## Complexity: the inverted U

- **Feature complexity** is pixel noise: busy textures, many edges, many colours. It hurts brand attention [P7].
- **Design complexity** is the number and variety of well-organised parts. Up to a point, it helps comprehension and liking [P7, C9].

So a poster can have many elements if they are grouped into a few clear units. It should not have noisy backgrounds behind text. The analyser reports edge density and JPEG bits per pixel (the feature-complexity measure used by Pieters and colleagues).

## Processing fluency

People like what is easy to process: clear figure and ground, symmetry, familiar structure, repetition [C10]. This is why simple work feels "premium" and why legibility is an aesthetic quality, not only a usability one. Novelty still matters: original ads get more attention [P6]. The craft is to be surprising in idea and easy in execution.

## Curves and angles

People tend to prefer curved forms to matched sharp ones [C11]. Rounded shapes read soft and friendly; angular ones read hard, strong and fast (and in logos, durable) [B3]. Choose by message, not by default.

## Distinctiveness and isolation

One element that differs physically from the rest is found faster and remembered better [C14]. Use one accent, once. Two accents cancel each other.

## Checklist

- Can a stranger say what this is after one second?
- Is there exactly one first thing?
- Is the first thing the thing that matters?
- Is the text background quiet?
- If there is a face, where is it looking?
