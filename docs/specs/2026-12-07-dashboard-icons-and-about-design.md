# Dashboard Icons and About Timo Design

## Goal

Apply the requested icon refinements, align the personal-information inputs, and make the About Timo section explain the product's purpose and features in readable descriptive text.

## Context

- Timo is a bilingual student-planning web app. Settings copy already follows the user's English or Indonesian language preference.
- The app uses the same navigation icons in its desktop sidebar and mobile navigation.
- The Dashboard insight lamp currently uses an opaque PNG with a blue-gray square baked into the image, inside the existing pale-yellow insight wrapper.
- In Personal Information, the email input renders about 13 px lower than the name input. The fields grid stretches both field containers to the same row height; the name-only hint causes the shorter email field's internal rows to expand.
- Before the latest copy simplification, About showed the app version, storage model, terms notice, privacy summary, and technology credits; those boxes are now explicitly removed.

## Approved Direction

Use a focused in-place update. Keep the current dashboard, navigation, settings-card structure, and interaction flows. Do not add icon backgrounds, tiles, new data, or backend behavior.

### Sidebar icon design refinement

- Tasks uses the red concentric target from visual option B: red rings with a small pale-red center detail.
- Learning Path uses a custom solid-black graduation-cap silhouette in light theme, matching the user's supplied reference: a small white oval centered on the top plane and a black tassel hanging from the left side. Do not fill the Lucide line paths wholesale; draw the silhouette as intentional SVG shapes.
- Expenses uses the solid navy wallet from visual option C, with its pocket/card detail preserved for legibility.
- Settings uses visual option B: a gray outlined gear with a subtle light-gray center detail, not a solid gear silhouette.
- Use individually designed SVG paths and fills so each icon retains its intended shape; do not apply one blanket `fill` to the Lucide navigation glyphs.
- Keep all four as plain glyphs with no added icon backgrounds or tiles. Maintain contrasting theme-aware colors in dark mode without changing the light-theme colors above.
- Replace the insight PNG with a small custom transparent vector lamp, matching the user's selected revised option A: warm-yellow bulb, navy outline, blue base, and small restrained light accents. Keep the existing insight wrapper and its existing background; add no new background or shadow.
- Apply the navigation glyphs consistently in desktop and mobile navigation.

### Personal Information alignment

Scope the alignment correction to the Personal Information fields. Prevent unequal field content from stretching the internal field rows so the Full Name and Email Address labels and inputs start at the same vertical position. Keep the Full Name hint and email validation behavior.

### About Timo content

Present the approved product explanation as descriptive prose in the existing About hero area, rather than a feature-card grid. Provide Indonesian and English copy selected by the app's existing language setting. Remove the Application Version and Data Architecture boxes and remove the entire Terms & Privacy Information box, including its terms, privacy, and credits content.

Approved Indonesian narrative:

> Timo dibuat karena mahasiswa sering mengelola tugas, jadwal kelas, target belajar, dan pengeluaran di tempat yang terpisah. Ketika semua tidak saling terhubung, tenggat dan prioritas mudah terlewat, sementara menyusun rencana harian terasa lebih sulit.
>
> Timo menyatukan kebutuhan itu dalam satu website perencana harian. Pengguna dapat mencatat tugas dan melihat analisis prioritas, mengatur kelas dan kegiatan di kalender, membangun Learning Path dengan materi serta latihan berbantuan AI, menyusun Smart Study Plan yang menyesuaikan jadwal, dan mencatat pengeluaran dalam rupiah. Dengan satu ruang kerja, Timo membantu mahasiswa menentukan fokus, merencanakan aktivitas, memantau progres belajar, dan memahami pengeluaran dengan lebih teratur.

The English localization should preserve the same meaning and feature claims.

## Accessibility and Responsive Behavior

- Keep navigation labels and accessible names unchanged; treat decorative SVG artwork as hidden from assistive technology.
- Do not rely on icon color alone for navigation meaning; existing text labels and active-navigation states remain.
- Preserve keyboard focus styles and control hit targets.
- Check the navigation icon shapes and lamp clarity in both themes and at desktop and mobile widths.
- At narrow widths, the profile fields stack naturally while retaining their labels, hint, and error message.

## Verification

- Add focused regression coverage for the specific navigation glyph shapes, fills, and details, and the About narrative in both language settings.
- Verify the name and email input top positions match at desktop width and that the fields stack at mobile width.
- Run the full Vitest suite and production build.
- Review Dashboard and Settings at desktop/mobile sizes in light and dark themes; confirm the white cap oval and tassel are visible, all colors/shapes match the approved references, and there are no new icon tiles or horizontal overflow.

## Scope Boundaries

- No changes to task, calendar, learning, expense, or settings data models.
- No backend, persistence, API, or navigation-flow changes.
- No broad icon-palette redesign; only the requested navigation icons and Dashboard insight lamp change.
- Remove only the About metadata and Terms & Privacy Information boxes the user requested; retain the About narrative, brand mark, and tagline.
