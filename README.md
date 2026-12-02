# Deutsch.SW — Web Version

A browser replica of the Deutsch.SW Android app for tutorial and user-testing
sessions. No installation, no backend, no account: open it in any modern browser
on a phone or desktop.

The app is complete: Home, Aufgaben (12 lessons × 5 levels + exam),
Lernmaterial, Exercise (all generated question types), Results, Problemlösen,
Options, Profile, and the guided tutorial — a nine-step spotlight tour over the
real screens followed by a seven-question practice session covering every
question type.

## Run it

From the repository root:

```powershell
python -m http.server 8000 --directory web
```

Open <http://localhost:8000/>. For the checks page, open
<http://localhost:8000/tests.html>.

The site uses only relative paths and classic scripts, so the same `web/` folder
can be hosted on GitHub Pages, Netlify, an S3 bucket, or opened directly from
disk. (Opening from `file://` works too; if the browser blocks storage, the app
falls back to in-memory progress and says so on the Options screen.)

## Single-file bundle

The shareable link is published from a self-contained page with CSS, JS and
content inlined:

```powershell
python -X utf8 tools\bundle_web.py
```

Output: `web/dist/index.html` and `web/dist/artifact.html` (the same bundle as a
fragment for hosts that supply their own document skeleton). Both work offline
and in sandboxed viewers.

## Content export

All content comes from the Android Kotlin data and is exported, not hand-copied.

Primary route (compiles the pure Kotlin data files with the Android Studio
Kotlin compiler, bypassing the broken Gradle build):

```powershell
$kotlinc = "C:\Program Files\Android\Android Studio\plugins\Kotlin\kotlinc\bin\kotlinc.bat"
$src = @(
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\models\Models.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\content\LessonBank.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\content\LessonCatalog.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\content\LessonLevels.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\content\GrammarMaterials.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\content\TutorialContent.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\scoring\Scoring.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\vocab\AnswerNormalizer.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\vocab\ThemeCatalog.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\vocab\VocabTheme.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\vocab\VocabThemes.kt",
  "app\src\main\kotlin\com\kenw\deutschswlearn\data\vocab\Names.kt",
  "tools\web_export\Export.kt"
)
& $kotlinc @src -include-runtime -d "tools\web_export\web-export.jar"
java -jar "tools\web_export\web-export.jar" --out "web\data\content.json" --js "web\data\content.js"
```

Fallback route (no Kotlin compiler needed; parses the regular Kotlin literals):

```powershell
python -X utf8 tools\export_web_content.py --out web\data\content.json --js web\data\content.js
```

Validate either output:

```powershell
python -X utf8 tools\verify_web_content.py
python -X utf8 tools\verify_web_content.py --json path\to\other.json --compare web\data\content.json
```

The validator checks 1,200 raw questions (100 per lesson, ≥95 unique), 12
lessons, 12 materials, all six level specs, the `0/18/39/66/93/126` thresholds,
the seven tutorial questions (12 answer slots, all types in order), and German
UTF-8 text.

## Tests

Engine tests (content invariants, normalizer, scoring, sessions, hearts, skip,
retry, cloze, matching, speech evaluation, ladders, progress, challenge, and
tutorial mode):

```powershell
node tools\run_web_tests.js
```

The same suite runs in a browser at `/tests.html`; `document.title` becomes
`PASS n/n` or `FAIL n/n`.

## How it is built

- `index.html` — shell; loads classic scripts in a fixed order.
- `styles.css` — palette from `ui/theme/Color.kt`; mobile-first 480px frame.
- `data/content.js` — generated `window.DS.CONTENT` (do not edit by hand).
- `js/core/foundation.js` — seeded RNG, `AnswerNormalizer`, scoring.
- `js/core/bank.js` — shuffle-bag lesson bank + ladder unlock rules.
- `js/core/session.js` — bank → exercise sessions, matching board, presentations.
- `js/core/exercise.js` — hearts, first-attempt scoring, skip, retry, exam, cloze, matching.
- `js/core/speech.js` — speech evaluation + Web Speech API wrapper.
- `js/core/persistence.js` — guest progress, settings, challenge badges.
- `js/core/challenge.js` — REPAIR / TRANSFER / ERROR_HUNT builder.
- `js/firebase-config.js` — public Web app config for the Firebase project.
- `js/core/sync.js` — anonymous Firebase Auth, Firestore REST, screen-time
  heartbeats, usage events and aggregate counters (optional; local-only fallback).
- `js/ui/base.js` — DOM helpers, inline SVG icons, shared components.
- `js/tutorial.js` — nine-step spotlight tour, table demo, tab switching.
- `js/screens/*.js` — one file per screen, including tutorial practice/done.
- `js/router.js` / `js/app.js` — hash routes, sessions, results handoff, nav.

Behavioural parity notes:

- Sessions are drawn from the same 1,200-question bank. The bank path ignores
  the level `allowedTypes`, exactly as the Android app does, so practice levels
  mix multiple choice, typed gaps, word order, single-gap cloze and matching.
