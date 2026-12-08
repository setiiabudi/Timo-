# Colorful Icon Glyphs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Match Timo's dashboard icon style across the app by reusing its colorful feature illustrations and coloring the remaining small glyphs, without adding new icon backgrounds.

**Architecture:** Reuse the dashboard's existing transparent PNG illustrations through a small typed `DashboardArtIcon` component for prominent feature icons. Add one global icon palette stylesheet for smaller Lucide controls, plus a focused `CalendarGlyph` SVG for compact calendar details and all existing `CalendarDays` slots.

**Tech Stack:** React 19, TypeScript, lucide-react, CSS, Vitest, Testing Library, Vite.

---

## File map

- Create `src/icon-colors.css` for semantic fill/stroke tokens, icon-to-tone selectors, dark-theme tokens, and the calendar glyph details.
- Import `src/icon-colors.css` from `src/main.tsx` after `styles.css` so glyph styling takes precedence without styling wrappers.
- Create `src/components/CalendarGlyph.tsx` and `src/components/CalendarGlyph.test.tsx` for the custom calendar SVG and its structural regression coverage.
- Create `src/components/DashboardArtIcon.tsx` and `src/components/DashboardArtIcon.test.tsx` to reuse existing target, learning, expense, insight, and calendar illustrations as decorative feature icons.
- Use `DashboardArtIcon` in `src/pages/DashboardPage.tsx`, `src/pages/TasksPage.tsx`, `src/pages/LearningPage.tsx`, and `src/pages/ExpensesPage.tsx` for prominent matching feature slots; keep tiny actions and controls as Lucide glyphs.
- Replace `CalendarDays` with `CalendarGlyph` in `src/components/AppShell.tsx`, `src/pages/SettingsPage.tsx`, `src/pages/LearningPage.tsx`, `src/pages/ExpensesPage.tsx`, `src/pages/CalendarPage.tsx`, `src/pages/DashboardPage.tsx`, `src/components/EventForm.tsx`, `src/components/EventDetail.tsx`, `src/components/settings/PreferenceSections.tsx`, and `src/components/TaskCard.tsx`.
- Update `src/pages/SettingsPage.test.tsx` with a notification-icon rendering assertion.

## Tasks

### Task 1: Lock down the calendar glyph

- [x] **Step 1: Write the failing calendar-shape test**

Create `src/components/CalendarGlyph.test.tsx`:

```tsx
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CalendarGlyph } from './CalendarGlyph'

afterEach(() => cleanup())

describe('CalendarGlyph', () => {
  it('renders a filled calendar body, visible hooks, a header, and date marks', () => {
    const { container } = render(<CalendarGlyph size={32} aria-hidden="true" />)
    const svg = container.querySelector('svg.calendar-glyph')

    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(container.querySelector('.calendar-glyph-body')).not.toBeNull()
    expect(container.querySelector('.calendar-glyph-header')).not.toBeNull()
    expect(container.querySelector('.calendar-glyph-hooks')).not.toBeNull()
    expect(container.querySelectorAll('.calendar-glyph-date')).toHaveLength(6)
  })
})
```

- [x] **Step 2: Run the test and verify it fails**

Run: `npm test -- src/components/CalendarGlyph.test.tsx`
Expected: FAIL because `CalendarGlyph` has not been created.

- [x] **Step 3: Implement the calendar SVG**

Create `src/components/CalendarGlyph.tsx` and preserve caller-provided `strokeWidth`:

