# B5b: RSVP dock, auth, profile, claims (user side)

Batch B5b of the UI audit plan (`../SUMMARY.md`), following `DECISIONS.md` and the B0 primitives. No change to RSVP rules, limits or timing (the 5 s cancel still reaches the server exactly as before, DECISIONS #4), the auth flow, the schema, RPCs or the `{ ok, data }` contract. No new dependencies.

## Resolved

| ID | What changed | Where |
|---|---|---|
| U-42 (RS-01) | The dock has two lines inside its 4rem: line 1 is the date and the count ("Wed, Dec 23 · 6 spots left" / "Full" / "RSVPs closed"), line 2 is "Closes in 3h 15m" (bold, `whitespace-nowrap`, never truncated) or "See who's playing". No "Next Run:". The button's accessible name is the full sentence. | `utils/rsvpDockView.ts` (`title`, `detail`, `urgent`, `label`), `rsvp/RsvpBar.tsx` |
| U-42 (RS-02, RS-08) | Waitlist confirm: "Join the waitlist?", "The run is full (24/24). Add X as #3 on the waitlist?", "If someone cancels, you move up automatically. Check back before Wednesday.", button "Join waitlist". The sheet's Waitlist group has the same line. | `rsvp/RsvpConfirmPanel.tsx`, `rsvp/WhosPlayingSheet.tsx` |
| U-42 (RS-09) | One count wording: `spotsLeftText` ("6 spots left" / "1 spot left" / "Full") in the dock and the sheet; sheet header "18 of 24 going"; section "Going" (matches the pill); "RSVPs open / RSVPs close / RSVPs closed". | `utils/rsvpDockView.ts`, `rsvp/WhosPlayingHeader.tsx`, `rsvp/RsvpScheduleInfo.tsx` |
| RS-03, RS-04 (DECISIONS #4) | During the 5 s undo window the dock's primary button reads "Undo" (same handler as I'm in). Undoing from the dock dismisses the cancel toast (its id is kept). The toast action is `onClick: undo` itself, so after an early send (page hidden) it says "Too late to undo". The window's UI state ends on its own timer or when the send settles; `cancelWithUndo` and `UNDO_MS` are unchanged. | `hooks/useRsvpDockFlow.ts` |
| RS-05 | After Cancel (and Undo), focus moves to the dock's new primary control; the sheet returns focus there when its opener is gone (`returnFocusRef`). | `useRsvpDockFlow.ts`, `RsvpDock.tsx` |
| U-71 (RS-06) | Success toast after an RSVP from the server's answer: "You're in for Wed, Dec 23.", or "You're #N on the waitlist. You move up automatically…" ("The run just filled." first when you asked for a spot). | `useRsvpDockFlow.ts` (`confirmedMessage`) |
| U-71 (RS-07) | Guest names are checked before Confirm with exactly the server's rules (`checkNewGuestName`: 2-40 characters after trim/collapse, no control characters = RV004; an active player's name = RV005). The error is under the field (`Field`, `aria-invalid`), with "Yes, I'm X" right there. Duplicate guests stay server-only (the same name from this device is your own row). The server path (suggestion in the confirm panel) still works when the client list is stale. | `utils/guestName.ts`, `rsvp/RsvpIdentityPicker.tsx` |
| U-71 (RS-10) | On short screens (`max-height: 740px`) the header is tighter and the schedule block hides while picking a name. The name list no longer scrolls on its own (the sheet is the only scroller); the guest field scrolls itself into view on focus. | `WhosPlayingHeader.tsx`, `WhosPlayingSheet.tsx`, `RsvpIdentityPicker.tsx` |
| U-71 (RS-13) | `DockShell` (spacer, fixed bar, `useKeyboardOpen` inert/slide) is shared by the dock and `PairNightDockBar`. | `rsvp/DockShell.tsx` |
| U-71 (RS-15) | "Try again" in the dock and the sheet shows a busy button ("Trying…"); a second failure says "Still can't reach the server." | `RsvpBar.tsx`, `WhosPlayingSheet.tsx` |
| U-73 (RS-16, A11Y-16) | The dock's polite region is silent for the first settled view and never includes the headcount: it speaks only for your own status and the phase ("You're going.", "You're number 3 on the waitlist.", "RSVPs are closed.", "The run is full."). | `hooks/useDockAnnouncement.ts`, `describeForScreenReader` |
| A11Y-12 | The name search announces "N players match" / "No players match" (plain `aria-live`, not a second `role=status`). | `RsvpIdentityPicker.tsx` |
| RS-12 | Sheet Close is a 44 px `IconButton`. (Toast dismiss was done in B0.) | `WhosPlayingHeader.tsx` |
| B2 follow-ups | The sheet passes `capacity` to `AdminRowActions` and `closedForPlayers` to `RsvpAdminTools`; `RsvpScheduleInfo` takes `admin` ("Closed to players. You can still change the list; the court board flags the changes."); `toAdminRsvpError` / `ADMIN_PAIR_NIGHT_MESSAGE` give PAIR_NIGHT an admin wording. | `WhosPlayingSheet.tsx`, `RsvpScheduleInfo.tsx`, `utils/rsvpErrors.ts`, `types/rsvp.ts` |
| U-43 (AU-01) | One `email` state in `AuthDialog`, passed to both forms; kept across method and tab switches and after "Use a different email" (prefilled). | `auth/AuthModal.tsx`, `PasswordForm.tsx`, `MagicLinkForm.tsx` |
| U-43 (AU-02) | "Check your email" focuses its heading and has "Resend link" (magic link only) with a 60 s countdown, using the existing `sendMagicLink`. Only the message is the live region, so the countdown isn't read out. | `auth/CheckEmail.tsx` |
| U-72 (AU-04) | Field errors clear as the field is edited; `MagicLinkForm` focuses the invalid field. | `PasswordForm.tsx`, `MagicLinkForm.tsx` |
| U-72 (AU-06) | The return-link error is dismissed on tab or method switch and before any new attempt; an expired link opens in link mode. | `AuthModal.tsx` |
| U-72 (AU-12) | Profile has a "Leaderboard" row from `fetchMyClaim` (new `useMyClaim`): "Linked to X", "Request for X is waiting for an admin", "…was declined…", or "Not linked yet: find your name on the leaderboard and tap "This is me"". Loading and error (with Try again) states; hidden in demo mode. | `auth/ProfileDetails.tsx`, `hooks/useClaimStatus.ts`, `utils/claimSummary.ts` |
| U-72 (AU-13, part) | `utils/claimIntent.ts` stores `{ playerId, playerName }` in sessionStorage. `AuthModal` then says "Sign in to claim X on the leaderboard.", and `ClaimSection` opens its form by itself for that player and clears the intent. Nothing writes the intent yet: see follow-ups. | `utils/claimIntent.ts`, `AuthModal.tsx`, `claims/ClaimSection.tsx` |
| U-72 (AU-11) | The limit is explained before picking ("JPEG, PNG or WebP, up to 5 MB. Bigger phone photos are shrunk on this device first."). A file over 5 MB is shrunk with a canvas (longest side 2048 px, JPEG 0.9, no dependency) before the check; if that fails the message says what to do. | `utils/imageDownscale.ts`, `utils/profileValidation.ts`, `ProfileDialog.tsx`, `AvatarEditor.tsx` |
| A11Y-07 / AU-07 | Auth tabs use B0 `Tabs` (tabpanel, arrow keys, roving tabIndex). | `AuthModal.tsx` |
| AU-03 (copy) | "Incorrect email or password. Forgot it, or never set one? Use "Email me a link instead" below." | `utils/authErrors.ts` |
| AU-05 | Inputs are `readOnly` + `aria-disabled` while busy, so Enter no longer drops focus to the page. | `PasswordForm.tsx`, `MagicLinkForm.tsx` |
| AU-08, AU-09 | Menu items show the global focus ring (no `outline-none`), 44 px; `choose()` focuses the avatar button first so the dialog returns focus there. | `auth/UserMenu.tsx` |
| AU-14 | Claim textarea autofocuses; Cancel returns focus to "This is me"; after a send the box is `role=status` "Request sent. An admin will review it." | `ClaimSection.tsx` |
| AU-15 (copy) | "Picked the wrong player? Ask an admin in the group chat to decline it." under pending requests. | `ClaimSection.tsx` |

Low items: RS-11 (name sort, query-prefix first), RS-14 (pair bar says "No individual RSVPs this week." on phones when there's no button), RS-17 ("Not X? Change name" in the confirm panel), RS-18 (Cancel on your own row: closes the sheet, Undo toast visible), RS-19 (disabled styles), RS-20 (visible "See who's playing" on line 2), RS-21 (sentence case: "I'm in", "Join waitlist", "Live now"), RS-24 (`role="group"`, not a nested alertdialog), RS-23 (admin actions wrap to their own line below `sm`), AU-16 (part: "Account: Player / Admin"), AU-17 (part: nothing while checking; "…"), AU-18 (n/500 counter linked by `aria-describedby`; AuthField `hint`), AU-19 (`useAuthSubmit.running`: only the running method spins), AU-20 ("At least 8 characters." hint on sign-up, no fake-filled placeholder), AU-21 (subtitle mentions Google only when it's on), AU-23 (Remove photo asks in place via `InlineConfirm`; photo notices under the photo; the email prefix is a placeholder, never a pre-filled value), AU-24 (AuthModal `closeOnBackdrop={false}`). The password show/hide toggle is 44 px.

## Deferred

| ID | Why |
|---|---|
| AU-02 sign-up confirmation resend | Needs `auth.resend` **[API]**; only the copy shows. |
| AU-03 real reset, AU-15 withdraw a claim | **[API]** (DECISIONS #8). |
| A11Y-01 / RS-03 pausing the send | Changes the 5 s rule (DECISIONS #4). |
| AU-17 cache per user | The refetch per sheet stays; only the visible flash is gone. |
| AU-16 "Claim your profile now!" copy, AU-22 AppNav placeholder and "Signed in as" toast, AU-10 / AU-24 cropper, AU-25 | Files owned by other batches (`PlayerStatsDialog`, `AppNav`, `results/PhotoCropModal`). |
| AU-21 dialog title | Kept "Sign in" / "Create your account" (tests, App and admin flows refer to it); the tab already carries the mode. |
| RS-23 Remove style | `AdminRemoveButton` belongs to another batch. |
| A11Y-10 scroll padding | `base.css` is not in this batch. |

## Follow-ups (files I don't own)

- `PlayerStatsDialog.tsx` / `leaderboard/LeaderboardView.tsx` (B4): when "Claim your profile now!" is tapped, call `rememberClaimIntent({ playerId, playerName })` before opening sign-in; once `isSignedIn` and `peekClaimIntent()` is set, reopen the player sheet for that id (ClaimSection opens the form and clears it). Copy: "Is this you? Sign in to claim this player" (AU-16).
- `hooks/useRsvpAdmin.ts` (~line 86): use `toAdminRsvpError` instead of `toRsvpError`, so admins read the Fixed Pairing wording (WS-08).
- `rsvp/AdminRsvpList.tsx`: pass `admin` to `RsvpScheduleInfo` (WS-17).
- `pairs/FixedPairingView.tsx` (B5a): pass `onClick: undo` directly to the withdraw toast.
- `base.css`: `scroll-padding-bottom` for the dock (A11Y-10).
- `AuthModal.tsx` (175 lines) and `ClaimSection.tsx` (164) are a little over ~150; `WhosPlayingSheet.tsx` is 172 (mostly its props). Splitting further was not worth the churn.

## Manual QA

1. 375 px phone, open run, more than a day out: dock line 1 "Wed, Dec 23 · 6 spots left", line 2 "See who's playing", "I'm in 🏓" on the right; nothing cut except, at worst, the end of line 1. Inside the last day line 2 reads "Closes in 3h 15m" in full, also in the Going state with the Courts pill.
2. Going, tap Cancel: toast "You're out…", the dock button reads "Undo" with focus on it; tap it: Going again and the toast is gone. Cancel again and wait 5 s: the button goes back to "I'm in". Cancel, switch apps (page hidden), come back and tap the toast's Undo: "Too late to undo".
3. Full run: "Join waitlist (#3)" opens "Join the waitlist?" with the full / #3 / move-up copy; after joining, the pill says "Waitlist #3" and a toast says what happens next.
4. First-time guest: type "J" and Join: error under the field, no confirm. Type an existing player's name: "Did you mean X?" with "Yes, I'm X". A fresh name opens the confirm, then "You're in…".
5. Keyboard open (iPhone SE height, 667 px): open the sheet, search a name: the schedule block is hidden, the list and the guest field are reachable by scrolling the sheet only; the dock and, on Dec 23, the Fixed Pairing bar slide away while a field has focus.
6. Screen reader (VoiceOver / TalkBack) on the dock: no announcement on page load or when the 30 s poll changes the count; "You're going." after confirming; the summary button reads the full sentence including "RSVPs close in …".
7. Network off at load: dock "Try again" shows "Trying…", then "Still can't reach the server."; back online, it loads.
8. Sign in: type an email, switch to "Email me a link instead", to Create account and back: the email stays. Send a link: focus on "Check your email", "Resend link in 60s" counts down, then resends; "Use a different email" comes back prefilled. Open an expired link: the dialog opens in link mode with the error, which goes away on the next attempt.
9. Profile: the Leaderboard row shows each state (no request, pending, declined, linked). Pick a 10+ MB phone photo: it is shrunk and the cropper opens; Remove asks "Remove your photo?" first.
