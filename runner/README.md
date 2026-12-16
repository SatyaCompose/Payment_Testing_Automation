# KWH payments dashboard

A web page for running the Playwright payment suite: choose tests on a board, watch them live, and open each test's screenshot and recording.

## Use it on your own machine

```bash
npm install && npm run runner:install   # once
npm run runner:start                    # builds, then serves http://localhost:3001
```

For working on the dashboard itself, `npm run runner:dev` serves http://localhost:5173 with live reload.

## The board

- **Rows** are test ids, **columns** are payment methods and devices. Tick rows and columns to choose what runs. The list is read from the suite when the server starts, so restart it after adding tests.
- **Click a cell** for its result, error, failure screenshot, confirmation screenshot and recording, or to run only that test.
- A chosen test always runs again. Tick *Skip tests that already have a screenshot* to continue an unfinished run.
- With more than one test at a time, guest and new-user tests run together first; logged-in tests share one account and cart, so they follow one by one.
- **Google Pay** tests, and retries that use Google Pay, are skipped unless you tick that someone is at the test machine to click Pay.
- Logged-in tests use the account shown at the top of the page, whatever `TEST_USER_EMAIL` says in `.env`.

Every run places real orders on staging. Gift card tests spend gift card balance.

## Put it on a shared machine

The server drives real browser windows and keeps a signed-in store session, so it needs an always-on computer with a desktop (Windows, macOS, or Linux with Xvfb). Serverless hosts such as Vercel cannot run it.

1. Clone the repository, run the two install commands above and `npx playwright install`, and create `.env` from `.env.example`.
2. Set these in `.env`:

   | Variable | Value |
   | --- | --- |
   | `RUNNER_PASSWORD` | 12 characters or more. The browser asks for it; any user name works. |
   | `RUNNER_HOST` | `0.0.0.0` to accept other machines. Leave it out when a tunnel or proxy runs on the same machine. |
   | `RUNNER_PORT` | Optional, default `3001`. |

3. Run `npm run runner:start` and keep it running with the machine's own service manager or Task Scheduler. On Windows it must run in a logged-in desktop session, not as a background service, or the browsers have no screen.
4. Put HTTPS in front (a tunnel, VPN or reverse proxy). Without it the password crosses the network readable.
5. Open the page, choose **Email me a code** and sign in to the store.

The server refuses to accept other machines without a password. `GET /api/health` needs none, for uptime checks.

## How it works

- `server/scopeArgs.ts` checks the request and turns it into one or two Playwright commands.
- `server/playwrightRunner.ts` runs them and reports them as a single run.
- `tests/reporters/ui-reporter.ts` prints test events, active only when `UI_REPORTER=1`.
- `server/sseBroadcaster.ts` streams events, and replays the current run to each new page so a refresh loses nothing.
- `server/catalog.ts` lists the tests and the saved screenshots and recordings.
- `server/access.ts` holds the password check and the cross-site guard.
- `src/` is the page; `src/hooks/useTestStream.ts` holds its state.

`npm run runner:test` checks, against the real suite, that every test can be started and is started once.

## Upload to Google Drive and a Doc

`google/upload.js` is an Apps Script that runs in one person's Google account. The dashboard sends it a passed test's screenshot and recording; it saves both to a Drive folder and puts the screenshot, with a link to the recording, in the Doc. Uploading the same test again replaces its picture in the Doc; the older files stay in Drive.

Tick **Add each pass to Google Drive and the Doc** for a run, or open a cell and choose **Add to Drive and Doc**.

Set up once:

1. Turn on the Apps Script API at https://script.google.com/home/usersettings.
2. Put a long random value in `.env` as `UPLOAD_SECRET`, and the same value in `runner/google/config.js` as `const UPLOAD_SECRET = '…';` (git ignores both files).
3. In `runner/google`: `npx @google/clasp login`, `npx @google/clasp create-script --title "KWH payments upload" --type standalone`, restore `appsscript.json` from git, then `npx @google/clasp push --force` and `npx @google/clasp create-deployment`. Put `https://script.google.com/macros/s/<deployment id>/exec` in `.env` as `UPLOAD_URL`.
4. In the script editor, run `setup` and allow access. It makes a demo folder and Doc.

To use another Doc, change `DOC_ID` and `FOLDER_ID` under Project Settings, Script Properties. Each test needs a table cell, on any tab, that starts with its name, such as `1.1 Credit Card, Desktop Chrome`. The script clears that cell before filling it, so never point it at a Doc that has been handed over.
