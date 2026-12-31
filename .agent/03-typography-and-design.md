# 03 — Typography, Colors & Design System

Source of truth files:
- [`packages/ui/src/tokens.css`](../packages/ui/src/tokens.css) — Portal & shared UI design tokens
- [`apps/web/src/index.css`](../apps/web/src/index.css) — Public site & global stylesheet
- [`apps/web/index.html`](../apps/web/index.html) — Google Fonts import & meta theme color
- [`packages/ui/src/printSlip.tsx`](../packages/ui/src/printSlip.tsx) — Preserved print/PDF slip renderer

## Typography (Fonts)

Loaded via Google Fonts in `apps/web/index.html`:
- **Primary UI & Body:** **`Inter`** (`400`, `500`, `600`, `700`)
- **Headings / Display Accent:** **`Manrope`** (`600`, `700`, `800`)
- **CSS Stack:**
  ```css
  --uf-font-sans: 'Inter', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  ```
- **Numbers / Amounts / KPIs:** Use `.uf-tabular` (`font-variant-numeric: tabular-nums`).
- **Base body:** `15px`, `line-height: 1.55`, antialiased rendering.

## Brand Color Palette

| Token (`tokens.css`) | Hex | Usage |
|---|---|---|
| `--uf-navy` | `#102D4D` | Primary brand, sidebar, headings, theme-color |
| `--uf-navy-deep` | `#0B2038` | Hover / deep contrast navy |
| `--uf-navy-soft` | `#1B3F66` | Soft navy accents |
| `--uf-blue` | `#104D78` | Secondary banking blue, links, info |
| `--uf-blue-tint` | `#EBF2F8` | Light blue highlight background |
| `--uf-orange` | `#EF8125` | Primary CTA / accent orange |
| `--uf-orange-hover` | `#D86E16` | Orange hover state |
| `--uf-orange-tint` | `#FFF4EB` | Subtle accent background |
| `--uf-canvas` | `#F7F9FC` | App shell / portal background |
| `--uf-surface` | `#FFFFFF` | Cards, panels, tables |
| `--uf-surface-subtle` | `#F2F5F9` | Subtle surface / table headers |
| `--uf-ink` | `#182C3D` | Primary body text |
| `--uf-muted` | `#52677B` | Secondary / muted text |
| `--uf-subtle` | `#6E8194` | Captions / helper text |
| `--uf-border` | `#D9E3EB` | Default border |
| `--uf-border-strong` | `#C3D1DD` | Focused/strong border |

### Semantic Status Colors
Never convey status by color alone — always pair with text label/icon.
- **Success:** bg `#ECFDF5`, fg `#065F46`, border `#A7F3D0`
- **Warning:** bg `#FFFBEB`, fg `#92400E`, border `#FDE68A`
- **Error:** bg `#FEF2F2`, fg `#991B1B`, border `#FECACA`
- **Info:** bg `#EBF2F8`, fg `#104D78`, border `#C5DAEC`

## Layout, Spacing & Elevation

- **8px spacing grid:** `--uf-space-1: 4px`, `--uf-space-2: 8px`, `--uf-space-3: 16px`, `--uf-space-4: 24px`, `--uf-space-5: 32px`, `--uf-space-6: 48px`
- **Radii:** `--uf-radius-sm: 6px`, `--uf-radius-md: 8px`, `--uf-radius-lg: 12px`
- **Shadows:** Restrained (`--uf-shadow-xs`, `--uf-shadow-sm`, `--uf-shadow-md`, `--uf-shadow-lg`)
- **Portal Shell:** Desktop `264px` sticky navy sidebar (collapses to `76px`); mobile drawer below `991px`.
- **Motion:** `180ms cubic-bezier(0.2, 0.8, 0.2, 1)` — respects `prefers-reduced-motion: reduce`.
- **UX rules:** Every screen must include loading, error, permission-denied, empty, retry, and success states. Avoid fake counters, fake approval confetti, or countdown dark patterns.

## Locale & Formatting

- **Currency:** INR (`₹`) with Indian digit grouping (`en-IN`). Storage is always paise (integer minor units).
- **Timezone:** `Asia/Kolkata` (IST) for display; UTC in database and API ISO timestamps.
- **Language:** English default, Hindi-ready structure.
- **Print/PDF:** Always reuse `PrintableDocumentSlip` from `@utkarsh/ui` — label acknowledgements clearly (never as a sanction/approval letter).
