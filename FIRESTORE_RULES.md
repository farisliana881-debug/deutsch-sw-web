# Firestore rules for shared web progress

The web app writes to four Firestore collections in the `kenwdsw` database:

| Collection | Contents |
|---|---|
| `webUsers/{uid}` | One progress snapshot per anonymous browser: nickname, group, XP, lessons, ladders, tutorial flag, total active time, session time, last activity, and the current `liveSession` (lesson, question index, hearts, score). |
| `webUsage/{eventId}` | Append-only events: `app_open`, `tutorial_started`, `tutorial_completed`, `lesson_completed`, `challenge_completed`, `profile_updated`, `progress_reset`. |
| `webStats/global` | Aggregate counters: `totalUsers`, `totalSessions`, `totalActiveMs`, `lessonsCompleted`, `tutorialStarts`, `tutorialCompletions`, `challengeCompletions`, `xpEarned`, `answersSubmitted`, `correctAnswers`, `typos`. |
| `webGroups/{groupKey}` | The same counters per nickname group, plus the display name in `group`. |

The Android app does not read or write these collections, so adding them is
separate from the existing `lessons` and `users` data.

## Publish the rules

1. Open **Firebase Console → Firestore Database → Rules** for `deutsch-sw-learn`.
2. Keep your existing rules. Paste this block **inside** the existing
   `match /databases/{database}/documents { … }` block, before its closing brace.
3. Click **Publish**.

```javascript
    // Deutsch.SW web tutorial progress and usage
    match /webUsers/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid;
    }

    match /webUsage/{eventId} {
      allow create: if request.auth != null;
    }

    match /webStats/{docId} {
      allow read: if false;
      allow create, update: if request.auth != null;
    }

    match /webGroups/{groupId} {
      allow read: if false;
      allow create, update: if request.auth != null;
    }
```

Do **not** replace the whole rules file with only this block: the Android app
still needs its existing `lessons` and `users` rules.

## After publishing

Reload the web app. On Options, the “Web-Version” card should say that progress
and usage time are shared with the course database. If it still says the rules
are missing, check that:

- Anonymous sign-in is enabled (it already is; the Android app uses it).
- The database is `kenwdsw`, not `(default)`.
- The rules block is inside `match /databases/{database}/documents`, not outside it.

## Viewing the numbers

Open **Firebase Console → Firestore Database → Data**:

- `webStats/global` — one document with all aggregate counters.
- `webGroups` — one document per group with the same counters.
- `webUsers` — each participant’s latest progress snapshot and screen time.
- `webUsage` — the event stream, newest by `at`.

`totalActiveMs` is active visible time in milliseconds (15-second heartbeats,
tab-hidden time excluded). `sessionMs` is the current page session’s active time.
`liveSession` is rewritten after every answer; it disappears when a lesson ends
or is left. Counters and user snapshots update automatically — no sync button.
