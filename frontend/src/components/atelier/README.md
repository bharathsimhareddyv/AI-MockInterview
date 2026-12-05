# Atelier — light UI system

Architectural beige & charcoal. Used by login, register/onboarding, dashboard,
admin command center, student analytics and admin recovery. Other pages still
use the dark "midnight studio" theme.

| Token | Value | Use |
|---|---|---|
| `canvas` | `#F5F1EC` | page background |
| `stage` | `#DDD0C8` | 3D stage containers (`data-slot="3d-stage"`) |
| `white` + `line` | `#FFFFFF`, `rgba(50,50,50,0.10)` | cards, inputs (1px border, no shadows) |
| `ink` | `#323232` | text, primary buttons (text `#F5F1EC`) |
| `taupe` | `#6E6A66` | secondary text |
| `clay` | `#C86D51` | AI accent, "today", attention |
| `moss` | `#2E6F40` | online / positive |

Fonts: Plus Jakarta Sans (headings), Inter (body), JetBrains Mono (scores, metrics, timestamps).

## Files
- `ui.tsx` — Button, Card, Field, SelectField, Segmented, ScoreBadge, Chip, Kpi, Meter, Alert, Sheet, Skeleton, formatters.
- `StageSlot.tsx` — beige 3D stage; `live` mounts `/avatar/engine.html`, otherwise portraits.
- `Charts.tsx` — DailyBars, ActivityHeatmap, ScoreLine, Sparkline, ChartFrame (chart ⇄ table).
- `Shells.tsx` — StudentShell (top bar / bottom tabs), AdminShell (sidebar / bottom tabs).
- `CommandPalette.tsx` — ⌘K / Ctrl+K.
- `AuthFrame.tsx` — split auth layout, PersonaCard.
- `views/` — pure screen components; pages fetch data, `/preview` passes `mocks.ts`.

## Preview
`/preview` shows every screen at desktop / tablet / mobile widths with sample data.
Enabled in development; in production set `NEXT_PUBLIC_ENABLE_PREVIEW=true` to enable it.
