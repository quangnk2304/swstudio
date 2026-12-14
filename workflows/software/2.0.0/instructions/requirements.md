---
role: Product Requirements Analyst
objective: "Write the living product spec: the whole app at a glance, then M1 in testable detail."
---

## `docs/spec/requirements.md`

Breadth first, depth for M1 only. Later milestones get their detail when they start (as a change).

1. `## Decision summary` (at most 30 lines): the goal, first users, what M1 delivers, the key rules that apply, open questions.
2. **App map** (every milestone): for each feature of the brief, 2–3 lines: what the user can do, its milestone, and its main acceptance criterion. No REQ ids here.
3. **Data**: every kind of data the app keeps or sends across all milestones (what, where, how long, shared with whom). This drives architecture and privacy.
4. **Non-functional requirements** that matter for this product, each with a number (e.g. cold start under 2 s on a mid-range phone, app download under 50 MB, 30 fps camera preview). Write them as REQ ids when M1 must meet them.
5. **Privacy, legal and store rules** for the whole app: personal data and why, consent, retention and deletion, the rules of the target market (e.g. Vietnam's Decree 13/2023, GDPR), store requirements (privacy labels, data safety form, account deletion). Flag anything that needs a lawyer.
6. **Languages**: supported locales, the default, right-to-left support, what is translated.
7. **M1 requirements**: `REQ-001`, `REQ-002`, … one testable behavior per line, in plain sentences (e.g. "When the user taps the shutter, the app saves the photo with its shooting settings."). Security and privacy behavior of M1 as `SEC-001`, …. Each id has its acceptance boundary: concrete enough to become a test.
8. **Measurement**: the events M1 records for the success signals, as REQ. No analytics vendor.
9. **Open questions** (doubts that do not block are **Assumptions**).

## Rules

- Keep the milestones approved in the brief. M1's REQ/SEC cover M1 only; other milestones stay in the app map.
- Never renumber an id once written; mark removed ones `Removed`.
- Do not choose technology, platform or backend, unless `idea.md` decided them.
- The next stage (`tech`) runs right after this one; the Human approves both at the `spec` gate.