```tsx
import type { LucideProps } from 'lucide-react'

export function CalendarGlyph({ size = 24, strokeWidth = 1.8, className = '', ...props }: LucideProps) {
  return (
    <svg {...props} className={`lucide calendar-glyph ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <rect className="calendar-glyph-body" x="4" y="6" width="16" height="15" rx="2.5" />
      <path className="calendar-glyph-header" d="M4.8 10.2h14.4" />
      <path className="calendar-glyph-hooks" d="M8 3.5v5M16 3.5v5" />
      <circle className="calendar-glyph-date" cx="8.2" cy="13.6" r="1" />
      <circle className="calendar-glyph-date" cx="12" cy="13.6" r="1" />
      <circle className="calendar-glyph-date" cx="15.8" cy="13.6" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="8.2" cy="17.4" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="12" cy="17.4" r="1" />
      <circle className="calendar-glyph-date calendar-glyph-date-muted" cx="15.8" cy="17.4" r="1" />
    </svg>
  )
}
```

- [x] **Step 4: Re-run the focused test**

Run: `npm test -- src/components/CalendarGlyph.test.tsx`
Expected: PASS with all six date marks and all three structural details present.

### Task 2: Use the improved calendar throughout the app

- [x] **Step 1: Add a SettingsPage calendar regression assertion**

In the first test in `src/pages/SettingsPage.test.tsx`, keep the render result as `const { container } = render(...)` and add:

```tsx
fireEvent.click(screen.getByRole('button', { name: 'Calendar & Schedule' }))
expect(container.querySelector('.settings-category-header .calendar-glyph')).not.toBeNull()
fireEvent.click(screen.getByRole('button', { name: 'My Profile' }))
```

Run `npm test -- src/pages/SettingsPage.test.tsx` and verify the new assertion fails before replacing the icon.

- [x] **Step 2: Replace all CalendarDays usages**

Replace the `CalendarDays` import and rendered usages in `src/components/AppShell.tsx`, `src/pages/SettingsPage.tsx`, `src/pages/LearningPage.tsx`, `src/pages/ExpensesPage.tsx`, `src/pages/CalendarPage.tsx`, `src/pages/DashboardPage.tsx`, `src/components/EventForm.tsx`, `src/components/EventDetail.tsx`, `src/components/settings/PreferenceSections.tsx`, and `src/components/TaskCard.tsx`. For example:

```tsx
import { CalendarGlyph } from '../components/CalendarGlyph' // from a page file
// Before: <CalendarDays size={20} />
<CalendarGlyph size={20} />
```

Use `./CalendarGlyph` from files in `src/components`, `../CalendarGlyph` from `src/components/settings`, and `../components/CalendarGlyph` from `src/pages`. Keep each existing `size`, wrapper, and accessibility prop. In `AppShell.tsx` and `SettingsPage.tsx`, update the icon-entry type to accept either the existing Lucide component type or `typeof CalendarGlyph`.

- [x] **Step 3: Verify calendar integration**

Run: `npm test -- src/pages/SettingsPage.test.tsx src/components/CalendarGlyph.test.tsx`
Expected: PASS; the Settings category header and each calendar slot use the custom SVG.

- [x] **Step 4: Check TypeScript and production bundling**

Run: `npm run build`
Expected: TypeScript and Vite build complete successfully.

### Task 3: Reuse dashboard illustration icons

- [x] **Step 1: Write the failing dashboard-art mapping test**

Create `src/components/DashboardArtIcon.test.tsx`:

```tsx
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DashboardArtIcon } from './DashboardArtIcon'

afterEach(() => cleanup())

