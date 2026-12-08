# Writing the rationale

A designer who can explain every choice gets fewer revision rounds and higher fees. Rand presented one solution with its reasoning; Walsh's studio presents one idea after research. Use this template for every client delivery. Keep it short, specific and honest about evidence grade (see [evidence-ledger.md](evidence-ledger.md)).

## Template

```
Goal: When [audience] sees this for [time], they should [understand / feel / do], because [reason to believe].

Format: [format] because [platform reason, code].
Layout: [archetype] because [what it does for this message, code].
Entry point: [element] is the first thing people see because [size / contrast / isolation / gaze, code].
Type: [pairing] because [voice]; sizes keep all essential text above [n] px on a phone.
Colour: [ground / ink / accent] because [meaning or brand asset, code]; contrast [ratio].
Image: [choice] because [gaze / inward bias / authenticity, code].
Action: [exact CTA] placed at [position] because [reason].
Checked: lint [pass/warn/fail counts]; scan path [first two fixations]; open ground [n%].
What I would test next: [one variable].
```

`compose.py` writes the archetype reason, type reason and palette reason into the `.layout.json` file, and `analyse.py` gives the numbers, so most of this can be filled from the outputs.

## Example (the rooftop breathwork post, `14-photo-gaze-space`)

> **Goal.** When an office worker in Accra scrolls past at the end of the day, they should understand that there is a short breathing session on a rooftop, feel the release of it, and reserve a mat, because it is only thirty minutes and one call away.
>
> **Format.** 4:5 portrait, which Meta recommends for feed images and which fills more of the phone screen.
>
> **Layout.** Photo-gaze. The woman is in profile on the right of the photo, looking left into the open city. The engine placed the headline on the left, in the space she looks into. In eye-tracking studies, people looked longer at text that a face looked toward and remembered the brand better (Sajjacholapunt and Ball 2014; Palcu et al. 2017). Her face sits off-centre facing into the frame, which viewers prefer for a directional subject (Palmer et al. 2008).
>
> **Entry point.** The headline. The analyser's bottom-up model puts the first four predicted fixations on the headline and the fifth beside her head, and its gaze check confirms she faces the headline.
>
> **Type.** Inter heavy for a calm, plain voice; one family in two weights. The smallest essential text is 34 px, about 12 px on a phone.
>
> **Colour.** The photo's own evening blue, white type on a shaded left side (lowest measured text contrast 5.1:1, on the brand line; the headline measures 11.6:1) and one yellow accent under the action.
>
> **Action.** "Reserve a mat: 024 000 0000", bottom-left, at the end of the reading path.
>
> **Test next.** The same post with the headline in a serif, to see whether a warmer voice raises reservations.

### The counter-example (`10-photo-gaze`)

The studio profile photo faces left but sits on the left of its frame, so there is no room in front of the face. The engine refuses to put type over the face, stacks the words above the head instead, and says so in the layout notes. The rationale should say it plainly: "This photo cannot use gaze cueing; for that, we need a shot with space in front of the face." That honesty is what a client pays for.

## Phrases that keep you honest

- Grade A: "Research shows..." and name the study.
- Grade B: "Studies suggest..."
- Grade C: "Meta recommends...", "Ogilvy's readership data showed..."
- Grade M: never as a reason. Say "I used a thirds grid to set the margins", not "the rule of thirds makes it beautiful".
