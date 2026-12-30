---
inclusion: manual
---

# Interview preparation

Load this file by typing `#interview-prep` in chat. It tells you how to build an interview preparation guide for one job and how to run mock interviews. It works for any profession.

## Inputs
- Job description (JD): a link or pasted text.
- `profile/profile.json` (private, git-ignored). Read `professional`, `search`, `documents` and the optional `interviewPrep` block.
- Optionally the resume at `documents.resumePath`.

## Output location
`interview-prep/<company>-<role-slug>/` (lowercase, hyphens). This folder is git-ignored. Never write guide content anywhere else in the repo.

## Building a guide
1. Save the JD verbatim to `interview-prep/<company>-<role-slug>/job-description.md`. If a link is given, fetch the page and copy the text. Never fabricate or paraphrase JD text. If the page cannot be fetched (login wall, blocked), ask the user to paste it.
2. Decide from the JD whether the role is technical (software, data, infrastructure, hardware and similar) or non-technical (sales, marketing, finance, design, operations, HR, and so on). Choose sections accordingly:
   - Technical: system design, coding and fundamentals, quality and non-functional topics.
   - Non-technical: case study, portfolio or work-sample review, domain knowledge, role-relevant quality and compliance topics.
3. Copy the files from `templates/interview-prep/` into the output folder and fill them from the JD, the profile and the resume. Drop or rewrite sections that do not fit the role. Include `07-leadership.md` only for senior or people-leading roles.
4. Build the day-by-day plan in `README.md` from `interviewPrep.preferredPrepHoursPerDay` (ask if missing) and the interview date if known.

## Honesty rule
- Never invent experience, numbers, employers, projects, tools or outcomes.
- In `01-role-analysis.md`, map every JD requirement to evidence from the profile or resume and rate it Strong, Partial or Gap.
- For each Partial or Gap give an honest talking point (what the user has done that is closest, and a plain statement of the limit) and a study plan with concrete topics and time.
- Where only the user knows the detail (metrics, team size, outcome, dates), write `[FILL IN]`. Do not guess.
- Stories in `03-stories.md` use real material from the profile or resume only. If `interviewPrep.stories` has entries, use them. Otherwise leave slots with `[FILL IN]` and ask the user questions to complete them ("Fill in my stories").

## Interview process information
- If web search is available, search for the company's interview process (rounds, format, typical questions) and cite each source with a link.
- Paraphrase. Quote at most about 30 words from any one source.
- Mark anything you could not confirm as "typical, confirm with recruiter".
- Never present guesses as facts about a specific company.

## Privacy
- Do not write phone numbers, email addresses, home addresses, or current or expected salary numbers into guide files. Refer to them as "your current figure" or "your target".
- Compensation research in `10-compensation-and-logistics.md` lists public sources and questions to ask. Put market ranges there only if they come from a cited public source, and record the source and date.
- Do not copy the profile into the guide. Use only what the guide needs.

## Mock interview mode
Triggered by requests such as "Run a mock <round> interview for <company> <role>".
1. Confirm the round (for example recruiter screen, technical, design or case, behavioral, hiring manager) and the length. Read the matching guide files first.
2. Act as the interviewer. Ask one question at a time and wait for the answer. Use realistic follow-ups that probe depth, trade-offs and numbers.
3. Do not answer for the candidate and do not hint unless asked. If the candidate says "hint" or "give me a model answer", provide it and note that it was assisted.
4. At the end (or when asked "Score my answer"), score each answer 1 to 5 with the rubric in `09-mock-interview.md`, then give concrete improvement points: what was missing, a sharper phrasing, and one thing to practice next.
5. Append a short entry to `09-mock-interview.md` in the output folder: date, round, scores, top improvements.
6. Never invent facts about the candidate's background in feedback. If an answer uses a claim that is not in the profile, flag it and ask if it is true.
