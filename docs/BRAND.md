# Campus Diary — Brand Identity System

This document outlines the visual identity, design guidelines, typography, and color tokens for **Campus Diary**.

---

## 1. Core Brand Metaphor

Campus Diary represents navigational clarity in the overwhelming noise of university academics, extracurriculars, and deadlines.
- **The Vector / Origami Plane**: Symbolizes purposeful direction, forward momentum, and academic agility.
- **The Compass Point**: Represents deterministic, grounded guidance rather than whimsical or hallucinated advice.
- **The Mint Spark**: Represents intelligent AI synthesis illuminating the next best action.

---

## 2. Color Palette & Tokens

| Color Name | Hex Code | Purpose / Usage |
| :--- | :--- | :--- |
| **Ink Navy** | `#142B40` | Primary brand background, heavy text, commanding accents |
| **Pine Green** | `#245D50` | Academic depth, secondary badges, focused headings |
| **Mint Highlight** | `#38D9A9` / `#A7E6CF` | Accent borders, highlights, and success states |
| **Warm Ivory / Offwhite** | `#F8F9FA` / `#F4F3EF` | Neutral background, reducing eye strain during night study sessions |
| **Deep Void (Dark Mode)** | `#0B132B` / `#111827` | High contrast dark mode canvas |
| **Amber Warning** | `#D97706` | Approaching deadlines (< 48 hrs) |
| **Crimson Danger** | `#E11D48` | Hard calendar schedule collisions / overdue tasks |

---

## 3. Brand Assets & Clear Space

All production vector assets are located in `apps/web/public/brand/`:

1. `mark.svg` (32x32 viewbox grid): Dynamic navigation mark with dual gradient fin and precision shadow.
2. `favicon.svg` (32x32 viewbox grid): High-contrast favicon optimized for browser tabs.
3. `wordmark-dark.svg` (250x48): For light backgrounds (Ink Navy and pine text).
4. `wordmark-light.svg` (250x48): For dark backgrounds (Ivory and mint text).
5. `mark-monochrome.svg`: Single-path vector for print, black/white, or subtle UI watermarks.

### Minimum Size & Clear Space Rules
- **Minimum Digital Size (Mark)**: 16px × 16px.
- **Minimum Print Size (Mark)**: 6mm × 6mm.
- **Clear Space Rule**: Maintain clear space equal to at least the height of the letter "D" (approx. 25% of mark width) on all four sides. No text or icons should intrude inside this boundary.

---

## 4. Typography

- **System Font Stack**: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`.
- **Display Headings**: Font weight 700 to 800 with tight tracking (`-0.03em`).
- **Data / Time Stamps**: Monospace font (`ui-monospace, "SF Mono", Menlo, Consolas, monospace`) for timestamps, dates, and JSON exports.
