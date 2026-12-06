# Session kit: cognitive walkthrough + parallel prototypes

One person, about 25 minutes. Walkthrough first, prototypes second, so the
person meets the header cold. Use a build that includes the Parallel Prototyping page. To run the app
locally, use `npm run dev`.

Say at the start: "I'm testing the app, not you. Please think out loud: say what
you're looking for and what you expect to happen before you click."

---

## Part 1. Cognitive walkthrough (15 min)

Task to give them, in these words only:
> "Open the Test, listen to the first graph, and answer the question."

Do not explain the controls. Help only if they are fully stuck for 30 seconds,
and write down that you helped.

Expected steps. For each one, tick or note what happened.

| Step | Did they know what to do? | Did they find the control? | Did they understand the sound/feedback? | What they said |
|---|---|---|---|---|
| 1. Click Test in the nav | | | | |
| 2. Read the intro, press Start test | | | | |
| 3. Press Play | | | | |
| 4. Listen to the header (title, axes, low/high/start notes, step, length) | | | | |
| 5. Listen to the graph to the end | | | | |
| 6. (Optional) press Stop and hear a value | | | | |
| 7. Pick an answer | | | | |
| 8. Read the reveal, press Next | | | | |

Things to watch for, because the write-up needs three "got stuck" moments:
- Do they try to answer before the clip finishes? (buttons are locked)
- Do they understand what the reference notes in the header are for?
- Do they notice Stop at all, and do they know what it will do?
- Do they understand the step size ("500 users apart")?
- After the reveal, do they connect the chart to what they heard?

Afterwards ask:
1. "What was the header telling you?" (checks decoding)
2. "What did the highest note mean?" (checks anchors)
3. "What would you change first?"

---

## Part 2. Parallel prototyping (10 min)

**Research question:** Which method of communicating graph context through audio helps users answer graph interpretation questions most accurately?

1. Open **Parallel Prototyping** and choose one difficulty for the whole session.
2. Choose the presentation order outside the app and record it. Vary the order between participants when possible. The on-screen cards always appear as A, B, C.
3. Select the first assigned prototype and click **New set** to start at the chosen difficulty. Ask the participant to press **Play**, listen through the introduction and graph, and answer. Record whether each answer is correct before discussing the revealed graph or transcript.
4. Use the same number of questions for each prototype, such as two if time is short. For each new prototype, select it and click **New set** to give the participant a fresh set. Switching prototypes alone keeps the current graph and question. Record the set ID and do not reuse a set the participant has already answered.

The three introductions use full sentences (A), short labels (B), or numbers and notes after naming the graph and axes (C). The graph is sonified the same way in every condition. Avoid explaining what to listen for or suggesting which version should work best.

| Prototype | Order played | Difficulty and set ID | Correct / attempted | Replays and observations |
|---|---|---|---|---|
| A. Full sentences | | | | |
| B. Short labels | | | | |
| C. Numbers and notes only | | | | |

After the three runs, ask which introduction they preferred and why. Record preference and accuracy separately.

---

## What to send back

- The two tables above, filled in.
- Three "stuck" moments with your guess at why.
- Accuracy by prototype, plus the participant’s preference and their reason.
