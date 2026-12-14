---
name: new-project
description: Create a new standalone iOS app from this StarterApp template with Scripts/create-project.sh (renames project, targets, schemes, bundle IDs). Template only. Use when the user wants to start a new app or project from the template.
---

# New project (template only)

Rules: "Create a new project" in `AI/workflows.md`. Never rename the template by hand.

1. Ask for (or derive from the request): app name, organization reverse-DNS (e.g. `com.mycompany`),
   output folder outside this repository.
2. Create it (the script prints the normalized name first; `./Scripts/normalize-name.sh "<App Name>"` only
   previews it, e.g. to confirm with the user before creating):
   ```bash
   ./Scripts/create-project.sh --name "<App Name>" --org <org> --output ../<NormalizedName>
   ```
   The script refuses invalid names and existing output folders; report its error instead of working around it.
3. It runs `git init` plus an initial commit, then `make validate`, `make build ENV=dev`, `make test ENV=dev` in the new
   project. Do not commit again; report each result.
4. Continue inside the new folder. Usually next: remove the example (`remove-feature` skill) and add the app's
   features (`new-feature` skill). This skill does not exist in generated projects.
