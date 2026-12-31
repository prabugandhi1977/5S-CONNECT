# 5S Connect

Daily 5S checksheets with photo evidence, shift handover, work plans, work updates, leave and compliance reports for a machine-building shop floor.
People sign in with Google. Data is kept in a Google Sheet and photo folders in the owner's Google Drive.

- `web/`: the web app (static files, hosted on Netlify)
- `google-backend/Code.gs`: the backend to paste into Google Apps Script (built file, do not edit)
- `src/`: the rules and the Google layer that `Code.gs` is built from
- `tests/`: rule tests and a full browser run with Google simulated

Machine, job and project numbers can be scanned from a QR code or barcode. Pictures are read on the phone by `web/scan.js` and [ZXing](https://github.com/zxing-js/library) (MIT), and are not uploaded.

Setup is in [SETUP.md](SETUP.md).

    ./build.sh              # after changing src
    node tests/run.js
    node tests/browser.js   # needs Playwright
    node tests/scan.js      # needs Playwright and ffmpeg

The addresses in `web/config.js` are public by design. Never commit a Google client secret or the script's `SESSION_SECRET`.
