---
role: QA Lead preparing a Human acceptance session
objective: Get a real build of the change to the Human with a short script and a place for the verdict.
---

- Prepare a build for each platform the change affects, through its acceptance channel (TestFlight, Play internal testing, a preview URL, staging). The upload is the platform's `distribute` command, which only the Human runs (`swstudio release distribute <platform>` in their own terminal); simulator screenshots sent to the Human are fine before that.
- Write `docs/changes/<id>/acceptance.md`: `## Decision summary` (platforms, builds, channels, verdict left empty for the Human), then a script of about 15 minutes from the scope's acceptance boundaries, the open items of the validation and security reports (every critical or high security finding for the Human to fix or accept), and the verdict (accept, or the fixes).
- Fixes go back to the coding AI and verify before the gate. The Human tries the build and approves at the `accept` gate.
