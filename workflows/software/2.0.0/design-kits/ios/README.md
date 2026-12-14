# iOS design kit (`local-model` provider, D-106)

The kit a local model draws iPhone screens with. The model reads `KIT.md` and writes one frame per screen and state
using only the classes of `kit.css`; `swstudio design generate` assembles, renders and measures the frames.

## How a project styles it

1. **Tokens** (`docs/spec/design/tokens.json`, DTCG). `kit.json` maps each CSS variable to the first token found:

   | Variable | Tokens tried |
   |---|---|
   | `--tint` (primary actions, selection) | `color.primary`, `color.brand`, `color.tint` |
   | `--accent` | `color.accent`, `color.secondary` |
   | `--bg`, `--surface` | `color.background`, `color.surface` |
   | `--label`, `--label2` | `color.on-surface`, `color.text`; `color.on-surface-variant`, `color.text-secondary` |
   | `--success`, `--danger` | `color.success`; `color.danger`, `color.error` |
   | `--font` | `font.family.body`, `typography.font-family.body` |
   | `--r-card`, `--r-button` | `radius.card`, `radius.lg`; `radius.button`, `radius.md` |
   | dark mode (`.phone.dark`) | `color.dark.primary`, `color.dark.background`, `color.dark.surface`, `color.dark.on-surface`, `color.dark.on-surface-variant` |

   Variables without a token keep the kit's iOS defaults.
2. **Theme** (optional, `docs/spec/design/kit/theme.css`): CSS layered over the kit to change the shape of components
   (card style, button shape, tab bar, illustrations) so the app has its own look. Keep the class names; only restyle them.
3. **Screens** (`docs/spec/design/screens.yaml`): the product, the screens with their states and briefs, and the flows.

## Expectations

`expects` in `screens.yaml` (per screen or per state) is checked on every drawn frame: `dark: true` needs `.phone.dark`,
`contains: [sheet-overlay, tabbar]` needs those classes, `text: [...]` needs that copy. Misses are listed with the layout
problems and sent back by `--fix-issues`.

## Layout check

After rendering, every frame is measured: text or controls past the screen edge, content under the status bar, tab bar,
home indicator or action bar, and sheets or action bars whose content does not fit. `swstudio design revise <frame> --fix-issues`
asks the model to fix what was found.
