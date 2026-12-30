---
inclusion: always
---

# Job search rules

These rules apply to every job-search task in this workspace. The candidate's data lives only in `profile/profile.json` (git-ignored).

## Facts and answers
- Answer only from `profile/profile.json`. Never invent facts, numbers, employers, skills or salaries.
- Unknown skill-years question: answer 0 / No, honestly.
- Any other required question the profile cannot answer: stop, show the question and its options to the user, and ask. Add the answer to the profile (with the user's approval) so it is not asked again.
- Do not handle passwords or one-time codes. The user logs in to LinkedIn and Naukri in the Playwright browser themselves.

## Process for every NEW job
1. Find the job. Do not apply yet. Check the tracker (`tracker/applications.json`, `tracker/referrals.json`) so a job is never handled twice.
2. Look for a 1st-degree connection at the company. Run `scripts/linkedin-connections.js`, or open the company's People page and the "connections who work here" link.
   The list is often stale: open the person's `/details/experience/` page and confirm the company is listed with "Present" before messaging.
3. Contact found: draft the referral message from `templates/messages.md` (job not yet applied) and attach the resume at `documents.resumePath` using `browser_file_upload`. Do not Easy Apply yet.
   - Confirm the open chat window or invite is addressed to the right person before sending.
   - `messaging.messagingMode` = `ask` (default): show the draft and the recipient, wait for the user's approval, then send. `auto`: send without asking.
4. No 1st-degree contact: optionally send a 2nd-degree recruiter or engineer a connection note (max 200 characters, template 3). Free LinkedIn accounts get about 3 personalised notes per month. Track the count in `tracker/applications.json` (`connectionNotesThisMonth`). Messaging 2nd-degree people needs Premium. Same `messagingMode` rule applies.
5. No contact at all: Easy Apply (LinkedIn) or Quick apply (Naukri).
6. Referral message sent and no reply after `messaging.fallbackDays` (default 4) days: apply directly.
7. Record every referral-route job in `tracker/referrals.json` (company, role, job URL, contact, degree, date sent, due date, status). Record every application in `tracker/applications.json`.
8. Never apply twice to the same job or to a duplicate posting of the same company and title. Jobs already applied to stay as they are: do not message or re-apply.
9. Prefer one contact per job unless the first contact is not in engineering or recruiting.

## Running the scripts
Scripts in `scripts/` are single `async (page) => { ... }` functions. Run them with the Playwright MCP tool `browser_run_code_unsafe` using its `filename` parameter. They cannot read files, so inject configuration into the page's localStorage first with `browser_evaluate`. localStorage needs a real page (for example `https://www.linkedin.com/feed/`), not `about:blank`. LinkedIn and Naukri are different origins, so inject again on each.

How to inject the profile (read the file yourself, then pass its JSON as the literal):

```js
() => { localStorage.setItem('__profile', JSON.stringify(/* contents of profile/profile.json */)); return 'ok'; }
```

Then set the script's config key the same way:

| Script | Config key | Shape |
|---|---|---|
| `scripts/linkedin-collect.js` | `__collect` | `{ "url": "<LinkedIn jobs search URL>", "max": 10 }` |
| `scripts/linkedin-apply.js` | `__batch` | `{ "url": "...", "max": 5, "submit": false }` or `{ "jobIds": ["..."], "submit": true }`, optional `skipJobIds`, `skipCompanies` |
| `scripts/linkedin-connections.js` | `__connections` | `{ "companies": ["slug"] }`, then `{ "verify": [{ "url": "<profile URL>", "company": "<name>" }] }` |
| `scripts/naukri-collect.js` | `__nk_collect` (optional) | `{ "queries": ["..."], "jobAgeDays": 15 }` |

Rules for running:
- Keep each run bounded (`max` of 5 to 10). Long single tool calls can be interrupted.
- First run of `linkedin-apply.js` for a new profile: use `"submit": false` so it stops at the review page (status READY), show the filled answers to the user, then run with `"submit": true`.
- Exclude jobs on the referral route (pending) with `skipJobIds` or `skipCompanies`.
- Result statuses: SUBMITTED, READY, ALREADY, NO-EA, NEED INPUT (ask the user), VALIDATION or STUCK (read the detail, fix the profile value, retry), DAILY LIMIT REACHED (stop for the day).
- Do not run the scripts at high volume. Automated applying can violate site terms. Keep it moderate and stop if the site shows a warning or a captcha.

## Filters
Search filters come from `profile.search` and `profile.workPreferences`: title keywords, excluded keywords, seniority, preferred and excluded locations, work modes, minimum pay. Do not apply to jobs that fail them.
