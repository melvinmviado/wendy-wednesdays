# B0: shared primitives and tokens

Batch B0 of the UI audit plan (`../SUMMARY.md`). New code imports from `@/components/ui/*`. The old style exports still work and now derive from `buttonClass`.

## Primitives

| Import | API | Example |
|---|---|---|
| `ui/Button` | `Button` (`variant` primary / secondary (default) / quiet / danger, `size` sm 32 px / md 44 px (default) / lg 48 px, `block`, `busy`). `buttonClass({ variant, size, block, className })` for links | `<Button variant="primary" busy={saving} type="submit">Save</Button>`, `<Link className={buttonClass({ variant: 'primary' })}>` |
| `ui/IconButton` | `label` (required, becomes aria-label), `icon` (Lucide), `tone` quiet / secondary / danger; 44 x 44. `iconButtonClass()` | `<IconButton label="Close" icon={X} onClick={close} />` |
| `ui/Field` | `Field({ label, hint?, error?, children })` sets id, `aria-describedby`, `aria-invalid` on its single control. `inputClass`, `selectClass`, `textareaClass` (line-strong border, red when invalid) | `<Field label="Name" error={err}><input className={inputClass} value={v} onChange={…} /></Field>` |
| `ui/Alert` | `tone` error / warning / info / success, `title?`, children, `onRetry?` (44 px "Try again"), `retryLabel?`. Error = `role="alert"`, the others `role="status"` | `<Alert tone="error" title="Couldn't load the board" onRetry={reload}>{msg}</Alert>` |
| `ui/LoadingState` | `LoadingState({ label?, boxed? })` (`role="status"`), `Spinner({ className? })` (motion-safe, aria-hidden) | `<LoadingState label="Loading teams…" boxed />` |
| `ui/EmptyState` | `title`, children, `icon?`, `action?` | `<EmptyState icon={Users} title="No teams yet" />` |
| `ui/Tabs` | Controlled `Tabs({ label, items: [{ value, label, icon? }], value, onChange, children })`; children go in the tabpanel. `useTabs({ values, value, onChange })` returns `listProps`, `getTabProps(v)`, `panelProps` when the list and panel sit apart. Roving tabIndex, Arrow Left/Right (wrap), Home, End, automatic activation | `<Tabs label="Sections" items={tabs} value={view} onChange={setView}>{panel}</Tabs>` |
| `ui/ConfirmDialog` | `open, title, body?, confirmLabel?, cancelLabel?, tone` primary / danger, `onConfirm` (may be async; return `false` or throw to keep it open with the error shown inline; on success the caller closes it), `onCancel` | `<ConfirmDialog open={asking} title="Delete Ada?" tone="danger" confirmLabel="Delete" onConfirm={del} onCancel={close} />` |
| `ui/useConfirm` | `const { confirm, dialog } = useConfirm()`; `await confirm({ title, body?, confirmLabel?, tone?, action? })` resolves true / false; render `{dialog}`. `action` runs behind a busy button, and the promise resolves true only once it succeeds | `if (!(await confirm({ title: 'Reset courts?', tone: 'danger', confirmLabel: 'Reset' }))) return` |
| `hooks/useDocumentTitle` | `useDocumentTitle(title)` sets `document.title` and restores the old one on unmount. No page calls it yet | `useDocumentTitle(`${title} · Admin · Wendy Wednesdays`)` |
| `hooks/useDialogBehavior` | 4th argument `{ returnFocusRef?, initialFocusRef? }`. `returnFocusRef` is used when the element focused on open is gone, or was `<body>` (A11Y-05) | `useDialogBehavior(open, panelRef, close, { returnFocusRef: menuButtonRef })` |
| `hooks/useBackdropClose` | `useBackdropClose(onClose, enabled?)`: spread on a backdrop. Closes only when the press started and ended on it | `<div className="fixed inset-0" {...useBackdropClose(close)}>` |
| `admin/ModalShell` | Same path and exports. New props: `closeOnBackdrop` (default true), `returnFocusRef`, `initialFocusRef`. The title labels the dialog. 44 px Close. New `modalBtnPrimary`; `modalBtnQuiet` = secondary; `modalBtnDanger` = danger | `<ModalShell title="Rename" onClose={close} closeOnBackdrop={false}>` |

