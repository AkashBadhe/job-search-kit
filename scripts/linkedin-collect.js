async (page) => {
  // Collects LinkedIn Easy Apply jobs WITHOUT applying. Run via `browser_run_code_unsafe` (filename parameter).
  // localStorage on a linkedin.com page:
  //   '__profile' = contents of profile/profile.json
  //   '__collect' = { url, max }   url = LinkedIn jobs search URL (Easy Apply filter on), max = jobs to collect (default 10)
  // Result is returned and also appended to localStorage '__jobs' (used for dedupe on later runs).
  const load = k => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
  const cfg = await load('__collect');
  const P = await load('__profile');
  if (!cfg || !cfg.url) return 'set __collect = {url, max} first';
  if (!P) return 'set localStorage __profile first (inject profile/profile.json)';

  const S = P.search || {}, W = P.workPreferences || {};
  const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kwRe = arr => arr.length ? new RegExp('(?<![A-Za-z0-9])(?:' + arr.map(k => esc(k.trim()).replace(/[\s-]+/g, '.?')).join('|') + ')(?![A-Za-z0-9])', 'i') : null;
  const titleKw = list(S.titleKeywords).length ? list(S.titleKeywords) : list(S.targetTitles).flatMap(t => t.split(/\s+/)).filter(w => w.length > 2);
  const TITLE_OK = kwRe(titleKw), EXCLUDE = kwRe(list(S.excludeTitleKeywords));
  const JUNIOR = kwRe(list(S.juniorKeywords).length ? list(S.juniorKeywords) : ['junior', 'jr', 'fresher', 'trainee', 'intern', 'entry level']);
  const BADLOC = kwRe(list(W.excludedLocations)), GOODLOC = kwRe(list(W.preferredLocations));
  const remoteOk = list(W.workModes).map(x => x.toLowerCase()).includes('remote');
  const locList = list(W.preferredLocations);

  const known = await page.evaluate(() => JSON.parse(localStorage.getItem('__jobs') || '[]'));
  const seenIds = new Set(known.map(j => j.id));
  await page.goto(cfg.url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const found = [], skipped = [];
  const tried = new Set();
  const max = cfg.max || 10;
  for (let round = 0; round < 30 && found.length < max; round++) {
    const cards = await page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).evaluateAll(bs => bs.map((b, i) => ({ i, t: (b.innerText || '').replace(/\s+/g, ' ').trim() })));
    const next = cards.find(c => c.t.length > 25 && !tried.has(c.t.slice(0, 120)));
    if (!next) {
      await page.mouse.move(600, 500); await page.mouse.wheel(0, 2500); await page.waitForTimeout(1500);
      const more = await page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).count();
      if (more === cards.length) break;
      continue;
    }
    tried.add(next.t.slice(0, 120));
    if (/Applied/.test(next.t)) { skipped.push('applied: ' + next.t.slice(0, 60)); continue; }
    const title = next.t.split(' (Verified job)')[0].replace(/^Selected, /, '');
    const remote = /\(Remote\)/i.test(next.t);
    const locBad = BADLOC && BADLOC.test(next.t) && !(remoteOk && remote) && !(GOODLOC && GOODLOC.test(next.t.replace(new RegExp(BADLOC.source, 'gi'), '')));
    if ((TITLE_OK && !TITLE_OK.test(title)) || (EXCLUDE && EXCLUDE.test(title)) || (JUNIOR && JUNIOR.test(title)) || locBad) { skipped.push('filter: ' + title.slice(0, 60)); continue; }
    const card = page.locator('main').getByRole('button').filter({ hasText: 'Easy Apply' }).nth(next.i);
    await card.scrollIntoViewIfNeeded().catch(() => {});
    await card.click().catch(() => {});
    await page.waitForTimeout(3500);
    const id = (page.url().match(/currentJobId=(\d+)/) || [])[1];
    if (!id || seenIds.has(id)) continue;
    const info = await page.locator('main').evaluate(m => {
      const co = [...m.querySelectorAll('a[href*="/company/"]')].map(a => ({ name: a.innerText.trim(), href: a.href })).find(x => x.name && x.name.length < 60);
      return { company: co?.name || '', slug: (co?.href.match(/\/company\/([^/?]+)/) || [])[1] || '' };
    });
    if (await page.getByText('Application submitted').count()) { skipped.push('already applied: ' + title.slice(0, 50)); continue; }
    const place = locList.find(l => new RegExp(esc(l), 'i').test(next.t)) || '';
    const mode = (next.t.match(/\((Remote|Hybrid|On-site)\)/i) || [])[1] || '';
    const job = { id, title: title.slice(0, 90), company: info.company, slug: info.slug, location: [place, mode].filter(Boolean).join(' ') , url: 'https://www.linkedin.com/jobs/view/' + id + '/' };
    seenIds.add(id); found.push(job);
  }
  await page.evaluate(a => { const k = JSON.parse(localStorage.getItem('__jobs') || '[]'); localStorage.setItem('__jobs', JSON.stringify(k.concat(a))); }, found);
  return JSON.stringify({ found, skippedCount: skipped.length }, null, 1);
}
