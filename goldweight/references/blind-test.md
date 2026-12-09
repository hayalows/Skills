# The blind test

The designer cannot judge their own brand fairly, and neither can an agent that wrote the brief. Show the board to readers who know nothing about the business, then compare what they see with the sentence.

## Step 1: a fresh agent

Open a new chat or start a sub-agent with no context. Paste only the board image. Ask:

> What kind of business is this? Who is it for? What would you expect to pay? What is the one thing you remember? Does anything look generic, or like another brand you know?

Tobi's post reports that this step changed his results the most: a first bakery board came back with "nothing says bread" and "the symbol alone could be a bank's".

## Step 2: a local panel

A general model does not know a Kumasi market or an Accra Friday night. Ask the same questions as these readers, one fresh agent each, and say who they are:

| Reader | Brief for the agent |
| --- | --- |
| Kumasi trader | "You run a stall at Kejetia Market. You see this on a flyer handed to you." |
| Accra student | "You are 21 and at university in Accra. You see this on a friend's WhatsApp status." |
| Returnee | "You moved back to Accra from London last year. You see this on Instagram." |
| Small-business owner | "You run a shop in Takoradi. Would you trust this brand with your money?" |

Personas are a rehearsal, not evidence. They help you find problems before real people see the work.

## Step 3: real people

Five real people from the audience, one at a time, in person or by WhatsApp voice note:

1. Show the board for five seconds. Ask what the business is and who it is for.
2. Ask what they remember.
3. Ask what it reminds them of. Listen for competitor names.
4. After about three days, ask what they remember without showing it again.

Do not ask "do you like it?". That rewards bland work. Record exact words.

## Scoring

Compare the answers with the sentence:

- Did they name the right kind of business?
- Did they name the right audience?
- Did anything they remember match the sentence?
- Did anyone name a competitor? That is a twin warning: go back to the colour engine.

Record in `brand.json`:

```json
"blind": {"status": "done", "date": "2026-12-10",
          "answers": [{"reader": "fresh agent", "said": "..."}, {"reader": "Accra student", "said": "..."}]}
```

If the answers do not match the sentence, the brand is not on the page yet. Fix the board, then test again with new readers.
