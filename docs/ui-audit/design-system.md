# UI audit: design system

Written 2026-12-17 from the code at `a66f7c4` (main). Read-only audit of `src/`; counts come from grep and a small
class-string script over the non-test `.tsx` files. Line numbers point at the opening tag or the class string.

Tokens live in `src/tokens.css` (`@theme`), `src/index.css` (print overrides) and `src/base.css` (global element rules).
Shared class strings: `src/components/appStyles.ts`. There is no component library, so every primitive below is a
copy-pasted Tailwind string.

## 1. Inventory of de-facto primitives

### Buttons

- **171 `<button>` elements, about 91 distinct class recipes.** 61 buttons in 46 files use no named constant at all.
  The rest use one of **four parallel "shared" button systems** plus **14 file-local button constants**:

| Source | Exports | Base height | Users |
|---|---|---|---|
| `components/appStyles.ts:2-5` | `btn`, `btnQuiet`, `btnBrand` | `min-h-10` | 8 files (AppNav, LeaderboardToolbar, HolidayBreakBanner, TeamRegisterForm, RegisteredTeamCard, PairNightsPanel, PairNightForm, AdminAddPairTeamForm) |
| `components/admin/ModalShell.tsx:44-47` | `modalBtn`, `modalBtnQuiet`, `modalBtnDanger` | `min-h-10` | 13 files, including non-admin ones (ProfileDialog, AvatarEditor, PairRegistrationButton, RegisteredTeamCard, BoardHeader, BreakSaveConfirm) |
| `components/auth/authStyles.ts:4-8` | `authBtnBrand`, `authBtnQuiet` (`w-full`) | `min-h-11` | auth forms, ClaimSection, DemoModeNotice |
| `components/weekly/styles.ts:1-4` | `btnBase`, `btnGhost`, `btnPrimary` | none (`py-2` / `py-3`) | CourtsPanel, EntryBoard, RosterPanel, WeeklyEntryScreen |

  `appStyles.btn` and `modalBtn` differ only by `motion-safe:active:scale-[0.97] shrink-0`. `PhotoCropModal.tsx:17`
  re-declares `modalBtn` verbatim, and `WeekPhoto.tsx:14` re-declares `modalBtnQuiet` verbatim.
- File-local button constants: `quiet` in `EventSettingsPanel.tsx:15`, `ShareTools.tsx:6`, `BoardHeader.tsx:17`,
  `SelectionBar.tsx:5`; `strong` `BoardHeader.tsx:19`; `btn` in `PhotoCropModal.tsx:17`, `WeekPhoto.tsx:14`,
  `AdminRemoveButton.tsx:13`, `AdminRenameGuestButton.tsx:17`, `RsvpConfirmPanel.tsx:18`; `openBtn` `RsvpAdminTools.tsx:16`;
  `join`/`cancelBtn`/`summary` `RsvpBar.tsx:18-24`; `retryBtn` `RosterGate.tsx:12` and `CourtBoardEditor.tsx:26` (the
  two `retryBtn`s look different).
- Files that hand-roll the most raw button classes: `WeeklyEntryScreen.tsx` (4), `PlayerList.tsx` (3),
  `PlayerStatsDialog.tsx` (3), `WhosPlayingSheet.tsx` (3), `weekly/RosterPanel.tsx` (3), `EventSettingsPanel.tsx`,
  `Toasts.tsx`, `AdminAddGuestForm.tsx`, `SaveResultModal.tsx` (2 each), and 37 more files with one each.
- "Try again" alone has five looks: an outlined `min-h-11 px-3` (AdminSetupPage:35, PublicCourtBoard:61,
  CourtAssignmentsSettings:51), an outlined `min-h-11 px-4 text-ink` (AdminRsvpList:57, AdminPairTeams:69,
  WhosPlayingSheet:138), an outlined `min-h-9` (PlayerList:47, 55), an underlined text link with no height
  (StandingsStatus:31, WeeklyResultsScreen:67, FixedPairingView:114, PairNightsPanel:76, CourtBoardEditor:86,
  WeeklyEntryScreen:127, ClaimSection:44), and a filled `rounded-xl` brand button with no height (PlayerStatsDialog:106).

### Inputs, selects and textareas

- 22 text-like controls use 14+ class recipes. Six file-local field constants: `TeamRegisterForm.tsx:28`,
  `AdminAddPlayerPicker.tsx:21`, `RsvpIdentityPicker.tsx:15`, `CourtRangeForm.tsx:17`, `PairNightForm.tsx:22`,
  `weekly/RosterPanel.tsx:37`, plus `authField` (`authStyles.ts:1`).
