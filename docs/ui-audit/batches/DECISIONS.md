# Decisions for the optimization pass

The owner approved the plan in `../SUMMARY.md` on 2026-12-17 without answering its questions. The conservative default below applies to each. Nothing here adds behaviour the owner didn't approve.

1. **Run time:** times stay as they are. The quick-fill button keeps filling the same times, but its label states them ("Next Wednesday, 7:00 to 9:00 PM") and a hint says the default schedule is different. The Rules copy is not changed.
2. **Entry default week:** open on the first week with no saved results (if all 8 are recorded, the last week). Show which weeks are recorded. The "Week N already has results for X players. Replace them?" confirm appears only when the loaded week had saved rows **and** the seating changed.
3. **Deleting players:** Delete stays available. Its warning lists everything that is removed with the player (RSVPs, court seats, pair teams, claims, results).
4. **Undo toasts:** server timing unchanged (5 s RSVP cancel and team withdraw, 8 s court editor). B0 already closes Undo toasts when their window ends. The pressed button may turn into "Undo" during the window (B5b, B5a).
5. **Guest name clash (CA010):** do **not** wire `admin_convert_guest_rsvp`. Show a clear message naming the clash and what to do (rename the guest, or remove the guest and add the player).
6. **Record Week:** the leaderboard button keeps opening `/admin/results`.
7. **Screenshots:** none (no new dependency, no driving the owner's browser).
8. **[API] items** stay deferred.
9. **Scope:** all batches.

Rules for every batch: read `B0-primitives.md` and use its primitives. No changes to scoring and ranking, RSVP rules and timings, schema, RPC signatures, or the `{ ok, data }` contract. No new dependencies.
