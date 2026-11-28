# BoardReceipt identity

## Name treatment

`BOARDRECEIPT` is set in IBM Plex Sans, uppercase, semibold, with wide tracking. The descriptor is `HOA EVIDENCE AGENT`. The wordmark is plain text rather than a generic AI or shield mark.

## Mark

A receipt outline contains three evidence lines and a solid hold bar across the lower third. The mark uses:

- Paper `#F5F1E8`
- Raised paper `#FFFCF5`
- Ink `#17212B`
- Evidence blue `#315C7D`
- Hold red `#A6323C`

Assets:

- `public/favicon.svg` — scalable browser icon
- `public/favicon.ico` — 16, 32, and 48 px multi-size icon
- `public/icon.svg` — 192 px application icon
- `public/apple-touch-icon.png` — 180 px touch icon

The 16 px favicon preserves the receipt outline, three short evidence lines, and hold bar without relying on fine detail.

## Diagrams

All diagrams are static, accessible SVGs with self-contained source HTML and no scripts.

- [Trust boundary](diagrams/trust-boundary.svg) — secure paved road architecture
- [Decision flow](diagrams/decision-flow.svg) — paired policy traces and first divergence
- [Evidence graph](diagrams/evidence-graph.svg) — source-to-action citation chain
- [Kill-switch sequence](diagrams/kill-switch-sequence.svg) — cancellation and no later action

Editable/export sources are in `docs/diagrams/src/`. The SVGs use the BoardReceipt paper/ink/evidence/hold system with Geist/Instrument fallbacks for offline viewing.

## Usage rules

- Keep the hold bar horizontal and across the receipt's lower third.
- Do not replace the mark with a globe, sparkle, shield, robot, or generic document icon.
- Do not add gradients, glass effects, AI-purple accents, or decorative motion.
- Release/hold/review states always include text and shape; color is secondary.
