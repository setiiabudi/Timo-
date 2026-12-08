# Colorful icon glyphs design

## Goal

Make the icons across Timo feel more colorful and lively by coloring the icon symbols themselves, without introducing colorful icon tiles or changing the surrounding layout.

## Current findings

- The app uses `lucide-react` SVG icons throughout navigation, dashboard cards, learning, calendar, tasks, expenses, and settings.
- Many icons currently inherit a single blue or muted color from their parent or icon wrapper.
- The app supports both light and dark themes, plus desktop and mobile navigation.
- Some dashboard section illustrations are already multicolor image assets; these should not be recolored as part of this change.
- The approved direction is a dashboard-matched hybrid: reuse existing colorful dashboard illustrations for prominent feature icons where they fit, and keep small utility controls as colored Lucide glyphs.
- The filled, semantic-color glyph treatment remains appropriate for small controls such as the notification bell, with enough contrasting detail to keep the symbol recognizable.
- The calendar glyph needs distinct, visible hooks and date marks; do not use white hooks or details where they disappear against the page.

## Design

1. Use existing dashboard illustration assets (`priority-target.png`, `learning-cap.png`, `expense-wallet.png`, `insight-bulb.png`, and `calendar-mark.png`) for prominent matching feature icons on other pages. Keep their existing Home Dashboard use unchanged.
2. Apply semantic color to the remaining Lucide glyphs throughout navigation, section headings, cards, lists, settings, and icon-only actions. Do not replace small controls such as arrows, edit, delete, and disclosure icons with illustrations.
3. Do not add new colored tiles, gradients, shadows, background badges, or other decorative containers. Preserve the existing layout and wrapper styling; tint only SVG glyphs or use the transparent dashboard illustration assets.
4. Assign colors by meaning so the same concept stays consistent across pages and responsive navigation:
   - Notifications: warm yellow/amber.
   - Calendar and scheduling: blue.
   - Tasks, completion, and positive actions: green.
   - Learning and study: violet.
   - Expenses and money: teal.
   - Settings and preferences: indigo.
   - Search and general navigation utilities: blue or blue-gray.
   - Edit: blue; remove/delete: red; close and disclosure controls: muted blue-gray.
5. Use saturated fills on closed, solid-compatible icon shapes, paired with darker or contrasting outlines/details when needed. Preserve outline-only geometry where filling would distort the shape. Do not apply a blanket SVG `fill` rule to every Lucide icon.
6. Refine the small calendar glyph so its body and date marks read clearly, with visible contrasting hooks and a distinct header separator. Match the approved calendar preview.
7. Keep all existing interaction states and accessible names. Icon color must not be the only indication of status or meaning.
8. Ensure icon colors remain legible in light and dark themes and do not change surrounding text, controls, active navigation surfaces, or cards.

## Error handling and accessibility

- Keep icon-only button labels and existing `aria-hidden` behavior intact.
- Check contrast and visual clarity for both themes, especially yellow notification details on light surfaces.
- Test narrow/mobile navigation so icon color changes do not affect sizing, focus indicators, or hit targets.

## Verification

- Add or update focused UI tests where icon styling is exposed through reusable variants or classes.
- Run the existing test suite and production build.
- Review representative screens in light/dark themes and desktop/mobile sizes; verify the calendar hooks and date details remain visible.
