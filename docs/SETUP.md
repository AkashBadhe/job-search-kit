# Setup guide

## 1. Prerequisites
- Kiro IDE installed and signed in.
- Node.js (provides `npx`, needed to start the Playwright MCP server).
- Google Chrome.

## 2. Add the Playwright MCP server
1. Create `.kiro/settings/mcp.json` in this workspace.
2. Paste the contents of `docs/mcp.example.json`.
3. Change `--user-data-dir` to a folder only you use, for example `C:\Users\<you>\.playwright-profile-<name>`. The browser keeps your LinkedIn and Naukri logins there, so keep it private. It is outside this repo and must not be committed.
4. Reload MCP servers in Kiro. `.kiro/settings/mcp.json` is git-ignored.

## 3. Log in
Ask Kiro: "Open LinkedIn in the browser." Log in yourself, including any verification step. Do the same for Naukri. The agent never types passwords.

## 4. Create your profile
Ask: "Set up my profile from my resume. The file is at <path>." Kiro reads the resume, fills `profile/profile.json` from `profile/profile.example.json`, and asks you for the rest (salary, notice period, locations, declarations, self-identification). Review the file before the first run.

## 5. Trackers
Copy `tracker/referrals.example.json` to `tracker/referrals.json` and `tracker/applications.example.json` to `tracker/applications.json`, then clear the example rows. Kiro can do this when you ask "Show my tracker".

## 6. First run
1. "Find jobs": Kiro runs the collect scripts and lists matches.
2. "Check connections and draft referral messages": Kiro shows each draft and waits for your approval.
3. "Apply to jobs with no connection": the first run stops at the review page (READY) so you can check the answers.

## Troubleshooting
- A script returns "set localStorage ... first": the profile or config was not injected on the current site. Inject again on that page.
- NEED INPUT: the form asked a required question your profile does not cover. Answer it and add it to the profile.
- DAILY LIMIT REACHED: LinkedIn's Easy Apply limit. Try tomorrow.
- Selectors change when LinkedIn or Naukri update their pages. If a script stops finding cards or buttons, ask Kiro to inspect the page and adjust the script.