- Two real field components already exist and solve label, icon and error wiring the same way: `auth/AuthField.tsx`
  and `admin/DateTimeField.tsx`. Everything else wires `<label>` and errors by hand. `aria-invalid` appears in 9 files.
- The background is either `bg-ground` (most) or `bg-surface` (AddPlayerForm:33, PlayerList:24, LeaderboardToolbar:21,
  PublicCourtBoard:73, RosterPanel:37). The height is `min-h-11`, `min-h-10` (DeletePlayerDialog:83,
  RenamePlayerModal:56, LeaderboardToolbar:21) or `py-3` (RosterPanel:37).

### Cards and panels

- About 40 containers use `border border-line bg-surface`. Admin settings panels are `rounded-xl p-4 sm:p-6`
  (EventSettingsPanel:39, CourtRangeForm:51, CourtAssignmentsSettings:67, GenerateBoardSection:56). Public pair cards
  are `rounded-2xl p-5` (PairNightHeader:26, TeamRegisterForm:27, RegisteredTeamCard:40, FixedPairingView:121). The
  court board uses `rounded-2xl p-4` (PublicCourtBoard:91, 111, ShareTools:13). Rules uses `rounded-xl p-5`
  (RulesSection:68). There is no `Card`.
- Radius totals: `rounded-lg` 92, `rounded-xl` 70, `rounded-full` 38, `rounded-2xl` 20, `rounded-md` 8, bare `rounded` 4.

### Badges and pills

- About 13 inline pill recipes (PairNightsPanel:26, PlayerList:77, PublicCourtCard:44, 46, BoardHeader:24, 28,
  CourtCard:34, PairTeamList:33, RsvpGroup:11, CourtsPanel:98, AdminDashboard:24, AdminPlayersPage:32, AdminLayout:48),
  plus three components: `RoleBadge`, `RankBadge`, and `StateBadge` (exported from `BoardHeader.tsx:22`, used only there).

### Dialogs and sheets

| Kind | Implementation | Behaviour (Esc, focus trap, scroll lock, focus restore) |
|---|---|---|
| Centred dialog | `admin/ModalShell` (12 users: Archive, Delete, Rename, SetRole, GenerateBoard, AuthModal, ProfileDialog, SeatPicker, BoardHeader, PairRegistrationButton, RegisteredTeamCard, BreakSaveConfirm) | yes, through `useDialogBehavior` |
| Bottom sheet / dialog | `PlayerStatsDialog` (view) + `PlayerStatsModal` (behaviour) | yes |
| Bottom sheet / dialog | `rsvp/WhosPlayingSheet` (own markup) | yes |
| Bottom sheet / dialog | `weekly/HelpModal` (own markup) | Esc only, focuses its close button |
| Side drawer | `courts/ActivityDrawer` | yes |
| Centred dialog | `results/PhotoCropModal` | Esc only |
| Centred dialog | `SaveResultModal` | Esc only, no labelled title |
| In-place confirm | `rsvp/AdminRemoveButton`, `EventSettingsPanel:82-94`, `rsvp/RsvpConfirmPanel` (`role="alertdialog"`) | n/a |
| Menus | `admin/PlayerActionsMenu`, `auth/UserMenu` | each has its own Esc, outside-click and arrow-key code |

`PlayerStatsDialog` vs `PlayerStatsModal` is **not** a duplicate. The modal owns data, the exit animation and
`useDialogBehavior`; the dialog renders. The names don't say which is which, though.

### Toasts

One `admin/Toasts` component and one `useToasts` hook, with **two hosts**: `App.tsx:138` and `AdminLayout.tsx:66`.
They are never mounted together (different routes), so this is fine. The component sits under `admin/` even though
the public home page uses it.

### Alerts and error banners

- The banner recipe `flex items-start gap-3 rounded-xl border border-brand bg-brand-soft p-4 text-sm text-ink` + an icon
  + text + "Try again" is pasted **11 times**: AdminSetupPage:29, CourtAssignmentsSettings:45, PairNightsPanel:73,
  RosterGate:22, PublicCourtBoard:58, CourtBoardEditor:49, StandingsStatus:23, FixedPairingView:111,
  WeeklyResultsScreen:59, WeeklyEntryScreen:123 (`rounded-lg p-3.5 text-base`), EventSettingsPanel:84 (`rounded-lg`).
- Other error looks: a left-rule block (`AuthModal.tsx:83`), a local `Box` (`ClaimSection.tsx:13`, 42), centred
  muted blocks (AdminPairTeams:67, AdminRsvpList:55, WhosPlayingSheet:136, PlayerStatsDialog:100), and about 15 bare
  `text-sm text-brand-hover` lines.
