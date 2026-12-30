async (page) => {
  // LinkedIn Easy Apply batch engine. Run with Playwright MCP `browser_run_code_unsafe` (filename parameter).
  // Reads two localStorage keys on a linkedin.com page (inject them first, see .kiro/steering/job-search-rules.md):
  //   '__profile' = contents of profile/profile.json
  //   '__batch'   = { url, max, submit, jobIds, skipJobIds, skipCompanies }
  //     url           LinkedIn jobs search URL (Easy Apply filter on). Used in search mode.
  //     jobIds        array of LinkedIn job IDs. If present, only those jobs are processed (jobIds mode).
  //     max           max applications this run (default: profile.search.maxApplicationsPerRun, else 10)
  //     submit        true = press "Submit application". Anything else = stop at the review page and report READY.
  //     skipJobIds    job IDs never to touch (referral route, already applied)
  //     skipCompanies company names never to touch (referral route pending)
  // Every answer comes from the profile. Unknown skill-years questions are answered 0 / No honestly.
  // Any other unknown required question stops the job with status NEED INPUT so the user can be asked.
  const load = k => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const cfg = await load('__batch');
  const P = await load('__profile');
  if (!cfg) return 'set localStorage __batch first';
  if (!P) return 'set localStorage __profile first (inject profile/profile.json)';

  // ---------- profile helpers ----------
  const g = (path, d) => { const v = path.split('.').reduce((a, k) => (a == null ? a : a[k]), P); return v === undefined || v === null || v === '' ? d : v; };
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);
  const kwRe = arr => arr.length ? new RegExp('(?<![A-Za-z0-9])(?:' + arr.map(k => esc(k.trim()).replace(/[\s-]+/g, '.?')).join('|') + ')(?![A-Za-z0-9])', 'i') : null;
  const pos = v => (typeof v === 'number' && v > 0 ? v : null);
  const yn = b => (b === null || b === undefined ? null : b ? 'Yes' : 'No');
  const isLakh = q => /lpa|lakh|lac\b|lacs/i.test(q);
  const money = (v, q) => (v == null ? null : isLakh(q) ? String(+(v / 100000).toFixed(2)) : String(v));
  const pad = n => String(n).padStart(2, '0');
  const fmtDate = d => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
  const mention = (q, arr) => list(arr).some(x => new RegExp('(?<![A-Za-z])' + esc(x) + '(?![A-Za-z])', 'i').test(q));

  const cur = pos(g('compensation.currentCtc')), exp = pos(g('compensation.expectedCtc'));
  const unitLabel = q => (isLakh(q) ? 'LPA' : g('compensation.currency', ''));
  const notice = typeof g('compensation.noticePeriodDays') === 'number' ? g('compensation.noticePeriodDays') : null;
  const serving = g('compensation.currentlyServingNotice');
  const city = g('location.city', ''), country = g('location.country', '');
  const preferred = list(g('workPreferences.preferredLocations', [])), excluded = list(g('workPreferences.excludedLocations', []));
  const modes = list(g('workPreferences.workModes', [])).map(x => x.toLowerCase());
  const authCountries = list(g('workPreferences.workAuthorization', []));
  const relocate = g('workPreferences.willingToRelocate');
  const travel = g('workPreferences.willingToTravelPercent');
  const total = pos(g('professional.totalYears'));
  const edu = (g('professional.education', []) || [])[0] || {};
  const certs = list(g('professional.certifications', []));
  const history = list(g('professional.employerHistory', []));
  const ans = k => g('answers.' + k, null);
  const decl = k => { const v = g('declarations.' + k); return typeof v === 'boolean' ? v : null; };
  const sid = k => g('selfIdentification.' + k, 'Prefer not to say');

  // skill rules built from profile.professional.skills (+ skillAliases)
  const skills = g('professional.skills', {}) || {}, aliases = g('professional.skillAliases', {}) || {};
  const skillRules = Object.entries(skills).filter(([k]) => !k.startsWith('_')).map(([name, yrs]) => {
    const names = [name, ...list(aliases[name])];
    const y = Number(yrs) || 0;
    return [new RegExp('(?<![A-Za-z0-9+#])(?:' + names.map(esc).join('|') + ')(?![A-Za-z0-9+#])', 'i'), String(y), y > 0 ? 'Yes' : 'No'];
  });

  // Work authorization: answer Yes only with evidence from the profile.
  //  - the question names a country listed in workPreferences.workAuthorization, or
  //  - the question asks about the country you live in, and location.country is listed.
  // Anything else (an unlisted country, or "the country where this job is located") returns null,
  // so the run stops with NEED INPUT and the user answers it.
  const RESIDENCE_Q = /country (you|where you) (currently )?(reside|live)|country of residence|your (current )?country/i;
  const authAnswer = q => {
    if (!authCountries.length) return null;
    if (mention(q, authCountries)) return 'Yes';
    if (RESIDENCE_Q.test(q) && country && mention(country, authCountries)) return 'Yes';
    return null;
  };
  const locAnswer = q => (mention(q, excluded) ? (city ? 'No' : null) : 'Yes');
  const LOCNAMES = kwRe(excluded.concat(preferred, city ? [city] : []));

  // GENERIC / PLAIN_YEARS: total-career questions. "N+ years" about anything else is a skill question (0 / No when unlisted).
  const SKILLQ = /experience|worked|hands.?on|proficien|knowledge|expertise|familiar|exposure/i;
  const GENERIC = /software|professional|overall|total|industry|work experience\??\*?$|relevant/i;
  const PLAIN_YEARS = /^(?:do you have |have you |do you possess )?(?:at least |a minimum of )?\d+\+? years?(?: of)?(?: (?:professional|work|total|overall|relevant))? experience\??\*?$/i;

  // Rule = [questionRegex, textAnswer, choiceAnswer]. Answers may be functions of the question. null = not known.
  const rules = [
    [/current and expected (ctc|salary|compensation)/i, q => (cur && exp ? `Current: ${money(cur, q)} ${unitLabel(q)}, Expected: ${money(exp, q)} ${unitLabel(q)}` : null), null],
    [/expected.*(ctc|salary|compensation|package|pay)|desired.*(salary|compensation|pay)|salary expectation|salary.*expect|\bectc\b/i, q => money(exp, q), null],
    [/current.*(ctc|salary|compensation|package|pay)|fixed ctc|\bcctc\b/i, q => money(cur, q), null],
    [/current or most recent employer|current employer|current company|current organi[sz]ation/i, g('professional.currentEmployer', null), null],
    [/current (job )?title|current designation|current role\b/i, g('professional.currentTitle', null), null],
    [/join within (\d+) days/i, q => { const n = +(q.match(/join within (\d+) days/i) || [])[1]; return notice == null ? null : yn(notice <= n); }, q => { const n = +(q.match(/join within (\d+) days/i) || [])[1]; return notice == null ? null : yn(notice <= n); }],
    [/last working day|\blwd\b/i, notice == null ? null : `Notice period is ${notice} days`, null],
    [/serving (your )?notice/i, yn(serving), yn(serving)],
    [/days left|how many days (are )?remaining/i, serving === false ? '0' : null, null],
    [/start date|joining date|available to start/i, () => { if (notice == null) return null; const d = new Date(); d.setDate(d.getDate() + notice); return fmtDate(d); }, null],
    [/notice|how soon|earliest/i, notice == null ? null : String(notice), notice == null ? null : String(notice)],
    [/today'?s date|^date\*?$/i, () => fmtDate(new Date()), null],
    [/\breferred\b|\breferral\b|\brefer(red)? by\b/i, ans('referredBy'), ans('referredBy') ? 'Yes' : null],
    [/sponsor|visa/i, yn(g('workPreferences.needsSponsorship')), yn(g('workPreferences.needsSponsorship'))],
    [/legally permitted|eligible to work|authori[sz]ed to work|right to work|work permit|countries.*(authori|work)/i,
      authAnswer, authAnswer],
    [/hourly rate|independent contractor|contract role|c2c|c2h|freelanc/i, yn(g('workPreferences.openToContract')), yn(g('workPreferences.openToContract'))],
    [/offer in hand|other offers?|holding.*offer/i, yn(ans('hasOtherOffers')), yn(ans('hasOtherOffers'))],
    [/ever worked for|previously (worked|employed)|former employee/i, q => (history.length ? (mention(q, history) ? 'Yes' : 'No') : null), q => (history.length ? (mention(q, history) ? 'Yes' : 'No') : null)],
    [/outside business|conflict of interest|moonlight|other (current )?employment|board role/i, yn(decl('conflictOfInterest')), yn(decl('conflictOfInterest'))],
    [/restriction|non-?compete|employed by|current user|related to|relative/i, yn(decl('restrictionsOrRelatives')), yn(decl('restrictionsOrRelatives'))],
    [/convicted|criminal|disciplin/i, yn(decl('criminalOrDisciplinary')), yn(decl('criminalOrDisciplinary'))],
    // location questions
    [/where.*(based|reside|located|live)|current(ly)? (reside|location)|current location/i, [city, g('location.state', ''), country].filter(Boolean).join(', ') || null, city || null],
    [/relocation or travel|relocate.*specify|preferred location/i, preferred.length ? (relocate === false ? 'Not open to relocation. Preferred: ' : 'Preferred: ') + preferred.join(', ') : null, yn(relocate)],
    [/relocat/i, q => (mention(q, excluded) ? 'No' : yn(relocate)), q => (mention(q, excluded) ? 'No' : yn(relocate))],
    [/\btravel/i, typeof travel === 'number' ? (travel > 0 ? `Yes, up to ${travel}%` : 'No') : null, typeof travel === 'number' ? (travel > 0 ? 'Yes' : 'No') : null],
    [{ test: q => /commut|hybrid|on-?site|office|work from|reliable transport|remote/i.test(q) && !/\b(experience|years?|proficien\w*|skilled|knowledge)\b|microsoft office|ms office|office (suite|365)/i.test(q) },
      q => { if (!modes.length) return null; if (/hybrid/i.test(q)) return yn(modes.includes('hybrid')); if (/remote|work from home/i.test(q)) return yn(modes.includes('remote')); return yn(modes.includes('onsite') || modes.includes('on-site')); },
      q => { if (!modes.length) return null; if (/hybrid/i.test(q)) return yn(modes.includes('hybrid')); if (/remote|work from home/i.test(q)) return yn(modes.includes('remote')); return yn(modes.includes('onsite') || modes.includes('on-site')); }],
    // question names a place from the profile: excluded place = No, preferred or home place = Yes
    ...(LOCNAMES ? [[LOCNAMES, locAnswer, locAnswer]] : []),
    // free-text answers supplied by the user
    [/^(?!.*(ctc|salary|compensation|lpa|notice|how many|years)).*(\bwhy\b|attracted|interested in (this|working|joining)|reason for|motivat|tell us about|briefly describe|describe (a|your|the)|explain (a|your|why|how))/i, g('documents.pitch', null), null],
    [/rate your communication|communication skills/i, ans('communicationRating'), ans('communicationRating')],
    [/english/i, ans('englishLevel'), ans('englishLevel')],
    [/managed teams|team size|lead(ing)? a team|how many (people|engineers)/i, ans('leadershipSummary'), ans('leadershipSummary') ? 'Yes' : null],
    [/small-scale and large-scale|large-scale|at scale/i, ans('scaleSummary'), ans('scaleSummary') ? 'Yes' : null],
    [/cloud platforms?.*(deploy|experience|hands)|deploy.*cloud/i, ans('cloudSummary'), ans('cloudSummary') ? 'Yes' : null],
    [/certification/i, certs.length ? certs.join(', ') : null, certs.length ? 'Yes' : null],
    [/highest (completed )?degree|qualification|education degree|^degree\*?$|highest (level of )?education/i,
      edu.degree ? [edu.degree, edu.field && 'in ' + edu.field, edu.school && `(${edu.school}${edu.year ? ', ' + edu.year : ''})`].filter(Boolean).join(' ') : null, edu.level || edu.degree || null],
    [/^school|university|college/i, edu.school || null, null],
    // self identification: default is to decline
    [/gender|sex\b/i, sid('gender'), sid('gender')],
    [/race|ethnic/i, sid('raceEthnicity'), sid('raceEthnicity')],
    [/veteran|military/i, sid('veteranStatus'), sid('veteranStatus')],
    [/disabilit/i, sid('disabilityStatus'), sid('disabilityStatus')],
    [/sexual orientation|pronoun/i, sid('other'), sid('other')],
    // skills from the profile (years per skill)
    ...skillRules,
    [{ test: q => /(\d+)\+? years/i.test(q) && (GENERIC.test(q) || PLAIN_YEARS.test(q.trim())) }, q => { const n = +(q.match(/(\d+)\+? years/i) || [])[1]; return total == null ? null : yn(total >= n); }, q => { const n = +(q.match(/(\d+)\+? years/i) || [])[1]; return total == null ? null : yn(total >= n); }],
    [/tools|platforms|technologies (are you )?proficient|primary technologies|tech(nical)? skills|tech stack|which framework|primary (frontend )?framework/i, ans('toolsSummary'), ans('toolsSummary') ? 'Yes' : null],
    [/(experience|years).*(with|in|using|on) (?!software|the industry|it\b|product|total|overall)\S/i, '0', 'No'],
    [/(total|overall|professional|industry|relevant).*experience|years of (professional |work |relevant )?experience|how many years/i, total == null ? null : String(total), total == null ? null : 'Yes'],
    // identity and contact
    [/country code|phone.*country/i, g('identity.phoneCountry', null), g('identity.phoneCountry', null)],
    [/secondary phone/i, null, null],
    [/phone( number)?\*?$|mobile( number)?\*?$/i, g('identity.phone', null), null],
    [/^type\*?$/i, null, g('identity.phoneType', null)],
    [/e-?mail/i, g('identity.email', null), g('identity.email', null)],
    [/preferred (first )?name/i, g('identity.preferredName', g('identity.firstName', null)), null],
    [/first and last name|full name|signature|^name\*?$/i, g('identity.fullName', null), null],
    [/first name/i, g('identity.firstName', null), null],
    [/last name|surname/i, g('identity.lastName', null), null],
    [/linkedin/i, g('identity.linkedinUrl', null), null],
    [/website|portfolio|github/i, g('identity.portfolioUrl', g('identity.linkedinUrl', null)), null],
    [/address/i, g('location.addressLine', null), null],
    [/postal|zip|pin ?code/i, g('location.postalCode', null), null],
    [/state|province/i, g('location.state', null), null],
    [/country/i, country || null, country || null],
    [/city|location/i, city || null, null],
    [/hear about|how did you (find|learn)|source/i, ans('howDidYouHear') || 'LinkedIn', ans('howDidYouHear') || 'LinkedIn'],
    [/consent|privacy|agree|acknowledge|terms|confirm/i, null, g('search.acceptTermsCheckboxes', false) ? 'Yes' : null],
  ];
  const rv = (x, q) => (typeof x === 'function' ? x(q) : x);
  const pick = q => {
    const r = rules.find(x => x[0].test(q));
    if (r) return [r[0], rv(r[1], q), rv(r[2], q)];
    if (SKILLQ.test(q) && !GENERIC.test(q)) return [null, '0', 'No']; // unknown skill: honest 0 / No
    return undefined;
  };

  // ---------- option matching ----------
  const DECLINE = /prefer not|decline|not wish|do not wish|don.?t wish|choose not|rather not/i;
  const findOpt = (opts, want) => {
    if (want == null) return -1;
    const w = String(want).toLowerCase();
    let i = opts.findIndex(o => o.toLowerCase() === w);
    if (i < 0 && DECLINE.test(w)) i = opts.findIndex(o => DECLINE.test(o));
    if (i < 0) i = opts.findIndex(o => o && o.toLowerCase().includes(w));
    return i;
  };
  const numericIdx = (opts, w, preferHigher) => {
    const nums = opts.map((o, i) => ({ i, n: (o.match(/\d+/) || [])[0] })).filter(x => x.n != null).map(x => ({ i: x.i, n: +x.n }));
    const ge = nums.filter(x => x.n >= w).sort((a, b) => a.n - b.n), le = nums.filter(x => x.n <= w).sort((a, b) => b.n - a.n);
    const hit = preferHigher ? (ge[0] || le[0]) : (le[0] || ge[0]);
    return hit ? hit.i : -1;
  };
  const chooseIdx = (opts, r, q) => {
    if (!r) return -1;
    const [, text, choice] = r;
    if (text && /^\d+$/.test(text) && opts.some(o => /\d/.test(o))) {
      const i = numericIdx(opts, +text, /notice/i.test(q));
      if (i >= 0) return i;
    }
    let i = findOpt(opts, choice);
    if (i < 0) i = findOpt(opts, text);
    return i;
  };

  // ---------- search filters (all from profile.search / workPreferences) ----------
  const S = P.search || {};
  const titleKw = list(S.titleKeywords).length ? list(S.titleKeywords) : list(S.targetTitles).flatMap(t => t.split(/\s+/)).filter(w => w.length > 2);
  const TITLE_OK = kwRe(titleKw), EXCLUDE = kwRe(list(S.excludeTitleKeywords));
  const SENIOR = kwRe(list(S.seniorityKeywords));
  const JUNIOR = kwRe(list(S.juniorKeywords).length ? list(S.juniorKeywords) : ['junior', 'jr', 'fresher', 'trainee', 'intern', 'entry level']);
  const BADLOC = kwRe(excluded), GOODLOC = kwRe(preferred);
  const minPay = pos(S.minExpectedCtcForFilters);
  const skipCo = kwRe(list(cfg.skipCompanies));
  const skipIds = new Set((cfg.skipJobIds || []).map(String));
  const MULT = { m: 1e6, l: 1e5, k: 1e3 };

  const dump = d => d.evaluate(root => {
    const txt = e => (e?.innerText || '').trim().replace(/\s+/g, ' ');
    const qOf = e => {
      if (e.labels?.[0]) return txt(e.labels[0]);
      const lb = e.getAttribute('aria-labelledby');
      if (lb) { const s = lb.split(' ').map(id => txt(document.getElementById(id))).join(' ').trim(); if (s) return s; }
      if (e.getAttribute('aria-label')) return e.getAttribute('aria-label');
      let n = e; for (let i = 0; i < 5 && n; i++) { n = n.parentElement; const p = [...(n?.querySelectorAll('p, label, legend, span') || [])].find(x => txt(x) && !/^\d+\/\d+|characters$/.test(txt(x))); if (p) return txt(p); }
      return '';
    };
    const out = [];
    root.querySelectorAll('input[type=text], input[type=number], input:not([type]), textarea').forEach((e, i) => { e.dataset.k = 't' + i; out.push({ k: 't' + i, kind: 'text', q: qOf(e), v: e.value, req: e.required, num: /numeric/i.test(e.id) || e.type === 'number' }); });
    root.querySelectorAll('select').forEach((e, i) => { e.dataset.k = 's' + i; out.push({ k: 's' + i, kind: 'select', q: qOf(e), v: e.selectedIndex > 0 ? e.options[e.selectedIndex].text : '', opts: [...e.options].map(o => o.text), req: e.required }); });
    const seen = new Set();
    root.querySelectorAll('input[type=radio]').forEach(r => {
      if (seen.has(r.name)) return; seen.add(r.name);
      const all = [...root.querySelectorAll(`input[type=radio][name="${CSS.escape(r.name)}"]`)];
      const gr = r.closest('[role=radiogroup], fieldset');
      const q = r.getAttribute('aria-label') || txt(gr?.querySelector('legend')) || txt(gr?.parentElement?.querySelector('p'));
      out.push({ k: r.name, kind: 'radio', q, v: all.some(x => x.checked) ? 'set' : '', opts: all.map(x => txt(x.closest('div')?.parentElement)) });
    });
    root.querySelectorAll('input[type=checkbox]').forEach((c, i) => { c.dataset.k = 'c' + i; out.push({ k: 'c' + i, kind: 'check', q: txt(c.closest('div')?.parentElement?.parentElement), v: c.checked, req: c.required }); });
    return out;
  });

  const fillDialog = async (d) => {
    const log = [];
    for (let step = 0; step < 12; step++) {
      const fields = await dump(d);
      fields.forEach(f => { f.q = (f.q || '').replace(/^\s*\d+\s*[.)]\s*/, '').trim(); });
      const unknown = [];
      for (const f of fields) {
        if (f.kind === 'radio' && /resume|\.pdf/i.test(f.q + f.opts.join())) continue;
        if (f.v && f.v !== '') continue;
        const r = pick(f.q);
        if (f.kind === 'text') {
          let val = r && r[1];
          if (val == null || val === '') { if (f.req) unknown.push(f.q); continue; }
          if (f.num || /enter a number|numbers? only/i.test(f.q)) {
            const m = String(val).match(/\d+(\.\d+)?/);
            if (!m) { unknown.push(f.q); continue; }
            val = m[0];
          }
          const el = d.locator(`[data-k="${f.k}"]`);
          const isTypeahead = await el.evaluate(e => e.getAttribute('role') === 'combobox' || e.getAttribute('aria-autocomplete') === 'list').catch(() => false);
          if (isTypeahead) {
            await el.fill(''); await el.pressSequentially(String(val), { delay: 80 });
            await page.waitForTimeout(1500);
            const opt = page.getByRole('option').filter({ hasText: new RegExp(esc(String(val).split(',')[0].trim()), 'i') }).first();
            if (await opt.count()) await opt.click().catch(() => {});
            else { await el.press('ArrowDown').catch(() => {}); await el.press('Enter').catch(() => {}); }
          } else {
            await el.fill(String(val));
            await page.waitForTimeout(350);
          }
          log.push(`T ${f.q.slice(0, 80)} => ${val}`);
        } else if (f.kind === 'select') {
          const idx = chooseIdx(f.opts, r, f.q);
          if (idx < 0) { if (f.req) unknown.push(f.q + ' {' + f.opts.slice(0, 8).join('/') + '}'); continue; }
          await d.locator(`[data-k="${f.k}"]`).selectOption({ label: f.opts[idx] });
          log.push(`S ${f.q.slice(0, 80)} => ${f.opts[idx]}`);
        } else if (f.kind === 'radio') {
          const idx = chooseIdx(f.opts, r, f.q);
          if (idx < 0) { unknown.push(f.q + ' {' + f.opts.join('/') + '}'); continue; }
          await d.locator(`input[type=radio][name="${f.k}"]`).nth(idx).evaluate(e => (e.closest('div')?.parentElement || e).click());
          log.push(`R ${f.q.slice(0, 80)} => ${f.opts[idx]}`);
        } else if (f.kind === 'check') {
          if (/follow/i.test(f.q)) continue;
          if (r && r[2] === 'Yes') { await d.locator(`[data-k="${f.k}"]`).evaluate(e => (e.closest('div')?.parentElement || e).click()); log.push(`C ${f.q.slice(0, 80)}`); }
          else if (f.req) unknown.push('checkbox: ' + f.q.slice(0, 120));
        }
      }
      if (unknown.length) return { status: 'NEED INPUT', detail: unknown.join(' || '), log };
      const btn = d.getByRole('button', { name: /^(Next|Review|Submit application)$/ }).last();
      if (!(await btn.count())) return { status: 'NO BUTTON', log };
      const name = (await btn.innerText()).trim();
      if (name === 'Submit application') {
        if (!cfg.submit) return { status: 'READY', log };
        await btn.click(); await page.waitForTimeout(3500);
        const ok = await page.getByText('Application submitted').count();
        return { status: ok ? 'SUBMITTED' : 'NOT CONFIRMED', log };
      }
      const before = await d.innerText().catch(() => '');
      await btn.click(); await page.waitForTimeout(1800);
      const errs = (await d.locator('[role=alert]').allInnerTexts()).filter(e => e.trim());
      if (errs.length) return { status: 'VALIDATION', detail: errs.join(' | '), log };
      const after = await d.innerText().catch(() => '');
      const progA = (before.match(/\d+\/\d+ pages|\d+% complete/) || [''])[0], progB = (after.match(/\d+\/\d+ pages|\d+% complete/) || [''])[0];
      if (progA && progA === progB && name !== 'Review') {
        const lines = after.split('\n').filter(l => /enter a|valid|required|must be|whole number|decimal|larger than|less than|between/i.test(l));
        return { status: 'STUCK', detail: lines.slice(0, 5).join(' | '), log };
      }
    }
    return { status: 'LOOP LIMIT', log };
  };

  const closeDialog = async () => {
    const d = page.getByRole('dialog').filter({ hasText: /Apply to / }).first();
    await d.getByRole('button', { name: 'Dismiss' }).first().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Discard' }).click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(800);
  };

  const maxApply = cfg.max || pos(S.maxApplicationsPerRun) || 10;

  // ---------- jobIds mode ----------
  if (cfg.jobIds && cfg.jobIds.length) {
    const res = [];
    let n = 0;
    for (const id of cfg.jobIds) {
      if (n >= maxApply) { res.push('MAX REACHED'); break; }
      if (skipIds.has(String(id))) { res.push('SKIPPED-LISTED ' + id); continue; }
      await page.goto('https://www.linkedin.com/jobs/view/' + id + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(5000);
      const pt = (await page.title()).replace(/^\(\d+\)\s*/, '').slice(0, 90);
      if (await page.getByText('Application submitted').count()) { res.push('ALREADY ' + pt); continue; }
      let ea = page.getByRole('button', { name: /Easy Apply to/ });
      if (!(await ea.count())) ea = page.getByRole('link', { name: /Easy Apply to/ });
      if (!(await ea.count())) { res.push('NO-EA ' + pt); continue; }
      await ea.first().click(); await page.waitForTimeout(2500);
      if (await page.getByText(/reached today.s Easy Apply limit/i).count()) { res.push('DAILY LIMIT REACHED'); break; }
      const d = page.getByRole('dialog').filter({ hasText: /Apply to / }).first();
      if (!(await d.count())) { res.push('NO-DIALOG ' + pt); continue; }
      let r;
      try { r = await fillDialog(d); } catch (e) { r = { status: 'ERROR', detail: String(e).slice(0, 200), log: [] }; }
      if (r.status === 'SUBMITTED') n++;
      res.push(`${r.status} ${id} ${pt}${r.detail ? ' :: ' + r.detail.slice(0, 300) : ''}${r.log.length ? '\n    ' + r.log.join('\n    ').slice(0, 1200) : ''}`);
      if (r.status !== 'SUBMITTED') await closeDialog();
      await page.getByRole('button', { name: 'Not now' }).click({ timeout: 1500 }).catch(() => {});
    }
    return res.join('\n');
  }

  // ---------- search mode ----------
  if (!cfg.url) return 'set __batch.url (LinkedIn jobs search URL) or __batch.jobIds';
  await page.goto(cfg.url);
  await page.waitForTimeout(6000);
  const results = [];
  const done = new Set(await page.evaluate(() => JSON.parse(localStorage.getItem('__done') || '[]')));
  const saveDone = () => page.evaluate(a => localStorage.setItem('__done', JSON.stringify(a)), [...done].filter(k => k.startsWith('JID'))).catch(() => {});
  let applied = 0;
  for (let round = 0; round < 40 && applied < maxApply; round++) {
    await page.getByRole('button', { name: 'Not now' }).click({ timeout: 800 }).catch(() => {});
    const cards = await page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).evaluateAll(bs => bs.map((b, i) => ({ i, t: (b.innerText || '').replace(/\s+/g, ' ').trim() })));
    const next = cards.find(c => {
      const key = c.t.slice(0, 120);
      if (done.has(key) || c.t.length < 25) return false;
      if (/Applied ·|Applied$/.test(c.t)) return false;
      return true;
    });
    if (!next) {
      await page.mouse.move(600, 500); await page.mouse.wheel(0, 2500); await page.waitForTimeout(1500);
      const more = await page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).count();
      if (round > 0 && more === cards.length) {
        const nextPage = page.getByRole('button', { name: /^(Next|View next page)$/ }).first();
        if (await nextPage.count()) { await nextPage.click().catch(() => {}); await page.waitForTimeout(4000); continue; }
        break;
      }
      continue;
    }
    const key = next.t.slice(0, 120);
    done.add(key);
    const title = next.t.split(' (Verified job)')[0].split(' Selected, ').pop();
    const remoteOk = modes.includes('remote');
    const locBad = BADLOC && BADLOC.test(next.t) && !(remoteOk && /remote/i.test(next.t)) && !(GOODLOC && GOODLOC.test(next.t.replace(new RegExp(BADLOC.source, 'gi'), '')));
    const sal = next.t.match(/([\d.]+)\s*([MLK])\b\s*(?:[A-Z]{3}\s*\/\s*yr)?\s*-\s*([\d.]+)\s*([MLK])\b/i);
    const lowPay = minPay && sal && (+sal[3] * MULT[sal[4].toLowerCase()]) < minPay;
    const skip = (TITLE_OK && !TITLE_OK.test(title)) || (EXCLUDE && EXCLUDE.test(title)) || (JUNIOR && JUNIOR.test(title))
      || (S.requireSeniority !== false && SENIOR && !SENIOR.test(title)) || lowPay || locBad || (skipCo && skipCo.test(next.t));
    if (skip) { results.push('SKIP  ' + key.slice(0, 90)); continue; }
    const card = page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).nth(next.i);
    await card.scrollIntoViewIfNeeded().catch(() => {});
    await card.click().catch(() => {});
    await page.waitForTimeout(3500);
    const pt = next.t.replace(/\(Verified job\)/g, '').replace(/Selected, /, '').replace(/Actively reviewing applicants|Posted .*|Be an early applicant.*|· Easy Apply.*/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
    const jid = (page.url().match(/currentJobId=(\d+)|jobs\/view\/(\d+)/) || []).slice(1).find(Boolean) || pt;
    if (skipIds.has(String(jid))) { results.push('SKIPPED-LISTED ' + pt); continue; }
    const coKey = 'JIDCO' + pt.toLowerCase().replace(/\s+/g, ' ').slice(0, 58);
    if (done.has(coKey)) { results.push('DUP-POSTING ' + pt.slice(0, 60)); continue; }
    done.add(coKey);
    if (done.has('JID' + jid)) continue;
    done.add('JID' + jid);
    if (await page.getByText('Application submitted').count()) { results.push('ALREADY ' + pt); continue; }
    let ea = page.getByRole('button', { name: 'Easy Apply to this job' });
    if (!(await ea.count())) ea = page.getByRole('link', { name: 'Easy Apply to this job' });
    if (!(await ea.count())) { results.push('NO-EA  ' + pt); continue; }
    await ea.first().click(); await page.waitForTimeout(2500);
    if (await page.getByText(/reached today.s Easy Apply limit/i).count()) {
      await page.getByRole('button', { name: 'Got it' }).click().catch(() => {});
      results.push('DAILY LIMIT REACHED - stopped');
      break;
    }
    const d = page.getByRole('dialog').filter({ hasText: /Apply to / }).first();
    if (!(await d.count())) { results.push('NO-DIALOG ' + pt); continue; }
    let r;
    try { r = await fillDialog(d); } catch (e) { r = { status: 'ERROR', detail: String(e).slice(0, 200), log: [] }; }
    if (r.status === 'SUBMITTED') applied++;
    results.push(`${r.status} ${jid} ${pt}${r.detail ? ' :: ' + r.detail.slice(0, 400) : ''}${r.log.length ? '\n    ' + r.log.join('\n    ').slice(0, 1500) : ''}`);
    if (r.status !== 'SUBMITTED') await closeDialog();
    await saveDone();
    await page.getByRole('button', { name: 'Not now' }).click({ timeout: 1500 }).catch(() => {});
    await page.keyboard.press('Escape').catch(() => {});
  }
  await saveDone();
  const skips = results.filter(r => r.startsWith('SKIP  ')).length;
  return `APPLIED ${applied} (skipped ${skips} irrelevant)\n` + results.filter(r => !r.startsWith('SKIP  ')).join('\n');
}
