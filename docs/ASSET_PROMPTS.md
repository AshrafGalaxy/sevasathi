# Asset Generation Specification & Prompt Standard: SevaSathi

All generated visual assets for SevaSathi must follow this strict specification so every image is consistent, responsive, calm, and **contains zero embedded text** (all labels and copy are rendered in React/HTML).

---

## 1. Global Visual & Color Rules

- **Style:** Clean, warm, modern flat-editorial healthcare illustration (soft subtle shading, crisp edges, uncluttered silhouettes, approachable for elderly users).
- **Strict No-Text Rule:** **NO text, NO letters, NO numbers, NO badges, NO watermarks** inside any image.
- **Color Palette:**
  - Primary Teal: `#0D9488` (trust, calm care)
  - Accent Coral: `#E11D48` (emergency / SOS)
  - Soft Surface: `#F8FAFC` / `#EFF6FF` / `#EEF2FF`
  - Neutral Slate: `#1E293B` / `#CBD5E1`

---

## 2. Standard Prompt Template

```text
[Subject & Purpose], [Exact Dimensions & Aspect Ratio], [Background],
Style: clean modern flat-editorial healthcare illustration with soft subtle depth,
Colors: medical teal (#0D9488), warm coral (#E11D48), soft slate (#F8FAFC),
Constraints: strictly NO text, NO letters, NO numbers, NO labels, NO watermarks,
centered composition with generous padding.
```

---

## 3. Asset Inventory & Exact Specs

| Asset File | Dimensions | Aspect Ratio | Background | Prompt Focus |
| --- | --- | --- | --- | --- |
| `logo.png` | `512x512` | `1:1` | Crisp white (`#FFFFFF`) | Rounded-square medical heart-plus-shield emblem in `#0D9488` and `#E11D48` |
| `elder-avatar.png` | `512x512` | `1:1` | Soft warm cream/blue (`#EFF6FF`) | Warm, dignified portrait of a smiling 74-year-old Indian grandmother with glasses and pastel teal saree |
| `pendant-device.png` | `512x512` | `1:1` | Light slate (`#F8FAFC`) | Wearable white-and-teal neck pendant on a soft lanyard with one central coral `#E11D48` SOS button |
| `bedside-unit.png` | `640x480` | `4:3` | Light slate (`#F8FAFC`) | Compact tabletop bedside unit with speaker grille, one large red tactile button, one large green tactile button, and attached pill organizer |