- Warning notices reuse the medal colour `gold`: RosterGate:36, PairNightNotice:11, WeeklyEntryScreen:108,
  DateTimeField:46, CourtsPanel:43, HolidayBreakBanner:20.
- Error icons are mixed: `AlertTriangle` (13 files), `TriangleAlert` (3, same glyph under another name) and
  `AlertCircle` (7).

### Loading states

42 files import `Loader2`. About 20 hand-written "spinner + Loading…" lines vary in colour (`text-muted` or
`text-ink-soft`), alignment, padding (none, `py-6`, `py-8`, `py-12`) and ellipsis (`...` in ClaimRequestsPanel:28 and
PlayerStatsDialog:97, `…` everywhere else). `AppRoutes.tsx:25` (`PageLoading`) has no spinner. Weekly entry spins
`RefreshCw` without `motion-safe:` (CourtsPanel:65, EntryBoard:36).

### Empty states

There are about 18 empty messages. `StandingsStatus.tsx:13` (`box`) and `WeeklyResultsScreen.tsx:36` (`message`) are
the same string. The others are dashed boxes (PairTeamList:21, CourtsPanel:69, RosterPanel:83), solid boxes
(PlayerList:64, PublicCourtBoard:91), or bare centred text with `py-6` or `py-8` (AdminRsvpList:60, AdminPairTeams:74,
WhosPlayingSheet:141).

### Confirm dialogs

- **ModalShell confirms** each lay out their own footer: ArchivePlayerDialog:27-35, DeletePlayerDialog:87-96
  (type the name to confirm), BreakSaveConfirm:27-34, GenerateBoardSection:75-93, BoardHeader:102-116,
  RegisteredTeamCard:82-90, and ClaimRequestsPanel:87 (unlink, in place).
