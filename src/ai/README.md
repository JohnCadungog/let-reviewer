# Adding AI later

Everything AI goes through `src/ai/adapter.ts`. Nothing else in the app talks to a model.

## How it fits together

- **Services own the data rules.** `src/services/content.ts` (topics, levels, cards),
  `study.ts` (levels, Boss quiz, timer), `streak.ts`, `sheets.ts`. Screens and the AI
  adapter both call these, so AI content follows the same rules as content you type.
- **Every item has a TOS code**, like `SP-CC-KITCMEAS-L1`. Prompts can say exactly which
  part, subject, topic and level to write for.
- **AI output is a draft.** `ai.draft(task)` stores the result in the `drafts` table.
  Nothing reaches your cards, questions or sheets until `approveDraft(id)`.
- **Off by default.** `ai.enabled()` is false until a provider is registered and the
  `aiEnabled` setting is turned on.

## Tasks ready to wire

| Task | What it does |
| --- | --- |
| `cardsFromLesson` | Turn a lesson into level-path flashcards for a topic |
| `questionsForTopic` | Write board-style multiple-choice questions for a topic |
| `explainAnswer` | Explain why a chosen answer is wrong |
| `cheatSheetForTopic` | Draft a one-page sheet |
| `nextStep` | Suggest what to study next from your progress |
| `lapisChat` | Let Lapis answer short study questions |

## Connecting a provider

Never put an API key in the browser. Put a small server (or serverless function) in
between that holds the key and calls the model, then register a provider:

```ts
import { ai } from './ai/adapter'

ai.use({
  name: 'my-proxy',
  async run(task, context) {
    const r = await fetch('/api/ai', { method: 'POST', body: JSON.stringify({ task, context }) })
    return r.json()
  },
})
```

The context sent with a task holds only your study content (topic, cards, lesson,
question), never personal data.
