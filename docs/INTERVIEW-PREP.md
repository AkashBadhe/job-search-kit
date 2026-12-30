# Interview preparation

Kiro can build an interview preparation guide for a specific job and run mock interviews with you. It uses the job description, your private profile (`profile/profile.json`) and, optionally, your resume. It works for any profession. Software-specific sections (system design, coding) appear only for technical roles. Other roles get equivalents such as case studies, portfolio review and domain knowledge.

## Turn it on
The steering file `.kiro/steering/interview-prep.md` has `inclusion: manual`. It loads only when you reference it in chat with `#interview-prep`. Start your message with it, for example:

`#interview-prep Create an interview prep guide for <job link>`

## Example prompts
- "#interview-prep Create an interview prep guide for <job link>"
- "#interview-prep Create an interview prep guide for this job" followed by the pasted job description
- "#interview-prep Fill in my stories" (Kiro asks you questions and completes the STAR stories from your answers)
- "#interview-prep Run a mock technical interview for <company> <role>"
- "#interview-prep Run a mock behavioral interview for <company> <role>"
- "#interview-prep Score my answer" (after you paste or type an answer)

## What you get
Files are written to `interview-prep/<company>-<role-slug>/`:

| File | Content |
|---|---|
| job-description.md | The job description, saved as published |
| README.md | Index and day-by-day plan |
| 01-role-analysis.md | Each requirement mapped to your evidence, rated Strong / Partial / Gap, with plans for gaps |
| 02-interview-process.md | Rounds and format, with cited sources |
| 03-stories.md | STAR stories mapped to the job's themes |
| 04-role-specific-design-or-case.md | System design framework, or case / portfolio framework |
| 05-skills-prep.md | Coding and fundamentals, or domain knowledge checklist |
| 06-quality-cheatsheet.md | Quality and non-functional topics for the role |
| 07-leadership.md | Senior roles only: influence, written proposals, mentoring |
| 08-questions-to-ask.md | Questions for each interviewer |
| 09-mock-interview.md | Mock format, scoring rubric, session log |
| 10-compensation-and-logistics.md | How to research pay and discuss it |

Templates live in `templates/interview-prep/`.

## How Kiro treats your information
- It never invents experience, numbers, employers or projects. Details only you know are marked `[FILL IN]`.
- Job description text is copied as published. If the page cannot be fetched, Kiro asks you to paste it.
- Interview process facts come from cited sources when web search is available. Anything unconfirmed is marked "typical, confirm with recruiter".
- In mock interviews Kiro asks one question at a time, does not answer for you unless you ask, then scores each answer from 1 to 5 and lists concrete improvements.

## Privacy
- `interview-prep/` is git-ignored, so generated guides stay on your machine. Only `templates/interview-prep/` is tracked.
- Guides do not contain your phone, email, address or salary numbers. Keep it that way if you edit them.
- Before sharing a guide with anyone, read it for company-confidential details from your current employer.

## Optional profile settings
The `interviewPrep` block in `profile/profile.json` is optional. See [profile/README.md](../profile/README.md).
