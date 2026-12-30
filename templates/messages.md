# Message templates

Placeholders: `{firstName}` (recipient), `{role}`, `{company}`, `{location}`, `{yearsExperience}`, `{keySkills}`, `{currentTitle}`.
Fill them from `profile/profile.json` and the job. Keep the tone short, plain and human. Never claim anything that is not in the profile.

## 1. Referral message, 1st-degree, job not yet applied (attach resume)

Hi {firstName}, hope you're doing well!

I came across the {role} opening at {company} in {location} and haven't applied yet. Would you be open to referring me?

Quick background: {yearsExperience} years of experience, currently {currentTitle}. Key skills: {keySkills}.

Resume attached. Happy to share the job link or anything else that helps. Thanks a lot!

## 2. Referral message, already applied (ask them to flag the application)

Hi {firstName}, hope you're doing well!

I applied for the {role} role at {company} in {location} and wanted to ask whether you could flag my application to the recruiter or hiring manager.

Quick background: {yearsExperience} years of experience, currently {currentTitle}. Key skills: {keySkills}.

Resume attached. Happy to share the job link or anything else that helps. Thanks a lot!

## 3. Connection note, 2nd-degree (max 200 characters)

Hi {firstName}, I'm a {currentTitle} ({yearsExperience} yrs, {keySkills}). I'm interested in the {role} role at {company}. Would you be open to referring me? Thanks!

Count the characters after filling the placeholders. If it is over 200, shorten `{keySkills}`.

## 4. Follow-up (after fallbackDays with no reply, sent once)

Hi {firstName}, a quick follow-up on my earlier note about the {role} role at {company}. No worries if it isn't possible. I'll go ahead and apply directly. Thanks for your time!