**Overrides (review fix RV-S-02):** Tailwind orders its CSS by property, not by class order, so `className="px-3"` next to the base `px-4` used to lose. `buttonClass` now drops the base class of the same group, per variant prefix, for display, background, horizontal padding (`px-*`, `p-*`), radius, font weight, `min-h-*` and text size. Other same-property overrides (text or border colour) still don't win: add a variant instead. To hide a button below a width, use `max-sm:hidden`.

`appStyles` (`btn`, `btnQuiet`, `btnBrand`), `modalBtn*` and `authBtn*` are 44 px now and use the brand-strong hover. `weekly/styles` keeps its geometry and gets the new hover, and `btnGhost` gets `min-h-11`.

## Tokens (measured with the WCAG formula)

| Token | Value | Ratios |
|---|---|---|
| `line-strong` (form-control borders) | `#7d706e` | 4.15 on ground, 3.84 on surface, 3.41 on raised, 3.44 on brand-soft |
| `brand-strong` (primary hover fill) | `#b91c1c` | brand-ink on it 6.09 (it was 3.27 on brand-hover). ink on it 5.83 |
| `warn` (semantic warning) | `#fbbf24` | 11.83 on ground, 10.95 on surface. On `warn/10` over surface: ink 13.55, warn 9.00 |
| `ok` (success, reused) | `#34d399` | 9.51 on surface. On `ok/10`: ink 13.93, ok 8.04 |
| Danger button | border `brand-hover`, fill `brand-soft`, `ink` text | text 14.76, border 5.25 on surface, hover brand-ink on brand-strong 6.09 |
| Focus ring | `ink` everywhere (the red input ring is gone) | 17.80 on ground, 16.47 on surface, 4.35 against a brand fill |

`brand-hover` is unchanged: it stays the light red for text and icons. The print overrides cover the two new fill tokens.

## Toasts and undo

- The timers live in `<Toasts>`. A toast pauses while hovered or while focus is inside it, and resumes with what was left (at least 1.5 s). Error toasts stay until dismissed. Dismiss is a 44 px `IconButton`.
- There are two always-mounted live regions (polite for successes, assertive for errors), with no roles inside them.
- `placement="bottom"` (admin) drops the RSVP-dock offset and keeps the safe-area inset. `dock` is the default (home).
- **Undo can't outlive the send.** An action carries `expiresAt`, which defaults to push time + `durationMs`. That matches every caller today: the RSVP cancel and team withdraw (5 s, `UNDO_MS`) and the court editor (8 s). At `expiresAt` the toast removes itself, even while paused. Nothing changed about when the server is called.
- If `action.onClick` returns `false`, the toast reads "Too late to undo: that was already sent." instead of closing silently. `RsvpDock` and `FixedPairingView` still pass `() => void undo()`. **B5b / B5a: pass `onClick: undo`** (it returns false after an early send, e.g. when the page was hidden).
- When a toast that holds focus goes away, focus returns to where it came from, if that element still exists.

## Migration rules for later batches

1. Replace `window.confirm` with `useConfirm` (`await confirm({...})`), and inline or hand-built confirms with `ConfirmDialog`.
2. Use `variant="danger"` / `modalBtnDanger` only for destructive actions: delete, remove, archive, unlink, reject, unpublish, replace. Save, Add, Approve and navigation use primary.
3. Never use `hover:bg-brand-hover` on a filled button: use `Button` or `hover:bg-brand-strong`.
4. New inputs use `Field` + `inputClass` / `selectClass`. Don't add `focus-visible:outline-*` colours: `base.css` owns the ring.
5. Error banners: `Alert tone="error" onRetry`. Gold notices: `Alert tone="warning"`. Spinner lines: `LoadingState`. Dashed "nothing here": `EmptyState`.
6. Icon-only buttons: `IconButton` (44 px, required label).
7. Dialogs: `ModalShell`, or `useDialogBehavior` + `useBackdropClose`. Pass `closeOnBackdrop={false}` when the dialog holds typed input, and `returnFocusRef` when it opens from a menu.
8. Admin pages: `<Toasts placement="bottom">` (already wired in `AdminLayout`).
9. Tabs: `Tabs` / `useTabs`. Week and night pickers that aren't real tabs use `aria-pressed` buttons (A11Y-07).

Class-name swaps made in feature files:
- To primary: Rename, Set role, Profile save, claim Approve, `BreakSaveConfirm`'s Save, "See the teams".
- To danger: Archive and Delete.
- Kept as danger: Replace board, Regenerate, Unlink, Withdraw team.
- Left for their batches: the inline `bg-brand` strings elsewhere (for example `AdminRemoveButton`).
