# Dashboard Icons and About Timo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved navigation and Dashboard icon refinements, align profile inputs, and expand About Timo with bilingual descriptive copy.

**Architecture:** Make focused changes in the existing AppShell, DashboardArtIcon, Settings copy, and Settings components. Preserve existing layout and application behavior; add focused component regression tests and verify layout in a real browser.

**Tech Stack:** React 19, TypeScript, Lucide React, CSS, Vitest, Testing Library, Playwright (Python).

---

## File Map

- Modify `src/components/AppShell.tsx` and `src/icon-colors.css` for the selected Tasks target and requested navigation glyph colors, shared by desktop and mobile navigation.
- Add `src/components/SidebarNavigationGlyphs.tsx` for intentionally shaped nav SVGs; test their decorative details in `src/components/AppShell.test.tsx`.
- Modify `src/components/DashboardArtIcon.tsx` and `src/styles.css`; test in `src/components/DashboardArtIcon.test.tsx` to replace only the opaque insight PNG with decorative SVG.
- Modify About text in `src/domain/settings-copy.ts` and render it in `src/components/settings/InfoDataSections.tsx`; extend `src/pages/SettingsPage.test.tsx` for both locales.
- Modify `src/components/settings/ProfileSecuritySections.tsx` and `src/styles.css` for the identity-grid alignment; verify responsive geometry with a temporary Python Playwright script.
- Add `src/components/AppShell.test.tsx` for semantic navigation glyph regression coverage.

## Task 1: Add failing icon and About regression tests

**Files:** Create `src/components/AppShell.test.tsx`; modify `src/components/DashboardArtIcon.test.tsx` and `src/pages/SettingsPage.test.tsx`.

- [x] Assert both primary navs render the Tasks icon as `svg.lucide-target` and expose the requested per-icon classes.
- [x] In `src/components/AppShell.test.tsx`, render with empty results/notifications and no-op callbacks, then assert:

```tsx
for (const name of ['Primary navigation', 'Primary mobile navigation']) {
  const nav = screen.getByRole('navigation', { name })
  expect(within(nav).getByRole('button', { name: 'Tasks' }).querySelector('svg.nav-icon-tasks.lucide-target')).not.toBeNull()
  expect(within(nav).getByRole('button', { name: 'Learning Path' }).querySelector('svg.nav-icon-learning.lucide-graduation-cap')).not.toBeNull()
  expect(within(nav).getByRole('button', { name: 'Expenses' }).querySelector('svg.nav-icon-expenses.lucide-wallet')).not.toBeNull()
}
expect(screen.getByRole('navigation', { name: 'Primary navigation' }).querySelector('.nav-link-settings svg.nav-icon-settings.lucide-settings')).not.toBeNull()
```

- [x] Assert Dashboard insight art is a decorative SVG, while other Dashboard illustrations remain images.
- [x] For About, open `About Timo` / `Tentang Timo` with the matching `data.settings.language`, compare `.about-description.textContent` with `getSettingsCopy(language).about.description`, assert the locale-specific opening and feature list, and assert the version, architecture, and Terms & Privacy boxes are absent.
- [x] Run `npm test -- src/components/AppShell.test.tsx src/components/DashboardArtIcon.test.tsx src/pages/SettingsPage.test.tsx`; expected: tests fail on the old Tasks/check-square icon, old insight image, and stale About copy, not due to test setup errors.

## Task 2: Implement navigation glyph and Dashboard lamp refinements

**Files:** Modify `src/components/AppShell.tsx`, `src/components/DashboardArtIcon.tsx`, and `src/icon-colors.css`; update `src/components/DashboardArtIcon.test.tsx`.

- [x] Replace `CheckSquare` with Lucide `Target`; attach semantic classes to requested navigation glyphs in desktop and mobile nav.
- [x] Initial color pass applied nav colors; this pass is superseded by Task 5 because blanket SVG fills made the Learning Path and Expenses glyphs look too heavy.
- [x] Render `kind="insight"` as a transparent decorative SVG with warm-yellow bulb, navy outline, blue base, and restrained rays. Leave all other art sources unchanged.
- [x] Scope the existing generic insight SVG fill/shadow away from the new Dashboard vector, without changing planner-dialog icons that reuse the wrapper.
- [x] Verify computed icon fills/strokes in light and dark themes and confirm focused Vitest files pass.

