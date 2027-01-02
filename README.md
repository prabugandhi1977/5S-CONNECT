# 5S Connect

Daily 5S checksheets with photo evidence, shift handover, work plans, work updates, leave and compliance reports for a machine-building shop floor.
People sign in with Google. Data is kept in a Google Sheet and photo folders in the owner's Google Drive.

- `web/`: the web app (static files, hosted on Netlify)
- `google-backend/Code.gs`: the backend to paste into Google Apps Script (built file, do not edit)
- `src/`: the rules and the Google layer that `Code.gs` is built from
- `tests/`: rule tests and a full browser run with Google simulated

The front page grows a leaf for each verified checksheet, the Footprint board counts paper kept and leaks reported, and the handover includes a green machine check (power, air, leaks, waste). These are counts of records, not measured savings.

Machine, job and project numbers can be scanned from a QR code or barcode. Pictures are read on the phone by `web/scan.js` and [ZXing](https://github.com/zxing-js/library) (MIT), and are not uploaded.

Setup is in [SETUP.md](SETUP.md).

    ./build.sh              # after changing src
    node tests/run.js
    node tests/browser.js   # needs Playwright
    node tests/scan.js      # needs Playwright and ffmpeg

The addresses in `web/config.js` are public by design. Never commit a Google client secret or the script's `SESSION_SECRET`.
## Issues and project list

- **Issues** holds issues and pending work against a scanned project or machine, with an owner, target date, status, proof files (photo, PDF, Word, Excel, PowerPoint, 5 MB each) and a history. Operators see what they raised, what they own and what is with their team; supervisors and administrators see all.
- **Escalate** sends it to the supervisors, then to the administrators, by email. A supervisor's escalation goes straight to the administrators. Plant setup can also escalate overdue issues each morning.
- **Project list** maps a code to its FG code, project name, year, assembly and machine, so one scan fills in every field. Paste it from Excel.