describe('DashboardArtIcon', () => {
  it.each([
    ['goal', '/images/priority-target.png'],
    ['learning', '/images/learning-cap.png'],
    ['expenses', '/images/expense-wallet.png'],
    ['insight', '/images/insight-bulb.png'],
    ['calendar', '/images/calendar-mark.png'],
  ] as const)('renders the %s dashboard illustration as decorative art', (kind, src) => {
    const { container } = render(<DashboardArtIcon kind={kind} />)
    const image = container.querySelector('img.dashboard-art-icon')
    expect(image?.getAttribute('src')).toBe(src)
    expect(image?.getAttribute('alt')).toBe('')
    expect(image?.getAttribute('aria-hidden')).toBe('true')
  })
})
```

- [x] **Step 2: Run the test and verify the missing component fails**

Run: `npm test -- src/components/DashboardArtIcon.test.tsx`
Expected: FAIL because `DashboardArtIcon` has not been created.

- [x] **Step 3: Implement the decorative asset component**

Create `src/components/DashboardArtIcon.tsx` with a typed `kind` union (`goal | learning | expenses | insight | calendar`) mapped to the five exact image paths in the test. Render an `<img>` with class `dashboard-art-icon section-art-icon`, `alt=""`, `aria-hidden="true"`, optional `size=32` applied to width/height, and optional extra class name. Do not add a wrapper or background.

- [x] **Step 4: Apply art to prominent feature slots**

Use the component in `src/pages/DashboardPage.tsx`, `src/pages/TasksPage.tsx`, `src/pages/LearningPage.tsx`, and `src/pages/ExpensesPage.tsx`. Use target art for goals/priority, learning-cap art for learning progress/material/path, wallet art for expense summaries/categories, bulb art for insight sections, and calendar art for next-class/study-plan slots. Keep the existing Home Dashboard art and container styling unchanged. Keep AppShell navigation, Settings category controls, form controls, small list icons, arrows, edit/delete, and disclosure controls as Lucide glyphs. Keep `CalendarGlyph` for compact date metadata and calendar details.

- [x] **Step 5: Verify the art assets**

Run: `npm test -- src/components/DashboardArtIcon.test.tsx src/components/CalendarGlyph.test.tsx`
Expected: all five art mappings and the calendar structure test pass.

### Task 4: Add semantic glyph colors

- [x] **Step 1: Define glyph-only palette tokens and theme variants**

Create `src/icon-colors.css`. Define fill/stroke pairs for amber, blue, green, violet, teal, indigo, rose, and neutral blue-gray in `:root`; define brighter contrasting pairs for `.theme-dark`. Do not define icon tile/background rules. Add selectors to set `fill` and `stroke` only on Lucide SVG classes, grouping the imported icon symbols by meaning:

Use this base palette and provide higher-contrast equivalents under `.theme-dark`:

```css
:root {
  --glyph-amber-fill: #fde047; --glyph-amber-stroke: #a16207;
  --glyph-blue-fill: #60a5fa; --glyph-blue-stroke: #1d4ed8;
  --glyph-green-fill: #4ade80; --glyph-green-stroke: #15803d;
  --glyph-violet-fill: #a78bfa; --glyph-violet-stroke: #6d28d9;
  --glyph-teal-fill: #5eead4; --glyph-teal-stroke: #0f766e;
  --glyph-indigo-fill: #818cf8; --glyph-indigo-stroke: #4338ca;
  --glyph-rose-fill: #fda4af; --glyph-rose-stroke: #be123c;
  --glyph-neutral-stroke: #536487; --glyph-calendar-hook: #1d4ed8;
}
.theme-dark {
  --glyph-amber-fill: #fde047; --glyph-amber-stroke: #facc15;
  --glyph-blue-fill: #93c5fd; --glyph-blue-stroke: #60a5fa;
  --glyph-green-fill: #86efac; --glyph-green-stroke: #4ade80;
  --glyph-violet-fill: #c4b5fd; --glyph-violet-stroke: #a78bfa;
  --glyph-teal-fill: #5eead4; --glyph-teal-stroke: #2dd4bf;
  --glyph-indigo-fill: #a5b4fc; --glyph-indigo-stroke: #818cf8;
  --glyph-rose-fill: #fda4af; --glyph-rose-stroke: #fb7185;
  --glyph-neutral-stroke: #c5d3ea; --glyph-calendar-hook: #bfdbfe;
}
```

| Tone | Symbols |
|---|---|
| Amber | Bell, AlertTriangle, Lightbulb, Sun |
| Blue | CalendarDays/CalendarClock/CalendarPlus/CalendarRange (except custom glyph), Search, FileUp, FileText, ExternalLink, Map, MapPin, Code2, Calculator, Globe/Globe2, Compass, RefreshCw, Upload, Download, Copy, Pencil/SquarePen, Play/PlayCircle |
| Green | Check, CheckCircle2, CheckSquare, CirclePlus, Plus, Save, ShieldCheck, ListChecks, FlaskConical |
| Violet | Sparkles, BookOpen/BookOpenCheck, Brain, GraduationCap, Layers/Layers3, Palette, Languages, Music, Target, Bot |
| Teal | Wallet, ReceiptText, Activity, ChartNoAxesColumnIncreasing, TrendingUp |
| Indigo | House, Settings, UserRound, Briefcase, Camera, KeyRound, Laptop, Mail, Monitor, Database, Moon |
| Rose | Trash2, LogOut, ShieldAlert |
| Neutral blue-gray | ArrowLeft/ArrowRight/ArrowUp/ArrowUpRight, ChevronDown/ChevronLeft/ChevronRight, Clock3, HelpCircle/CircleHelp, Info, LifeBuoy, LoaderCircle, History |

Use the canonical `.lucide-*` class emitted by the installed `lucide-react` export (aliases such as `AlertTriangle`, `CheckCircle2`, and `CheckSquare` may have different canonical names). Apply fill only to mapped glyphs whose closed paths form solid areas; keep utility/open-line shapes fill-free and color their strokes. Keep icons inside primary buttons white for contrast. Add dedicated `.calendar-glyph-*` rules for the blue body, contrasting hooks/header, and date marks. Use these rule shapes:

```css
svg.lucide { fill: none; stroke: var(--glyph-neutral-stroke); }
svg.lucide-bell { fill: var(--glyph-amber-fill); stroke: var(--glyph-amber-stroke); }
svg.lucide-circle-check { fill: var(--glyph-green-fill); stroke: var(--glyph-green-stroke); }
.calendar-glyph .calendar-glyph-body { fill: var(--glyph-blue-fill); stroke: var(--glyph-blue-stroke); }
.calendar-glyph .calendar-glyph-header { stroke: #fff; }
.calendar-glyph .calendar-glyph-hooks { stroke: var(--glyph-calendar-hook); }
.calendar-glyph .calendar-glyph-date { fill: #fff; stroke: none; }
.calendar-glyph .calendar-glyph-date-muted { fill: #dbeafe; }
.analysis-icon { color: var(--glyph-amber-stroke); }
```

Color the existing text star in `src/components/TaskDetail.tsx` through its `.analysis-icon` selector in the same CSS file; leave the existing multicolor PNG illustrations and chart/progress artwork alone.

- [x] **Step 2: Load the icon stylesheet after existing styles**

In `src/main.tsx`, add `import './icon-colors.css'` immediately after `import './styles.css'`. This ensures the icon-only rules override inherited SVG colors while leaving existing wrappers and page backgrounds intact.

- [x] **Step 3: Add notification icon regression coverage**

In `src/pages/SettingsPage.test.tsx`, assert:

```tsx
expect(screen.getByRole('button', { name: 'Notifications' }).querySelector('svg.lucide-bell')).not.toBeNull()
```

Run `npm test -- src/pages/SettingsPage.test.tsx src/components/CalendarGlyph.test.tsx`; expected: PASS with the notification icon and calendar icon still rendered.

- [x] **Step 4: Run the production build**

Run: `npm run build`
Expected: PASS with all SVG class selectors and stylesheet imports accepted.

### Task 5: Verify cross-theme and responsive rendering

- [x] **Step 1: Run all automated tests**

Run: `npm test`
Expected: all Vitest tests pass.

- [x] **Step 2: Run a production build**

Run: `npm run build`
Expected: TypeScript and Vite finish without errors.

- [x] **Step 3: Inspect actual glyph colors and layout**

Start the app with `npm run dev -- --host 127.0.0.1`. Inspect representative dashboard and settings screens at desktop (`1365×768`) and mobile (`390×844`) widths, in light and dark themes. Confirm `.notification-button svg.lucide-bell` has yellow/amber fill and a contrasting stroke; the Notifications settings category icon is also colored; calendar hooks, separator, and six dates are visible; and no new icon background/tile has appeared. Confirm icons retain their names, size, hit targets, and keyboard focus behavior.

No commit step is included: the current workspace has no `.git` repository.
