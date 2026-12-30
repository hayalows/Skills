# AI Ops Team

Use this example when you have notes from the week and want a short brief you can check before sharing. The Lead sets the question. Two Scout branches collect material for the Scribe, and the Checker can send a draft back for a second round. An approval result hands the draft back to you. It does not send it to anyone.

## Try the example locally

Start at the root of your Skills checkout. Use a Python environment set aside for this example.

```sh
cd ai-ops-team
python -m pip install -r requirements.txt
python main.py --dry-run "Summarise this week's launch priorities"
```

The dry run builds the Google ADK graph and prints a **scripted example** of two review rounds. It writes a dry-run entry to `logs/runs.jsonl`. Its sample scores and citations are part of the example. It does not contact a model, read the files named in your task or establish a fact about your project.

For a live run, the [runner](main.py) expects `GEMINI_API_KEY` in your environment and requests the model named in [the agent definitions](team/agents.py), currently `gemini-4-neon`. Check that your account supports it. An authorised run starts with `python main.py "Your task"`. The file Scout can read local file paths, so give it only material you can share with the provider. The web Scout has no search tool attached in this example. Check its citations against the originals before relying on them.

`python main.py --weekly-review` prints a summary from the local log. The summary counts dry runs too, so its first-pass rate is not a live performance measure. The [skill guide](SKILL.md) explains the roles; the [graph](team/graph.py) shows how a failed review is routed.
