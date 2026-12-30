# Profile fields

`profile/profile.json` is your private profile. It is git-ignored and must never be committed or shared.
Create it by asking Kiro "Set up my profile from my resume", or copy `profile.example.json` and edit it.
The scripts read answers only from this file. If a value is missing (null, empty or 0), Kiro asks you instead of guessing.

| Section | Field | Meaning |
|---|---|---|
| identity | fullName, firstName, lastName, preferredName | Names as they appear on forms |
| identity | email, phone | Phone without country code |
| identity | phoneCountry | Label as shown in LinkedIn's dropdown, for example `India (+91)` |
| identity | phoneType | Value for a "phone type" dropdown, for example `Mobile` |
| identity | linkedinUrl, portfolioUrl | Used for URL fields. The portfolio falls back to LinkedIn |
| location | city, state, country, postalCode, addressLine | Home address fields |
| professional | headline, currentTitle, currentEmployer | Current position |
| professional | totalYears | Total years of professional experience |
| professional | skills | Map of skill to whole years. A skill listed as 0 is answered "0 / No". Skills not listed are also answered 0 / No when a question asks about experience with them |
| professional | skillAliases | Other spellings per skill, for example `"Skill": ["Skill.js"]` |
| professional | employerHistory | Past and current employers, used for "have you worked for X" questions |
| professional | education | List, highest first: level (short word used to pick dropdown options), degree, field, school, year |
| professional | certifications | List of names. An empty list means "not filled in": certification questions then stop and ask |
| compensation | currency, unit | Documentation only. Amounts are annual, in full currency units |
| compensation | currentCtc, expectedCtc | Annual amounts. If a question says lakhs or LPA the script converts (divides by 100000) |
| compensation | noticePeriodDays, currentlyServingNotice | Notice period and whether you are serving it |
| workPreferences | workAuthorization | Countries you may work in without sponsorship |
| workPreferences | needsSponsorship, willingToRelocate, willingToTravelPercent, openToContract | Yes/no style answers |
| workPreferences | preferredLocations, excludedLocations | Place names. Excluded ones are filtered out of searches and answered "No" |
| workPreferences | workModes | Any of `remote`, `hybrid`, `onsite` |
| search | targetTitles | Job titles to search for (also Naukri search queries) |
| search | titleKeywords | Words that must appear in a job title. Defaults to the words in targetTitles |
| search | excludeTitleKeywords, juniorKeywords | Titles containing these are skipped |
| search | seniorityKeywords, requireSeniority | When requireSeniority is true a title must contain one of these |
| search | minExpectedCtcForFilters | Annual amount. Jobs showing a lower pay range are skipped, and Naukri's salary buckets start here |
| search | maxApplicationsPerRun | Cap per script run (default 10) |
| search | acceptTermsCheckboxes | true lets the script tick consent/terms boxes. Default false (it asks) |
| documents | resumePath | Local path of your resume. Used for referral messages (browser file upload) |
| documents | coverLetter, pitch | Text used for "why are you interested" style questions. Write them yourself |
| messaging | messagingMode | `ask` (default): show each draft and wait for approval. `auto`: send without asking |
| messaging | fallbackDays | Days to wait for a referral reply before applying directly (default 4) |
| answers | referredBy, howDidYouHear, hasOtherOffers, communicationRating, englishLevel, leadershipSummary, scaleSummary, cloudSummary, toolsSummary | Optional text for questions that need a judgement. Null means ask |
| declarations | conflictOfInterest, restrictionsOrRelatives, criminalOrDisciplinary | true/false. Null means ask |
| interviewPrep | preferredPrepHoursPerDay | Optional. Hours per day you can study. Sets the pace of the prep plan |
| interviewPrep | stories | Optional list of real examples (title, themes, situation, task, action, result). Used for STAR stories. Leave empty to be asked |
| selfIdentification | gender, raceEthnicity, veteranStatus, disabilityStatus, other | Default "Prefer not to say" (matched to the form's decline option) |

Keys that start with `_` are comments and are ignored.