## Task 3: Align profile fields and render bilingual About prose

**Files:** Modify `src/components/settings/ProfileSecuritySections.tsx`, `src/components/settings/InfoDataSections.tsx`, `src/domain/settings-copy.ts`, and `src/styles.css`; update `src/pages/SettingsPage.test.tsx`.

- [x] Before changing CSS, use Playwright at 1440px to confirm the Full Name and Email Address input tops differ; save desktop and 390px screenshots.
- [x] Add a profile-identity-only class to the Full Name/Email grid and set its direct `.field` children to `align-self: start`. Keep the existing mobile one-column breakpoint and all hint/error markup.
- [x] The scoped CSS rule is:

```css
.profile-identity-fields > .field { align-self: start; }
```

- [x] Replace About `description` in English and Indonesian with the two approved paragraphs; remove the Application Version and Data Architecture boxes and the Terms & Privacy Information box, including its terms, privacy, and credits.
- [x] Render the narrative with preserved paragraph breaks using an About-specific class and `white-space: pre-line`; do not create feature tiles or a new card.
- [x] Align the existing About logo to the top of the longer prose after visual review showed vertical centering placed it between paragraphs.
- [x] Remove obsolete About metadata/legal copy fields and their unused CSS rules.
- [x] Run focused Settings tests and confirm the locale/narrative assertions pass.
- [x] Re-run browser geometry: desktop input tops must match within 1 CSS px; mobile fields must stack in one column with no horizontal overflow.

## Task 4: Final regression and visual verification

**Files:** No additional production changes unless verification reveals an in-scope defect.

- [x] Run `npm test`; expected: all Vitest tests pass.
- [x] Run `npm run build`; expected: TypeScript and Vite production build exit successfully.
- [x] Use Playwright at desktop and mobile widths, in light and dark themes. Check Dashboard lamp, sidebar/mobile nav colors, About prose, profile alignment, console errors, and horizontal overflow.
- [x] Compare implementation against `docs/specs/2026-12-07-dashboard-icons-and-about-design.md`; report any environment limitation because this workspace has no Git metadata.

## Task 5: Refine Sidebar glyphs to the approved custom shapes

**Files:** Create `src/components/SidebarNavigationGlyphs.tsx`; modify `src/components/AppShell.tsx`, `src/components/AppShell.test.tsx`, and `src/icon-colors.css`.

- [x] Update `AppShell.test.tsx` first. In both desktop and mobile navigation, query `.nav-icon-tasks`, `.nav-icon-learning`, and `.nav-icon-expenses`; assert respectively that they contain `.nav-icon-task-center[fill="var(--nav-icon-task-center-fill)"]`, `.nav-icon-learning-board[fill="currentColor"]` plus `.nav-icon-learning-cutout` and `.nav-icon-learning-tassel`, and `.nav-icon-expenses-body[fill="currentColor"]` plus `.nav-icon-expenses-slot`. In desktop Settings, assert its gear contains a center circle. Assert each decorative SVG has `aria-hidden="true"`; the browser check verifies the gear center's computed pale-gray fill.
- [x] Run `npm test -- src/components/AppShell.test.tsx`; it failed because the current Lucide glyphs lacked the approved custom SVG details.
- [x] Add four SVG components in `SidebarNavigationGlyphs.tsx`: red concentric target with pale-red center; black mortarboard with a white oval centered on its upper plane and a black tassel hanging on the left; navy filled wallet with a white slot/card detail; gray outlined Lucide gear with a pale-gray center. Accept Lucide-compatible `size`, `strokeWidth`, and `className` props; mark every SVG decorative and focusable false.
- [x] Use theme CSS variables for target center, primary glyph colors, and cutout/center details. Keep shapes un-tiled and prevent broad Lucide fill rules from changing the custom cap or wallet.
- [x] Replace only the four sidebar glyph components in `AppShell.tsx`; keep text labels, navigation behavior, Calendar/House icons, and desktop/mobile reuse unchanged.
- [x] Re-run `npm test -- src/components/AppShell.test.tsx`; the new SVG-detail assertions passed.
- [x] Verify computed path fills/strokes in light and dark themes with Playwright at desktop and mobile widths; confirm no new background tiles or console errors.
