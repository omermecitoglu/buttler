# Design Guidelines

> **UI Kit:** [`@omer-x/tailwind-ui-kit`](https://github.com/omermecitoglu/tailwind-ui-kit) (alpha)
> **Styling engine:** Tailwind CSS v4

---

## Setup

### CSS Entry Point

```css
/* src/app/globals.css */
@import "tailwindcss";

@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

The dark mode variant is **data-attribute driven** — toggle `data-theme="dark"` on `<body>` (or any ancestor) to activate dark styles across the entire subtree.

### Required Dependencies

```bash
npm install tailwindcss @omer-x/tailwind-ui-kit@alpha @base-ui/react @omer-x/next-form-actions@alpha zod cn
```

> [!IMPORTANT]
> `@omer-x/tailwind-ui-kit@alpha` has these **peer dependencies** that must be installed separately:
> `@base-ui/react ^1`, `@omer-x/next-form-actions ^2.0.0-alpha.1`, `react ^19`, `react-dom ^19`, `tailwindcss ^4`, `zod ^4`
>
> The app never imports `@base-ui/react` itself: every part has a kit replacement (`BaseDialog`, `BaseDrawer`, `BaseToast`, `BaseTooltip`, …).

---

## Color System & Component Architecture

### 1. Neutral Colors: Exclusively Tailwind `slate`
- Tailwind's `slate` scale (`slate-50` through `slate-950`) is the **single source of truth** for all neutral elements: backgrounds, card surfaces, borders, text, placeholders, and disabled states.
- Never use Tailwind's `gray`, `zinc`, `neutral`, or `stone` palettes, and avoid arbitrary grey hex values.
- Build clear visual depth and hierarchy using intentional `slate` steps (e.g. `bg-slate-950` page canvas, `bg-slate-900` elevated cards, `border-slate-800` borders, `text-slate-100` headings, `text-slate-400` muted labels).

### 2. Component Wrapping in `/components/ui/`
- `@omer-x/tailwind-ui-kit` provides structural sizing, layout, and interaction logic without built-in colors.
- Always wrap ui-kit primitives inside `src/components/ui/` (e.g. `Button`, `Input`, `Form`) and apply Tailwind styles directly onto them.
- Do not add custom color rules to `tailwind.config` or `globals.css`—apply classes directly on components.
- **No barrel exports**: Do not create `index.ts` re-export files in `components/ui`. Always use direct, explicit file imports (e.g. `import Button from "~/components/ui/button"`) to avoid bundler issues.
- **Default exports only**: Use single default exports (`export default Component;`) for UI components, avoiding dual named exports.
- **Component Naming & Location**: Component names are always PascalCase, including the file names (e.g. `GitHubSourcePicker.tsx`). Never put components directly in the root of `src/components/` or inside route folders in `src/app/`. Organize components by purpose in subdirectories: `src/components/{purpose}/{ComponentName}.tsx` (e.g. `src/components/services/GitHubSourcePicker.tsx`). Primitives remain in `src/components/ui/`.

### Shared Components

Use these instead of styling an element again, so the same thing looks the same everywhere:

| File in `src/components/ui/` | Use it for |
|---|---|
| `button.tsx`, `submit-button.tsx` | Buttons. Pass the icon with `icon` and a running action with `pending`, and keep the gaps of the kit |
| `remove-button.tsx` | The trash button of a row in a form |
| `input.tsx`, `textarea.tsx`, `select.tsx`, `file-input.tsx` | Fields. Fields and buttons of the same `size` have the same height |
| `checkbox.tsx` | A checkbox with its `label` and `description`. It's a native one, because `BaseCheckbox` also submits a value while it's unchecked |
| `alert.tsx` | Error, warning and success boxes |
| `modal.tsx` | Every dialog, with its title, close button and backdrop |
| `card.tsx` | The sections of a page |
| `linkStyles.ts` | `textLinkClass` in a text, `navLinkClass` for a link with an icon, `titleLinkClass` for the name of an item |

- A link that looks like a button is `<Button render={<Link href="…" />} nativeButton={false}>`, never a `Button` inside a `Link`.
- A box inside a card or a modal is `rounded-lg border border-slate-800 bg-slate-950/50 p-4`.
- The sections of a page are `gap-6` apart.

### 3. Purposeful Color Scales (Refactoring UI Principles)
- Base primary brand colors and semantic accents (success, warning, danger, info) on cohesive 100–900 scales.
- Prioritize visual hierarchy, perceptual color balance, and WCAG accessibility contrast across normal, hover, active, focus-visible, and disabled states.

---

## Theming

- Dark mode is toggled via `data-theme="dark"` on `<body>` (set at the root layout level).
- Use `dark:` prefix on Tailwind classes for dark-mode overrides anywhere in the tree.
- Do **not** use `prefers-color-scheme` media queries; always use the `data-theme` attribute.

---

## Utility: `cn()`

All components use `cn()` from the [`cn`](https://www.npmjs.com/package/cn) package to safely compose class names and handle conflicts (#56).

```ts
import { cn } from "cn";

// Merge conditional classes with safe Tailwind deduplication
cn("px-4 py-2", isActive && "bg-blue-500", className);
```

---

## Available Components

All components are imported from their named sub-path exports.

### `@omer-x/tailwind-ui-kit/button`

| Component | Description |
|---|---|
| `BaseButton` | Accessible, styleable button with ripple effect, pending state, and 4 sizes. |

**Props:**

| Prop | Type | Default | Description |
|---|---|---|---|
| `size` | `"lg" \| "md" \| "sm" \| "xs"` | `"md"` | Controls height, padding, and font size |
| `pending` | `boolean` | `false` | Shows the `spinner`, blocks clicks and keeps focus. A submit button is also pending while its form submits |
| `spinner` | `ReactNode` | — | Shown while pending. `Button` (`src/components/ui/button.tsx`) passes Font Awesome's spinner |
| `icon` | `ReactNode` | — | Leading icon, replaced by the `spinner` while pending. Without `children` the button is square and needs an `aria-label` |
| `disabled` | `boolean` | — | Disables the button |
| `focusableWhenDisabled` | `boolean` | — | Keeps focus ring while disabled |
| `className` | `string` | — | Fully controls colors, borders, etc. |

> [!NOTE]
> `BaseButton` does **not** ship default colors — you must supply them via `className`. This keeps theming fully in your control. See example below.

**Example:**

```tsx
import { BaseButton } from "@omer-x/tailwind-ui-kit/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSave } from "@fortawesome/free-solid-svg-icons/faSave";

const btnClass = cn([
  "bg-slate-200 text-slate-900 border border-slate-300",
  "hover:bg-slate-300",
  "focus-visible:outline-slate-500",
  "disabled:bg-slate-100 disabled:text-slate-400",
]);

<BaseButton size="md" className={btnClass}>Save</BaseButton>
<BaseButton size="sm" pending className={btnClass}>Saving…</BaseButton>
<BaseButton type="submit" size="lg" icon={<FontAwesomeIcon icon={faSave} />} className={btnClass}>
  Submit
</BaseButton>
```

**Size reference:**

| Size | Height | Padding | Font |
|---|---|---|---|
| `lg` | `h-12` | `px-5` | `text-base` |
| `md` | `h-9` | `px-4` | `text-sm` |
| `sm` | `h-8` | `px-3` | `text-sm` |
| `xs` | `h-7` | `px-2` | `text-xs` |

The heights are the same as those of `BaseInput`, so a button lines up with an input of the same size.

---

### `@omer-x/tailwind-ui-kit/form`

| Component | Description |
|---|---|
| `BaseForm` | Server-action-driven form with built-in `useActionState`, dirty-field detection, and error routing. |
| `BaseFormField` | Zod-schema-aware field (label + input + client & server-side errors). |
| `BaseInput` | Standalone input with 4 sizes (no label/error — compose manually). |
| `BaseSwitch` | Accessible toggle switch with label. |

**`BaseForm` props:**

| Prop | Type | Description |
|---|---|---|
| `action` | `FormAction<Data>` | A `defineFormAction` action of `@omer-x/next-form-actions` v2 (see `ai/forms.md`) |
| `formatMessage` | `(code, params) => string` | Turns error codes into texts. `Form` builds it from its `messages` map |
| `onResult` | `(result) => void` | Called once per completed submission, never on mount |
| `resetOnSuccess` | `boolean` | Resets the fields after a successful submission. Forms are never reset otherwise |
| `defaultValues` / `onlyDirty` | | Only submits the fields that changed from `defaultValues` |

Form-level messages are rendered with `useFormMessages()`. `Form` shows them at its top, plus its own `successMessage`.

**`BaseFormField` props:**

| Prop | Type | Description |
|---|---|---|
| `schema` | `ZodType` | Zod schema for the field — drives HTML constraints, which are checked in the browser |
| `name` | `string` | Form field name, also links the field errors |
| `label` | `string` | Optional label text |
| `control` | render prop | Custom input renderer (replaces default `<input>`) |

**Example:**

```tsx
import { BaseForm, BaseFormField, BaseInput } from "@omer-x/tailwind-ui-kit/form";
import { z } from "zod";

const schema = z.object({ email: z.string().email() });

<BaseForm action={myServerAction}>
  <BaseFormField
    schema={schema.shape.email}
    name="email"
    label="Email address"
    control={<BaseInput size="md" className="border rounded-md w-full" />}
  />
</BaseForm>
```

---

### `@omer-x/tailwind-ui-kit/dialog`

| Component | Description |
|---|---|
| `BaseDialog` | `Root`, `Trigger`, `Popup`, `Title`, `Description`, `Close`. `Popup` brings its portal and backdrop (style it with `renderBackdrop`) and is centered with scale and fade transitions |
| `BaseDrawer` | A panel that slides in from an edge (`swipeDirection`). The mobile menu (`MobileHeader`) is one |

> [!TIP]
> `Modal` (`src/components/ui/modal.tsx`) wraps `BaseDialog`. The kit's backdrop has its own color and opacity, so a background color on `renderBackdrop` would be faded twice.

### `@omer-x/tailwind-ui-kit/feedback` and `/overlay`

| Component | Description |
|---|---|
| `BaseToast`, `useToast` | Toasts. `ToastProvider` (`src/components/ui/toast.tsx`) renders the viewport, `useToast()` adds them |
| `BaseTooltip` | Tooltips. `Tooltip` (`src/components/ui/tooltip.tsx`) wraps it |

---

### `@omer-x/tailwind-ui-kit/table`

| Component | Description |
|---|---|
| `Tdx` | A `<td>` that truncates long text safely using CSS table-layout tricks. |

**Example:**

```tsx
import { Tdx } from "@omer-x/tailwind-ui-kit/table";

<table>
  <tbody>
    <tr>
      <Tdx className="max-w-xs">Very long text that truncates cleanly</Tdx>
    </tr>
  </tbody>
</table>
```

---

### `@omer-x/tailwind-ui-kit/page`

| Component | Description |
|---|---|
| `Pagination` | Smart pagination bar with ellipsis logic, using render-prop buttons/links. |

**Props:**

| Prop | Type | Description |
|---|---|---|
| `totalItems` | `number` | Total record count |
| `itemsPerPage` | `number` | Records per page |
| `currentPage` | `number` | Active page (1-indexed) |
| `queryParams` | `Record<string, unknown>` | Existing query params to preserve in page links |
| `renderButton` | render prop | Style the disabled/active page buttons |
| `renderLink` | render prop | Style the navigable page links |

---

### `@omer-x/tailwind-ui-kit/layout`

| Component | Description |
|---|---|
| `Container` | `<div className="container mx-auto px-3">` wrapper. |

---

## App Shell Layout

The base layout (`src/app/[locale]/(base)/layout.tsx`) establishes the shell from the components in `src/components/layout/`:

```
Wide screens (lg and up)             Narrow screens
┌────────────┬─────────────────────┐ ┌─────────────────────┐
│ Brand      │                     │ │ Brand          Menu │ MobileHeader (h-14, sticky)
│ MainNav    │  <main>             │ ├─────────────────────┤
│            │  (max-w-7xl inside) │ │  <main>             │
│ User   [→] │                     │ │                     │
└────────────┴─────────────────────┘ └─────────────────────┘
 Sidebar (w-60, sticky)
```

- The document scrolls, not `<main>`. The sidebar and the mobile header are sticky.
- There is no desktop header. Pages render their own title and actions.
- Navigation items are listed in `MainNav`, which is shared by the sidebar and the mobile drawer. Its `adminItems` are only shown to the admin. An item is active on its own page and on the pages below it.
- `CurrentUser` shows the GitHub account of the session. It reads cookies, so the layout streams it in a `<Suspense>` boundary and passes it to the sidebar and the mobile drawer.
- Dark mode is activated by default via `data-theme="dark"` on `<body>`. `scheme-dark` on `<html>` covers scrollbars and native controls.
- `MainNav` reads the pathname, which is not known while prerendering dynamic routes. It has its own `<Suspense>` boundary, and other components that call `usePathname` need one too.

## Home Page

`/` only shows a graph of the services and their links (`src/components/home/ServiceGraph.tsx`):

- The nodes are the services and nginx. The other system services are left out.
- The lines are the links, and nginx is connected to the services that have a domain.
- The layout is computed on the server with `d3-force` (`src/core/service-graph.ts`). It starts from the same positions every time, so it only changes with the data.
- A node is dragged by its circle, within the view. Its name is the link to its service, underlined on hover. The lines aren't interactive.
- The moved positions are saved in the local storage (`service-graph-positions`, with `src/hooks/useLocalStorage.ts`) when a drag ends. The other nodes keep the layout of the server, and a saved position is kept in the view when the data changes it.
- `getServiceGraph()` is cached. The actions that add or remove services, links or domains update its tag.

## Service Page

`/services/[id]` is the only place where a service is managed, the cards of the list only show it. Each tab is a page under the same layout, which renders the name, the status, the power buttons and the tabs:

- **Info** (`/services/[id]`): everything about the service. Each editable section has its own edit button, whose modal only saves that section. The name is edited next to the title.
- **Builds** (`/services/[id]/builds`)
- **Logs** (`/services/[id]/logs`)
- **Settings** (`/services/[id]/settings`): only for the admin, has the domains and the deletion.

Power and deploy actions report through toasts. `ToastProvider` (`src/components/ui/toast.tsx`) is mounted in the base layout, use `useToast()` from `@omer-x/tailwind-ui-kit/feedback` below it.

The layout is not rendered again while switching between the tabs, and its `notFound()` is handled by `services/not-found.tsx`.