- Points: 2 per slot, 1 for a tolerated typo, 5 XP per point, exam pass at 70%.
- Hearts: 5 per session, first attempt only, wrong answers cost one, typos do
  not; free mode has unlimited hearts.
- Matching is tap-to-assign (select an answer, then a question) because that is
  reliable on touch; the board grades exact trim/case-insensitive matches.
- Speech uses the Web Speech API (`de-DE`) when available; the keyboard fallback
  is always one tap away.
- Progress is stored per browser (`localStorage`, keys `deutschsw.web.v1.*`) and
  can be reset from Options. When Firebase sync is available, the same snapshot
  is also written to Firestore under an anonymous user ID, with the nickname,
  class and year supplied on first run.
- Active screen time is counted while the tab is visible, with a 15-second
  heartbeat and tab-hidden time excluded. It is stored as seconds plus a
  formatted `mm:ss` value, per user and in the aggregate documents.
- Sync is automatic: after every answer (`liveSession`), every 15 seconds, on
  lesson/tutorial completion, when the tab is hidden, and when the page closes.
  There is no manual sync button; transient failures retry automatically.
- `webPeople/{nickname_class_year_uid}` is a readable mirror of each participant
  for the Firebase console. It is optional: if its rule is not published, the
  main sync continues and only the mirror is skipped.
- The tutorial is a nine-step spotlight over the real Home, Material, Aufgaben
  and Options screens, including the live table dialog. Practice runs the seven
  fixed questions in order, in free mode with 0 XP; it never writes progress.
  The first-run offer appears once and returns after a reset.

## Deployment

The app is deployed with Firebase Hosting (the project the Android app already
uses):

- **Live:** <https://deutsch-sw-learn.web.app/>
- **Tests:** <https://deutsch-sw-learn.web.app/tests.html>

To redeploy after changes:

```powershell
npx firebase-tools deploy --only hosting --project deutsch-sw-learn
```

`firebase.json` publishes the `web/` directory. A GitHub Pages copy also exists
at <https://farisliana881-debug.github.io/deutsch-sw-web/> as a backup:

```powershell
pwsh -ExecutionPolicy Bypass -File tools\publish_github.ps1 -RepoName <new-name>
```

## Shared progress and usage statistics

The web app can record progress and usage for a study group in Firestore. On
first run it asks for a nickname, an optional **Klasse**, and an optional
**Jahr**, then signs in anonymously and writes:

- `webUsers/{uid}` — progress snapshot, nickname/class/year, active time, last
  seen, plus the live lesson/question state after every answer
- `webUsage/{eventId}` — app opens, tutorial and lesson completions, challenge
  completions, profile changes and resets
- `webStats/global` — aggregate counters shown in the Firebase console
  (including `answersSubmitted`, `correctAnswers` and `typos`)
- `webGroups/{key}` — the same counters per class

Before data can be written, publish the rules in
[`FIRESTORE_RULES.md`](FIRESTORE_RULES.md) once in the Firebase console. The app
works locally and shows a notice on Options if the rules are not published yet.
There is no custom stats dashboard: the numbers are read in
**Firebase Console → Firestore Database → Data**.

## CSV export

Study data can be exported to separated CSV files (UTF-8 with BOM, Excel-ready):

```powershell
npm install --prefix tools firebase-tools
node tools/export_firestore_csv.js
```

The Firebase CLI must be logged in (`npx firebase-tools login`). Output goes to
`exports/`:

- `web_users.csv` — one row per device: nickname, class, year, XP, progress,
  active time in seconds and `mm:ss`, live session
- `web_people.csv` — readable-name mirror, when the `webPeople` rule is published
- `web_usage.csv` — every event, sorted by time
- `web_stats.csv` — global and per-class totals

These files are local only and are never part of `web/` or the deployed site.
They contain nicknames, class names and years, so treat them as study data.

## Start a fresh study session

The reset tool deletes **only the web study documents**, never the Android
`lessons` or `users` collections:

```powershell
# See what would be cleared and write a JSON backup first
node tools/reset_firestore_data.js --archive

# Delete webUsers, webPeople, webUsage, webStats and webGroups documents
node tools/reset_firestore_data.js --archive --confirm
```

Firestore collections are implicit: once all their documents are gone they
disappear from the console until the next app writes a new document. The rules,
database and app configuration are untouched.

**Also reset each test device** (Options → Fortschritt zurücksetzen, or use a
fresh browser profile). Otherwise the phone’s old local progress and screen-time
counter will be re-uploaded on its next sync. The reset now also clears the
device’s sync identity and active-time counter, then reloads with a new
anonymous user.

## Tutorial

- The Home screen shows the permanent **Tutorial** card and a first-run offer.
- **Start** opens the spotlight tour: Home start/material buttons, the Material
  list scroll, the real tables dialog, Material exercises, the Aufgaben ladder,
  the learning mode, and a final practice intro.
- The tour ends in the seven-question practice: multiple choice, gap with
  options, typed gap, word order, matching, paragraph cloze and speech. Free
  mode, no XP, wrong answers reveal the explanation, and a completion card
  returns to Home.
- The offer flag is stored under `deutschsw.web.v1.tutorial`; Options → reset
  clears it so the offer appears again.
