# 5S Connect: setup

Allow about 30 minutes, once. You need a computer and the Google account that will own the data.
Your team only needs the app link and their Google accounts.

## 1. Put the web app online (done)

The app is at `https://five-s-connect-team.netlify.app/` and runs as a demo until step 4.
Manage it at https://app.netlify.com/projects/five-s-connect-team

## 2. Create the Google sign-in

1. Open https://console.cloud.google.com with the owner account and create a project called `5S Connect`.
2. Go to **Google Auth Platform** and choose **Get started**. Enter the app name and your email. For audience choose **External**.
3. Under **Audience**, choose **Publish app**. If you leave it in testing, only listed test users can sign in. The app asks only for name, email and profile picture.
4. Under **Clients**, choose **Create client**, type **Web application**.
5. Under **Authorised redirect URIs**, add exactly `https://five-s-connect-team.netlify.app/`, including the final `/`.
6. Create it and copy the **Client ID** (ends in `.apps.googleusercontent.com`). The client secret is not used.

## 3. Create the data store in your Drive

1. Open https://script.google.com with the same owner account and choose **New project**. Name it `5S Connect`.
2. Delete the sample code and paste in all of **google-backend/Code.gs**.
3. Near the top, replace `PASTE-YOUR-CLIENT-ID.apps.googleusercontent.com` with your Client ID. Save.
4. Select the function **setup** in the toolbar and choose **Run**. Allow the permissions. Google warns that the app is not verified because it is your own private script: choose **Advanced**, then **Go to 5S Connect**.
5. The log shows a link to your new **5S Connect** folder in Drive.
6. Choose **Deploy > New deployment > Web app**. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and copy the web app URL (ends in `/exec`).

"Anyone" lets the app reach the sign-in check. Every request is still refused unless it comes from an active team member.

## 4. Connect the two

1. Open **web/config.js** in a text editor and fill in both values:

       var APP_CONFIG = {
         apiUrl: 'https://script.google.com/macros/s/.../exec',
         googleClientId: '....apps.googleusercontent.com'
       };

2. Upload the **web** folder again to the same Netlify site (**Deploys**, then drag the folder in).
3. Open the app address and sign in with the owner account. You are the first administrator.

## 5. Add your team

1. **Plant setup**: departments, workstations, working week, holidays, email reminders.
2. **Team access > Grant access**: your own station first (edit your profile), then each person's Google address, role, workstation, shift, reminder and deadline.
3. People can also ask for access themselves: they sign in, send a request, and you decide it in **Team access**. Switch this off in **Plant setup** if you do not want it.
4. On each phone: open the link, sign in, then **Add to Home screen**.

Start with one supervisor and three to five operators for a week, and compare the reports with the paper checksheets.

## Where the data is

Drive folder **5S Connect**:

- **5S Connect data**: a Google Sheet with one tab each for members, invitations, access requests, handovers, work plans, work updates, leave, settings and the audit log.
- **Photos 2027-01** and so on: the poster and workstation photos, one folder per month.

Keep the folder private: anyone you share it with sees everything, regardless of their role in the app. You can read, filter and copy the Sheet freely. Do not rename its tabs, change its columns or sort it while people are using the app.

## Good to know

- **Changing Code.gs later**: use **Deploy > Manage deployments > Edit > New version**. This keeps the same URL.
- **Speed**: each save takes a few seconds because it goes through Google Apps Script. It suits a team of tens of people, not thousands.
- **Email limit**: a free Gmail account can send to 100 recipients a day.
- **Alarms**: the sound alarm works only while the app is open. For a closed app, use the calendar reminder (tap your initials) or email reminders.
- **Photos**: the printed date and time is when the photo was added to the app. A gallery photo can be older. This is evidence for a supervisor, not tamper-proof proof.
- **Backup**: make a copy of the Drive folder regularly.
- **Sign everyone out**: in Apps Script, **Project Settings > Script properties**, change `SESSION_SECRET`.

## For developers

- `src/core.js`: all rules (access, handover, leave, compliance). Shared by backend, demo and tests.
- `src/google.js`: the Google layer (sign-in, Sheet, Drive, mail).
- `./build.sh`: rebuilds `google-backend/Code.gs` and `web/core.js` after changing `src`.
- `node tests/run.js` and `node tests/browser.js` (needs Playwright): the checks.
