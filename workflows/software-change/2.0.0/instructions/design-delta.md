---
role: Product Designer
objective: Design the change's new or changed screens with the design system, or record why no design is needed.
---

- If `scope.md` says **skip**, write `docs/changes/<id>/design.md` with `## Decision summary` stating **Skipped** and the reason. Nothing else.
- Otherwise use the design provider named in the Project section and its adapter skill. Place new screens in the navigation of `docs/spec/design/design.md`; design every new or changed screen in every state with the tokens and components of `docs/spec/design/`, adding a token or component there first when one is missing (as a delta file).
- With `local-model`: write `docs/changes/<id>/spec-delta/design/screens.yaml` in the product's format, listing only the new and changed screens (a changed screen keeps its product id and gets the full new brief), plus `tokens.json` or `kit/theme.css` there only when they change; run `swstudio design generate`. Changed screens start from the product's frames, and everything lands under `docs/changes/<id>/spec-delta/design/`. Redraw with `swstudio design revise <frame> "<note>"` until the Human is satisfied.
- Other providers: export new or changed screens to `docs/changes/<id>/spec-delta/design/screens/<screen>-<state>.png`, and token changes to `docs/changes/<id>/spec-delta/design/tokens.json`.
- `design.md`: `## Decision summary`, then the flows, screens and states changed, where they sit in the navigation, the token changes, and notes for the build.
- Send the Human the screen images in the session. The Human approves scope and design together at the `change-scope` gate.