- **In-place confirms**: AdminRemoveButton:60-73 and EventSettingsPanel:82-94.
- **Native `window.confirm`** (unstyled, blocks the thread, can't be themed or tested in the same way): `App.tsx:47`
  (reset demo data), `hooks/useCourtBoard.ts:68`, `:130`, `hooks/useWeeklyEntry.ts:135`, `:145`, `:150`.

## 2. Duplicate and near-duplicate code

| What | Where |
|---|---|
| Button bases (4 shared systems + 14 local) | See section 1. `PhotoCropModal.tsx:17` = `modalBtn`; `WeekPhoto.tsx:14` = `modalBtnQuiet`; four `quiet` constants |
| `modalBtnDanger` written out by hand | `ArchivePlayerDialog.tsx:31`, `DeletePlayerDialog.tsx:91`, `ClaimRequestsPanel.tsx:57` write `${modalBtn} bg-brand text-brand-ink hover:bg-brand-hover` |
| Focus ring constant | `const focus` in `courts/BoardSeat.tsx:7` and `pages/admin/AdminLayout.tsx:13`. The same string is written inline in 11 more files, see DS-12 |
| Bottom-sheet shell | `PlayerStatsDialog.tsx:50-68`, `WhosPlayingSheet.tsx:85-94`, `HelpModal.tsx:55-61` |
| Top nav bar | `RulesPage.tsx:35-46` and `PublicCourtBoard.tsx:34-45` are the same block; `AppNav.tsx:19` and `AdminLayout.tsx:43-52` are variants |
| Empty-box class | `StandingsStatus.tsx:13` = `WeeklyResultsScreen.tsx:36` |
| Field components | `AuthField` and `DateTimeField` do the same label + icon + `aria-describedby` error wiring |
| Popover menus | `PlayerActionsMenu.tsx` (128 lines) and `UserMenu.tsx` (102 lines) each have their own Escape, `mousedown` outside-click and arrow-key code |
| Dead component | `components/Podium.tsx` (91 lines, 59 raw-palette classes, never imported; `PodiumPairs` replaced it) |

Logic duplicates such as the two wall-clock conversions are out of scope here.

## 3. Hard-coded colours, spacing, radii and sizes

- **Raw Tailwind palette** (outside the dead `Podium.tsx`):
  - `SaveResultModal.tsx` has 16 (zinc-950/900/700/300, red-700/600/500/400/200, white, black/70).
  - `WebsiteLogo.tsx:45, 57` has 9 (red-600/800/950, black, white).
  - `TvCourtBoard.tsx` has 9 (`bg-black text-white`, on purpose for the TV, but they skip the print and theme tokens).
  - `App.tsx:130-132` has 3 (medal legend `amber-400`, `slate-300`, `amber-600`).
  - One each in `HelpModal.tsx:55` and `LazyPhotoCropModal.tsx:12` (`bg-black/70` backdrops; every other overlay uses
    `bg-ground/90`), and `PublicCourtCard.tsx:46` (`print:border-black`, fine).
- **Hex**: only `GoogleButton.tsx:10-13` (Google brand marks, correct) and `QrCode.tsx:33-34` (black on white for
  scanning, correct).
- **Inline `style`**: three, all dynamic and fine (PlayerActionsMenu:102 position, Avatar:47 font size,
  PairNightHeader:54 meter width).
- **Arbitrary sizes**: `text-[10px]` (RankMovement, WebsiteLogo, SeasonSparkline) and `text-[11px]` (SeasonSparkline
  SVG labels) are below 12 px. The magic sticky offsets are `top-[60px]` (CourtsPanel:43) and `lg:top-[76px]`
  (EntryBoard:20). `top-14` (RulesPage:48, YourCourtBanner:10) depends on the nav's `h-14`.
- **Radii for the same role**: notices use `rounded-xl p-4`, `rounded-lg p-3.5` or `rounded-2xl p-5`. Retry buttons
  use `rounded-lg` or `rounded-xl`. Cards use `rounded-xl` (admin) or `rounded-2xl` (public). Dialog buttons use
  `rounded-lg` (ModalShell) or `rounded-xl` (SaveResultModal).
- **Headings for the same level**:
  - Home tab titles: Leaderboard is an `h1` at `text-4xl sm:text-5xl` (SeasonHeader:20), Results an `h2` at
    `text-3xl` (WeeklyResultsScreen:54), and Fixed Pairing has no tab title (PairNightHeader:29 is an `h2` at `text-xl`).
  - Dialog titles are `font-bold` (ModalShell:35, ActivityDrawer:54) or `font-black` (WhosPlayingSheet:97,
    PlayerStatsDialog:77, PhotoCropModal:76), and HelpModal:64 and SaveResultModal:54 use `h3`.
  - `SavedSettingsSummary.tsx:12, 24` uses an `h2` at `text-sm`, while the sibling panels' `h2` is `text-lg`.
- **Tap targets**: `min-h-11` 68 times in 42 files; `min-h-10` 14 times in 14 files, including **both shared button
  bases** (`appStyles.btn`, `modalBtn`); `min-h-9` in PlayerList:47, 55. Dialog close buttons are ~32 px
  (ModalShell:28-31), ~36 px (PlayerStatsDialog:83-90) or 44 px (WhosPlayingSheet:107, HelpModal:67). The toast dismiss
  button is ~20 px (Toasts:41-45). Menu items are ~36 px (`PlayerActionsMenu.tsx:14`, `py-2`).

## 4. Dead CSS, tokens and exports

- **Tokens**: every colour token in `tokens.css` is used (from `ink` with 420 uses down to `bronze` with 7). All six
  animation tokens and `--spacing-dock` are used. Nothing is dead.
- **Gaps**: there are no semantic tokens for warning, danger or info, so `gold` and `brand-hover` stand in (see DS-10).
  The print block (`index.css:15-29`) doesn't override `--color-brand-hover`, `--color-ok` or `--color-gold`, so error
  and warning text keeps its screen colour on the printed court board.
- **`base.css` redundancy**: `button:disabled { opacity: .5; cursor: not-allowed }` (line 8) makes the 31
  `disabled:opacity-50` / `disabled:cursor-not-allowed` utilities redundant (they also miss `<a>` and `<input>`).
  `button:active { filter: brightness(.92) }` (line 9) stacks with the 4 `motion-safe:active:scale-[0.97]` uses.
- **`appStyles.ts`**: all three exports are used, but only by 8 files, and its comment ("public pages") is out of date:
  3 admin files import it.
- **Unused exports**: `btnBase` (`weekly/styles.ts:1`, used only inside that file), `StateBadge` (`BoardHeader.tsx:22`,
  used only in the same file). `components/Podium.tsx` is dead. Outside `src/`: `public/vite.svg`.

## 5. Proposed minimal primitive set

All primitives go in a new `src/components/ui/` folder. They are function components with named exports, no new
dependencies, and each stays under ~150 lines. `ModalShell` and `Toasts` move there from `admin/`.

| Primitive | API sketch | Size | Replaces |
|---|---|---|---|
| `Button` | `variant: 'primary' \| 'secondary' \| 'ghost' \| 'danger' \| 'link'`, `size: 'md' (min-h-11) \| 'lg' (min-h-14)`, `block?`, `busy?` (shows Spinner), `as?: 'a' \| Link` via a `buttonClass()` helper | ~70 | `appStyles.ts`, `modalBtn*` in ModalShell, `authBtn*` in authStyles, `weekly/styles.ts`, the 14 local constants in section 1, the ~61 raw buttons, all five "Try again" styles |
| `IconButton` | `label` (required, used as `aria-label`), `icon`, `size: 'md' (44 px)`, `tone` | ~35 | Close buttons in ModalShell:28, PlayerStatsDialog:83, WhosPlayingSheet:107, HelpModal:67, ActivityDrawer, Toasts:41, PasswordField toggle, AdminRenameGuestButton pencil |
| `Field` + `Input` + `Select` + `Textarea` | `Field({ label, hint?, error?, icon?, children })` creates the ids and passes `id`, `aria-invalid`, `aria-describedby` to its child; `Input` and `Select` share one `fieldClass` (`min-h-11 bg-ground text-base`) | ~110 | `AuthField`, `DateTimeField` (keeps its warning line), the six local field constants, and the hand-wired fields in AddPlayerForm, RenamePlayerModal, DeletePlayerDialog, PairNightForm, CourtRangeForm, EventSettingsPanel, PartnerSelect, ClaimSection, LeaderboardToolbar search, PublicCourtBoard search |
| `Card` | `as?`, `tone: 'default' \| 'dashed'`, `padding: 'md' \| 'lg'`, fixed `rounded-xl` | ~30 | The ~40 `border-line bg-surface` containers; `TeamRegisterForm.tsx:27` `card` |
| `Badge` | `tone: 'neutral' \| 'brand' \| 'ok' \| 'warn' \| 'outline'`, optional icon | ~35 | The ~13 inline pills, `StateBadge`, and the internals of `RoleBadge` (RankBadge stays, it is a medal) |
| `Alert` | `tone: 'error' \| 'warn' \| 'info'`, `title`, `children`, `onRetry?` (renders a secondary `Button`), sets `role="alert"`, `"status"` or `"note"` | ~55 | The 11 pasted error banners, the `gold` notices (RosterGate:36, PairNightNotice, WeeklyEntryScreen:96/108), `AuthModal.tsx:83`, ClaimSection `Box` |
| `Spinner` / `LoadingState` | `Spinner({ size })` = `Loader2` with `motion-safe:animate-spin` + `aria-hidden`; `LoadingState({ label, block? })` = `role="status"` line | ~30 | The ~20 spinner + text lines, `PageLoading` (AppRoutes:25), the `RefreshCw` spinners in weekly |
| `EmptyState` | `icon?`, `title`, `children?`, `action?`, `dashed?` | ~30 | StandingsStatus `box`, WeeklyResultsScreen `message`, PairTeamList:21, PlayerList:64, CourtsPanel:69, RosterPanel:83/88, AdminRsvpList:60, AdminPairTeams:74, WhosPlayingSheet:141 |
| `Dialog` (moved `ModalShell`) + `variant: 'center' \| 'sheet'` | the sheet variant carries the slide-up / dialog-in animation and an optional `footer` slot | ~90 | ModalShell, the shells of WhosPlayingSheet, PlayerStatsDialog, HelpModal, PhotoCropModal, SaveResultModal |
| `ConfirmDialog` | `title`, `children`, `confirmLabel`, `tone: 'primary' \| 'danger'`, `busy?`, `requireText?` (type-to-confirm), `onConfirm`, `onCancel`; plus `useConfirm()` that returns a promise, to replace `window.confirm` | ~80 | ArchivePlayerDialog, DeletePlayerDialog, BreakSaveConfirm, the GenerateBoardSection, BoardHeader and RegisteredTeamCard confirms, and the 6 `window.confirm` calls |

Order: Button and IconButton first (largest reach, and they fix the 40 px targets), then Alert, LoadingState and
EmptyState (they shrink almost every data view), then Field, then Dialog and ConfirmDialog.

## Findings

| ID | Page/component | file:line | Description | Severity | Effort | Suggested fix |
|---|---|---|---|---|---|---|
| DS-01 | All pages: buttons | `components/appStyles.ts:2`, `admin/ModalShell.tsx:44`, `auth/authStyles.ts:4`, `weekly/styles.ts:1` + 14 local constants | 171 buttons, ~91 distinct recipes, four parallel shared button systems plus 14 file-local ones; 61 buttons in 46 files use no shared constant. `appStyles` reaches only 8 files | High | M | One `Button` primitive with variants and sizes; delete the four style modules and the local constants |
| DS-02 | All pages: tap targets | `appStyles.ts:3`, `ModalShell.tsx:45`, `PhotoCropModal.tsx:18`, `WeekPhoto.tsx:15`, `PlayerList.tsx:47` | Both shared button bases are `min-h-10` (40 px) while authBtn and most local recipes are `min-h-11`; 14 files use `min-h-10`, PlayerList `min-h-9`; 7 underlined "Try again" links and the PlayerStatsDialog retry have no height at all | High | S | `Button` size `md` = `min-h-11`; change `btn`/`modalBtn` now as a stopgap |
| DS-03 | Help, photo crop, save result dialogs | `weekly/HelpModal.tsx:43`, `results/PhotoCropModal.tsx:43`, `SaveResultModal.tsx:24` | Three dialogs handle Escape only: no focus trap, no scroll lock, no focus restore. SaveResultModal has no labelled title, PhotoCropModal uses `aria-label` | High | S | Build them on `ModalShell` / `Dialog`, or call `useDialogBehavior` |
| DS-04 | Weekly entry: save result | `SaveResultModal.tsx:38-72` | Completely off-token: `bg-zinc-950`, `border-red-700/80`, `text-red-500` on the *success* icon, `bg-red-600`, `text-white`, `bg-black/70 backdrop-blur`, `rounded-xl` buttons with no height, an `h3` title, icons without `aria-hidden` (16 raw-palette classes) | High | S | Rebuild with `Dialog` + `Button`; success icon `text-ok` |
| DS-05 | Stats, Who's playing, Help sheets | `PlayerStatsDialog.tsx:50-68`, `rsvp/WhosPlayingSheet.tsx:85-94`, `weekly/HelpModal.tsx:55-61` | The bottom-sheet shell is pasted three times. HelpModal drifts (`bg-black/70 backdrop-blur-sm`, `90vh` instead of `90dvh`, no animation, `shadow-2xl`) | Medium | M | `Dialog variant="sheet"` with header and footer slots |
| DS-06 | Dialog close and dismiss buttons | `ModalShell.tsx:28-31`, `PlayerStatsDialog.tsx:83-90`, `WhosPlayingSheet.tsx:107`, `HelpModal.tsx:67-71`, `admin/Toasts.tsx:41-45` | Four close-button looks and sizes: ~32 px, ~36 px, 44 px plain, 44 px bordered; the toast dismiss is ~20 px | Medium | S | `IconButton` (44 px, required label) |
| DS-07 | Error banners, all data views | `AdminSetupPage.tsx:29`, `StandingsStatus.tsx:23`, `WeeklyResultsScreen.tsx:59`, `PublicCourtBoard.tsx:58`, `CourtBoardEditor.tsx:49`, `FixedPairingView.tsx:111`, `RosterGate.tsx:22`, `PairNightsPanel.tsx:73`, `CourtAssignmentsSettings.tsx:45`, `EventSettingsPanel.tsx:84`, `WeeklyEntryScreen.tsx:123` | The same error-banner block is pasted 11 times with drift (`rounded-lg`, `p-3.5 text-base`), plus 3 other error looks (`AuthModal.tsx:83` left rule, ClaimSection `Box`, centred muted blocks), 3 error icons, and 5 "Try again" styles | Medium | M | `Alert` with `tone` and `onRetry` |
| DS-08 | Confirm flows | `App.tsx:47`, `hooks/useCourtBoard.ts:68,130`, `hooks/useWeeklyEntry.ts:135,145,150`; `ArchivePlayerDialog.tsx:27`, `DeletePlayerDialog.tsx:87`, `BreakSaveConfirm.tsx:27` | No confirm primitive: 6 native `window.confirm` (unstyled, unlike every other confirm), 6 ModalShell confirms that each lay out their own footer, and 2 in-place confirms | Medium | M | `ConfirmDialog` + `useConfirm()` promise hook; replace `window.confirm` first in the admin court board and weekly entry |
| DS-09 | Destructive actions | `ModalShell.tsx:47`, `ArchivePlayerDialog.tsx:31`, `DeletePlayerDialog.tsx:91`, `PairRegistrationButton.tsx:41` | `modalBtnDanger` is the same as the brand primary (`bg-brand`), so "Delete permanently" looks like "Save". Archive and Delete hand-copy the string, and `PairRegistrationButton` uses "Danger" for a harmless "See the teams" | Medium | S | Split `primary` from `danger` in `Button` (for example, danger = `border-brand text-brand-hover bg-brand-soft` + icon); rename the usages |
| DS-10 | Theme tokens | `tokens.css:1-17`, `index.css:15-29`; gold as warning: `RosterGate.tsx:36`, `PairNightNotice.tsx:11`, `WeeklyEntryScreen.tsx:108`, `DateTimeField.tsx:46`, `CourtsPanel.tsx:43` | No semantic tokens: the medal colour `gold` doubles as "warning", `brand-hover` as error text (~25 places). The print override leaves `brand-hover`, `ok` and `gold` in screen colours | Medium | S | Add `--color-warn`, `--color-danger`, `--color-info` aliases (warn may equal gold today) and print overrides for them; use them in `Alert` and `Badge` |
| DS-11 | Inputs, all forms | `TeamRegisterForm.tsx:28`, `AdminAddPlayerPicker.tsx:21`, `RsvpIdentityPicker.tsx:15`, `CourtRangeForm.tsx:17`, `PairNightForm.tsx:22`, `weekly/RosterPanel.tsx:37`, `DeletePlayerDialog.tsx:83`, `LeaderboardToolbar.tsx:21` | 22 text controls, 14+ recipes, 7 field constants; `bg-ground` vs `bg-surface`, `min-h-10` vs `min-h-11` vs `py-3`; label and error wiring done two ways (AuthField, DateTimeField) and by hand elsewhere (`aria-invalid` in only 9 files) | Medium | M | `Field` + `Input` / `Select` / `Textarea` sharing one `fieldClass` |
| DS-12 | Focus rings | `base.css:4`, `courts/BoardSeat.tsx:7`, `admin/AdminLayout.tsx:13`, `BoardHeader.tsx:19`, `EventSettingsPanel.tsx:89`, `auth/UserMenu.tsx:13` | The global ring is `ink` (white), but 13 files override it to `outline-brand-hover` (red; two of them through a copied `focus` constant), two use `outline-ink`, and menus drop the outline for a background change. The same control family shows a white ring on one page and a red ring on another | Medium | S | Keep one ring in `base.css`; delete the per-file overrides and the `focus` constants |
| DS-13 | Weekly entry (admin) | `weekly/styles.ts:1-4`, `weekly/CourtsPanel.tsx:65`, `weekly/EntryBoard.tsx:36`, `weekly/TeamBlock.tsx:43` | The weekly-entry area predates the conventions: its own button system (`btnGhost` has no height), 25 decorative icons without `aria-hidden` in 9 files (RosterPanel 5, WeeklyEntryScreen 5, TeamBlock 4, CourtsPanel 4, EntryBoard 3, SaveResultModal 2, SlotCell, HelpModal), `animate-spin` without `motion-safe:`, `h3`-`h5` all at `text-base`/`text-lg` | Medium | M | Move the area to the primitives during the Button / Spinner pass; add `aria-hidden` now |
| DS-14 | Top nav bars | `pages/RulesPage.tsx:35-46`, `courtboard/PublicCourtBoard.tsx:34-45`, `AppNav.tsx:19-20`, `admin/AdminLayout.tsx:43-52` | Rules and Court Board paste the same nav block; AppNav (`py-3`, no fixed height) and AdminLayout (`max-w-2xl`, `min-h-11` back link) are variants. The "Leaderboard" back link is `min-h-10` in two places and `min-h-11` in the third | Medium | S | A `PageNav({ back?, children })` component with a fixed `h-14` |
| DS-15 | Loading states | `AppRoutes.tsx:25`, `claims/ClaimRequestsPanel.tsx:28`, `PlayerStatsDialog.tsx:95-98`, `AdminSetupPage.tsx:21`, `PublicCourtBoard.tsx:54` | 42 files import `Loader2`; ~20 hand-written spinner lines vary in colour, alignment, padding and ellipsis (`...` vs `…`); PageLoading has no spinner | Medium | S | `Spinner` + `LoadingState` |
| DS-16 | Home tabs, dialogs | `leaderboard/SeasonHeader.tsx:20`, `results/WeeklyResultsScreen.tsx:54`, `pairs/PairNightHeader.tsx:29`, `ModalShell.tsx:35`, `WhosPlayingSheet.tsx:97`, `HelpModal.tsx:64`, `admin/SavedSettingsSummary.tsx:12` | Heading drift: the three home tabs use `h1` 4xl/5xl, `h2` 3xl and no title; dialog titles are `font-bold` or `font-black`, and `h2` or `h3`; one admin `h2` is `text-sm` beside `text-lg` siblings | Low | S | Let `Dialog` own the title style; add a tab-title / section-heading class pair |
| DS-17 | Cards and notices | `pairs/TeamRegisterForm.tsx:27`, `admin/EventSettingsPanel.tsx:39`, `WeeklyEntryScreen.tsx:96`, `leaderboard/HolidayBreakBanner.tsx:20`, `rules/RulesSection.tsx:68` | Radius and padding drift for the same role: admin panels `rounded-xl p-4 sm:p-6`, public cards `rounded-2xl p-5` / `p-4`, notices `rounded-xl p-4`, `rounded-lg p-3.5` or `rounded-2xl p-5` | Low | S | `Card` with one radius; `Alert` for notices |
| DS-18 | Empty states | `leaderboard/StandingsStatus.tsx:13`, `results/WeeklyResultsScreen.tsx:36`, `pairs/PairTeamList.tsx:21`, `admin/PlayerList.tsx:64`, `rsvp/AdminRsvpList.tsx:60` | One class string is duplicated verbatim; ~15 other empty states mix dashed, solid and bare styles with `py-6`, `py-8`, `py-10` or `py-12` | Low | S | `EmptyState` |
| DS-19 | Badges | `courts/BoardHeader.tsx:22-28`, `courts/CourtCard.tsx:34`, `weekly/CourtsPanel.tsx:98`, `pages/admin/AdminDashboard.tsx:24`, `pages/admin/AdminPlayersPage.tsx:32` | ~13 inline pill recipes (`px-2 py-0.5` vs `px-2.5 py-1`, `rounded-full` vs `rounded`, `text-xs` vs `text-sm`); `StateBadge` is exported but used only in its own file | Low | S | `Badge` with tones; rebuild `RoleBadge` and `StateBadge` on it |
| DS-20 | Footer medal legend | `App.tsx:130-132` | `bg-amber-400` / `bg-slate-300` / `bg-amber-600` instead of the `gold` / `silver` / `bronze` tokens: the legend's silver (#cbd5e1) and bronze (#d97706) don't match the badges (#d5dbe3, #e08a2e) | Low | S | Use `bg-gold`, `bg-silver`, `bg-bronze` |
| DS-21 | Logo, TV board, backdrops | `WebsiteLogo.tsx:45,57`, `courtboard/TvCourtBoard.tsx:20`, `results/LazyPhotoCropModal.tsx:12`, `weekly/HelpModal.tsx:55` | Raw palette: the logo uses red-600/800/950, black and white instead of brand tokens; two backdrops are `bg-black/70` while the rest use `bg-ground/90`; the TV board is hard-coded black and white (on purpose, but outside the theme) | Low | S | Brand tokens for the logo; one backdrop class in `Dialog`; keep the TV board's palette but use `ground`/`ink` |
| DS-22 | Sticky offsets | `weekly/CourtsPanel.tsx:43`, `weekly/EntryBoard.tsx:20`, `pages/RulesPage.tsx:48`, `courtboard/YourCourtBanner.tsx:10` | Magic offsets (`top-[60px]`, `lg:top-[76px]`, `top-14`) tied to header heights. The AdminLayout header has no fixed height (`py-3` + `min-h-11` + border, about 69 px), so the weekly "swap" bar at 60 px tucks under it at the same `z-30` | Low | S | Add `--spacing-nav` next to `--spacing-dock`, give the headers that height, and use `top-nav` |
| DS-23 | Dead and redundant styling | `components/Podium.tsx:1-91`, `weekly/styles.ts:1`, `base.css:8-9`, `RankMovement.tsx`, `WebsiteLogo.tsx` | Podium is dead (59 raw-palette classes); `btnBase` exported for nothing; `button:disabled` in base.css duplicates 31 `disabled:opacity-50` utilities; brightness press plus `active:scale` give double feedback; `text-[10px]` text is under 12 px | Low | S | Delete Podium and the redundant utilities; pick one press effect; raise the minimum to `text-xs` |
| DS-24 | Shared primitives' location | `components/admin/ModalShell.tsx`, `components/admin/Toasts.tsx`, `components/appStyles.ts:1` | ModalShell and Toasts live under `admin/` but serve auth, pairs, courts, weekly and the public home page; the `appStyles` comment says "public pages" while admin files import it | Low | S | Move them to `components/ui/` with the new primitives |
| DS-25 | Popover menus | `admin/PlayerActionsMenu.tsx:14,40-70`, `auth/UserMenu.tsx:12,26-51` | Two hand-rolled menus with their own Escape, outside-click and arrow-key code and different item recipes (`py-2` ≈ 36 px vs `min-h-10`) | Low | M | Share a `useMenu` hook and a `MenuItem` class at `min-h-11`; do this after the core primitives |

**Counts:** Critical 0, High 4, Medium 11, Low 10 (25 findings).
