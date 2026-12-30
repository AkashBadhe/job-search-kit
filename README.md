# Job Search Kit

A Kiro workspace that helps you search for jobs, find people who can refer you, and apply, using the Playwright MCP browser tools. You upload your resume, Kiro builds a private profile, and every answer the scripts give comes from that profile.

## Warning

Automated applying and messaging may violate the terms of LinkedIn and Naukri and can get your account restricted. Use it in moderation, keep batches small, and review what is sent. You are responsible for your accounts and for every message and application made on your behalf. The kit never asks for or stores your passwords.

## What it does

- Collects matching jobs from LinkedIn and Naukri (title, location, seniority and pay filters come from your profile).
- Checks for 1st-degree connections at each company, verifies they still work there, and drafts a referral message.
- Falls back to Easy Apply / Quick apply when there is no contact or no reply within your fallback days.
- Fills Easy Apply forms from your profile. Unknown skill-years are answered 0 / No. Any other unknown required question stops the run and Kiro asks you.
- Keeps a tracker so you never apply or message twice.

## Setup

Short version below. Details are in [docs/SETUP.md](docs/SETUP.md).

1. Install [Kiro](https://kiro.dev) and Node.js, and open this folder as your workspace.
2. Copy `docs/mcp.example.json` to `.kiro/settings/mcp.json` and replace the `--user-data-dir` placeholder with a folder of your own, for example `C:\Users\<you>\.playwright-profile-<name>`.
3. Ask Kiro to open the browser. Log in to LinkedIn and Naukri yourself in that browser window.
4. In chat: "Set up my profile from my resume" and give the path to your resume. Kiro writes `profile/profile.json` and asks about anything it cannot find. See [profile/README.md](profile/README.md) for every field.
5. Copy `tracker/*.example.json` to `tracker/referrals.json` and `tracker/applications.json` (Kiro can do this).

`profile/profile.json`, your resume and the tracker files are git-ignored. Do not commit or share them.

## Using it

Ask Kiro in chat, for example:

- "Set up my profile from my resume"
- "Find jobs" (LinkedIn, Naukri, or both)
- "Check connections and draft referral messages"
- "Apply to jobs with no connection"
- "Show my tracker"

By default (`messagingMode: "ask"`) Kiro shows you each message and recipient and waits for your approval before sending.

## Interview preparation

Kiro can build a tailored interview guide for a specific job and run mock interviews, using the job description and your private profile. It works for any profession. Reference `#interview-prep` in chat to turn it on. Generated guides go to `interview-prep/` and are git-ignored. See [docs/INTERVIEW-PREP.md](docs/INTERVIEW-PREP.md).

## Layout

```
.kiro/steering/job-search-rules.md   process rules Kiro follows (always loaded)
profile/profile.example.json         profile template
profile/README.md                    field documentation
scripts/                             Playwright scripts (LinkedIn collect, apply, connections; Naukri collect)
.kiro/steering/interview-prep.md     interview prep instructions (manual, load with #interview-prep)
templates/messages.md                referral, connection note and follow-up templates
templates/interview-prep/            interview guide skeleton files
tracker/*.example.json               tracker formats
docs/                                MCP config example and setup guide
```
