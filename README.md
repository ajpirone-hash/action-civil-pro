# Action Civil PRO (desktop trial)

A Windows program for the Action Civil Department: bids, change orders, revisions, files, project manager and backups. It runs on one PC, works offline and needs no admin rights.

Built from the Action Project PRO web app (plumbing). The screens in `renderer/index.html` come from that app; `scripts/civilize.py` records the civil changes made to it.

## Where things live
- Data: `%APPDATA%\Action Civil PRO\civil.sqlite` (a local database, kept out of OneDrive on purpose).
- Rates & settings shows the exact path and has an Open folder button.
- Export backup / Import backup use the same JSON format as the web app.

## Install
Run `Action Civil PRO Setup <version>.exe`. It installs for your user only (no admin) and adds Start menu and desktop shortcuts.
The program is not code-signed yet, so Windows SmartScreen shows "Windows protected your PC" the first time. Click **More info**, then **Run anyway**. You only do this once per version.

## Updates
When a new Release is published on GitHub, the program downloads it in the background and asks "Update ready, restart?". It never restarts on its own.

## Developing
```
npm install
npm start          # run the program
npm test           # unit tests
npm run e2e        # end-to-end smoke test (needs a display; on Linux use xvfb-run)
```
Pushing a tag `v<version>` builds the installer on GitHub and publishes the Release.
