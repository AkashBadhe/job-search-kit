async (page) => {
  // Collects Naukri jobs WITHOUT applying. Run via `browser_run_code_unsafe` (filename parameter) on a naukri.com page.
  // localStorage on a naukri.com page (it is a different origin from linkedin.com, inject again):
  //   '__profile'    = contents of profile/profile.json
  //   '__nk_collect' = optional { queries: [...], jobAgeDays: 15 }   (default queries = profile.search.targetTitles)
  // Search inputs come from the profile: locations = workPreferences.preferredLocations, experience = professional.totalYears,
  // salary filter = every Naukri CTC bucket above search.minExpectedCtcForFilters (INR, annual). Result also saved in '__nk_jobs'.
  const load = k => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const P = await load('__profile');
  const cfg = (await load('__nk_collect')) || {};
  if (!P) return 'set localStorage __profile first (inject profile/profile.json)';
  const S = P.search || {}, W = P.workPreferences || {};
  const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kwRe = arr => arr.length ? new RegExp('(?<![A-Za-z0-9])(?:' + arr.map(k => esc(k.trim()).replace(/[\s-]+/g, '.?')).join('|') + ')(?![A-Za-z0-9])', 'i') : null;

  const queries = list(cfg.queries).length ? list(cfg.queries) : list(S.targetTitles);
  if (!queries.length) return 'profile.search.targetTitles (or __nk_collect.queries) is empty';
  const locations = list(W.preferredLocations).filter(l => !/^remote$/i.test(l));
  const remoteOk = list(W.workModes).map(x => x.toLowerCase()).includes('remote');
  const years = typeof P.professional?.totalYears === 'number' ? Math.round(P.professional.totalYears) : null;
  const jobAge = cfg.jobAgeDays || 15;
  const titleKw = list(S.titleKeywords).length ? list(S.titleKeywords) : list(S.targetTitles).flatMap(t => t.split(/\s+/)).filter(w => w.length > 2);
  const TITLE_OK = kwRe(titleKw), EXCL = kwRe(list(S.excludeTitleKeywords));
  const LOC_OK = kwRe(locations);

  // Naukri CTC buckets (lakhs per year). Keep every bucket whose upper bound is above the minimum.
  const BUCKETS = [[0, 3], [3, 6], [6, 10], [10, 15], [15, 25], [25, 50], [50, 75], [75, 100], [100, 500]];
  const minLakh = typeof S.minExpectedCtcForFilters === 'number' && S.minExpectedCtcForFilters > 0 ? S.minExpectedCtcForFilters / 100000 : null;
  const ctcParams = minLakh == null ? '' : BUCKETS.filter(b => b[1] > minLakh).map(b => `&ctcFilter=${b[0]}to${b[1]}`).join('');

  const all = new Map();
  for (const q of queries) {
    const slug = encodeURIComponent(q.trim().replace(/\s+/g, '-'));
    const locSlug = locations.length ? '-in-' + locations.map(l => encodeURIComponent(l.toLowerCase().replace(/\s+/g, '-'))).join('-and-') : '';
    const url = `https://www.naukri.com/${slug}-jobs${locSlug}?k=${encodeURIComponent(q)}${locations.length ? '&l=' + encodeURIComponent(locations.join(', ').toLowerCase()) : ''}${years != null ? '&experience=' + years : ''}&jobAge=${jobAge}${ctcParams}`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(6000);
    for (let s = 0; s < 3; s++) { await page.mouse.wheel(0, 3000); await page.waitForTimeout(800); }
    const cards = await page.evaluate(() => [...document.querySelectorAll('div.cursor-pointer.rounded-3xl')].map(c => c.innerText.split('\n').map(x => x.trim()).filter(Boolean)));
    for (const L of cards) {
      // apply marker is either its own line ("Quick apply") or appended to the age line ("5d ago - On company site")
      const ai = L.findIndex(x => /^(Quick apply|Apply on company site|Applied)$/i.test(x));
      const ageIdx = L.findIndex(x => /(ago|Today|Just now)(\s*-\s*On company site)?$/i.test(x));
      const start = ai >= 0 ? ai + 1 : (ageIdx >= 0 ? ageIdx + 1 : 1);
      const title = L[start] || '';
      const loc = L[start + 1] || '';
      const sal = L[start + 2] || '';
      const expL = L.find(x => /\d+\s*-\s*\d+\s*Yrs/i.test(x)) || '';
      const key = (L[0] + '|' + title).toLowerCase();
      if (all.has(key)) continue;
      const okLoc = (remoteOk && /remote/i.test(loc)) || !LOC_OK || LOC_OK.test(loc);
      const ok = (!TITLE_OK || TITLE_OK.test(title)) && !(EXCL && EXCL.test(title)) && okLoc;
      all.set(key, { q, company: L[0], title, loc, sal, exp: expL, applyType: ai >= 0 ? L[ai] : (ageIdx >= 0 && /company site/i.test(L[ageIdx]) ? 'Company site' : '?'), age: ageIdx >= 0 ? L[ageIdx] : '', ok });
    }
  }
  const out = [...all.values()];
  await page.evaluate(l => localStorage.setItem('__nk_jobs', JSON.stringify(l)), out);
  const good = out.filter(j => j.ok);
  return `total ${out.length}, relevant ${good.length}\n` + good.map((j, i) => `${i + 1}. ${j.title} | ${j.company} | ${j.loc} | ${j.sal} | ${j.exp} | ${j.applyType} | ${j.age}`).join('\n') + '\n\nskipped titles: ' + out.filter(j => !j.ok).map(j => j.title.slice(0, 40)).slice(0, 25).join('; ');
}
