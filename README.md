# LET Reviewer

A study app for the Licensure Examination for Teachers (LET): practice drills, timed mock board exams, flashcards with spaced repetition, lessons with highlighted key terms, and progress by subject. Works offline and saves everything on the device.

## Features

- **Practice:** Quick Drill, Weak-Spot Drill, Subject Test and a 150-item Mock Board Exam that follows the official Gen Ed and Prof Ed subject weights and difficulty mix.
- **Flashcards:** FSRS spaced repetition ([ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs)). Missed questions become cards automatically. Setting an exam date keeps every card coming back before exam day.
- **Lessons and My Notes:** read lessons by subject, tap highlighted key terms to make cards, add your own notes (term and meaning, fill in the blank, or paste a list).
- **Progress:** accuracy per subject against the 50% floor and 75% target, plus your weakest topics.
- **Content:** add lessons and questions in the app, or import them from `let-reviewer-template.csv`.

## Importing your content

Fill in `let-reviewer-template.csv` (Excel or Google Sheets), save it as CSV, and import it from Settings and content. Each row has a `type`:

| type | text column | other columns |
| --- | --- | --- |
| lesson | the lesson text | `subject`, `lesson` (title) |
| term | the key term | `explanation_or_meaning` = its meaning |
| question | the question | `choice_a`–`choice_d`, `answer` (A–D), `explanation_or_meaning`, `difficulty` (easy, moderate, difficult) |

`subject` takes the full subject name or its two-letter code (for example RZ for Life and Works of Rizal).

## Develop

```bash
npm install
npm run dev     # local dev server
npm run build   # production build in dist/
```

Built with React, TypeScript, Vite, Dexie (IndexedDB) and vite-plugin-pwa.
