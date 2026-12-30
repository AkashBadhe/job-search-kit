async (page) => {
  // Finds 1st-degree connections who work at given companies (read-only, sends nothing).
  // Run via `browser_run_code_unsafe` (filename parameter) while logged in on linkedin.com.
  // localStorage '__connections' = {
  //   companies: ["example-corp", ...],   LinkedIn company slugs (from linkedin.com/company/<slug>/)
  //   max: 10,                            max connections returned per company
  //   verify: [ { url: "https://www.linkedin.com/in/<id>/", company: "Example Corp" } ]
  //                                       optional step 2: confirm the person's CURRENT employer (the "connections who
  //                                       work here" list is often stale). If present, only verification runs.
  // }
  // Results are returned and stored in localStorage '__connections_result'.
  const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('__connections') || 'null'));
  if (!cfg) return 'set localStorage __connections first';
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ---- step 2: verify current employer through /details/experience/ ----
  if (cfg.verify && cfg.verify.length) {
    const out = [];
    for (const v of cfg.verify) {
      const base = v.url.split('?')[0].replace(/\/$/, '');
      await page.goto(base + '/details/experience/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(4000);
      const lines = (await page.locator('main').innerText().catch(() => '')).split('\n').map(x => x.trim()).filter(Boolean);
      const co = new RegExp(esc(v.company), 'i');
      const hit = lines.findIndex(l => co.test(l));
      const window = hit >= 0 ? lines.slice(hit, hit + 4).join(' | ') : '';
      const current = hit >= 0 && /\bPresent\b/.test(window);
      out.push({ url: base, company: v.company, found: hit >= 0, currentEmployer: current, evidence: window.slice(0, 200) });
    }
    await page.evaluate(r => localStorage.setItem('__connections_result', JSON.stringify(r)), out);
    return JSON.stringify(out, null, 1);
  }

  // ---- step 1: list 1st-degree connections per company ----
  if (!cfg.companies || !cfg.companies.length) return 'set __connections.companies = [slug, ...]';
  const max = cfg.max || 10;
  const result = [];
  for (const slug of cfg.companies) {
    const entry = { company: slug, connections: [], note: '' };
    await page.goto(`https://www.linkedin.com/company/${encodeURIComponent(slug)}/people/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000);
    const link = page.locator('main a').filter({ hasText: /connections? (work|works) here/i }).first();
    if (!(await link.count())) { entry.note = 'no "connections work here" link (no known connections, or page layout changed)'; result.push(entry); continue; }
    const href = await link.getAttribute('href');
    await page.goto(new URL(href, 'https://www.linkedin.com').toString(), { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000);
    const people = await page.locator('main').evaluate(m => {
      const seen = new Set(), out = [];
      m.querySelectorAll('a[href*="/in/"]').forEach(a => {
        const url = a.href.split('?')[0];
        if (seen.has(url)) return;
        const card = a.closest('li') || a.parentElement;
        const lines = (card?.innerText || '').split('\n').map(x => x.trim()).filter(Boolean);
        if (!lines.length || !lines.some(l => /\b1st\b/.test(l))) return;
        seen.add(url);
        const name = lines[0].replace(/\s*•.*$/, '');
        const headline = lines.find((l, i) => i > 0 && !/^•|\b1st\b|^View |^Message|^Connect/.test(l)) || '';
        out.push({ name, url, headline });
      });
      return out;
    });
    entry.connections = people.slice(0, max);
    result.push(entry);
  }
  await page.evaluate(r => localStorage.setItem('__connections_result', JSON.stringify(r)), result);
  return JSON.stringify(result, null, 1);
}
