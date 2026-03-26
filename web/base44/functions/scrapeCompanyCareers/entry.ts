import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import Firecrawl from 'npm:@mendable/firecrawl-js@4.17.0';

const firecrawl = new Firecrawl({ apiKey: Deno.env.get("FIRECRAWL_API_KEY") });

async function withRetry(fn, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try { return await fn(); } catch (e) {
      if (e.status === 429 && i < retries - 1) await new Promise(r => setTimeout(r, 2000 * (i + 1)));
      else throw e;
    }
  }
}

// ========== Firecrawl scrape — 1 credit ==========
async function scrapePage(url, format = 'markdown') {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await firecrawl.scrape(url, { formats: [format], waitFor: 3000 });
      if (format === 'html') return result.html || result.data?.html || '';
      return result.markdown || result.data?.markdown || result.content || '';
    } catch (e) {
      console.error(`Firecrawl attempt ${attempt + 1} failed for ${url}: ${e.message}`);
      if (attempt < 1) await new Promise(r => setTimeout(r, 3000));
      else return '';
    }
  }
  return '';
}

// ========== Direct fetch (no Firecrawl credits) ==========
async function fetchPage(url) {
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  });
  return resp.text();
}

// ========== LLM student-relevance filter ==========
// Screens out jobs that are clearly NOT for students/grads (e.g. "VP", "Director", "10+ years experience")
async function filterStudentRelevantJobs(jobs, base44) {
  if (jobs.length === 0) return jobs;
  const titleList = jobs.map((j, i) => `${i}: ${j.title}`).join('\n');
  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `Review these job titles. Mark each as "yes" (student/intern/grad/entry-level relevant) or "no" (clearly for experienced professionals like VP, Director, Managing Director, Senior Manager, 5+ years experience, etc.).
When in doubt, mark "yes". Only mark "no" for jobs that are OBVIOUSLY not for students.

Titles:
${titleList}`,
    response_json_schema: {
      type: 'object',
      properties: {
        results: { type: 'array', items: { type: 'object', properties: {
          index: { type: 'number' },
          relevant: { type: 'string', enum: ['yes', 'no'] },
        }}}
      }
    },
    model: 'gemini_3_flash',
  });
  const dominated = new Set();
  for (const r of (result.results || [])) {
    if (r.relevant === 'no' && r.index >= 0 && r.index < jobs.length) dominated.add(r.index);
  }
  const filtered = jobs.filter((_, i) => !dominated.has(i));
  if (dominated.size > 0) {
    console.log(`Student filter: removed ${dominated.size} non-student jobs (${filtered.length} remain)`);
  }
  return filtered;
}

// ========== JPMC Programs: Firecrawl with tab clicking (4 credits) ==========
async function scrapeJPMCPrograms(url) {
  const allJobs = [];
  const seenSlugs = new Set();

  function extractFromMarkdown(md, category) {
    const found = [];
    const linkRegex = /\[([^\]]+)\]\((https:\/\/www\.jpmorganchase\.com\/careers\/explore-opportunities\/programs\/([a-z0-9-]+))\)/g;
    let match;
    while ((match = linkRegex.exec(md)) !== null) {
      const slug = match[3];
      if (seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      const rawText = match[1];
      const titleMatch = rawText.match(/\*\*([^*]+)\*\*/);
      const title = titleMatch ? titleMatch[1].trim() : rawText.replace(/\\/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 100);
      const catMatch = rawText.match(/^([^*\\]+)/);
      const cat = catMatch ? catMatch[1].trim() : category;
      found.push({ title, apply_url: match[2], location: '', division: cat, type: 'Other', start_year: '', description: '' });
    }
    return found;
  }

  console.log('JPMC: scraping default tab...');
  const r0 = await firecrawl.scrape(url, { formats: ['markdown'], waitFor: 3000 });
  allJobs.push(...extractFromMarkdown(r0.markdown || r0.data?.markdown || '', 'School Programs'));
  console.log(`JPMC tab 1: ${allJobs.length} programs`);

  const tabConfigs = [
    { name: 'Early Insight', selector: '[role="tablist"] button:nth-child(2)' },
    { name: 'Internship', selector: '[role="tablist"] button:nth-child(3)' },
    { name: 'Full-Time', selector: '[role="tablist"] button:nth-child(4)' },
  ];
  for (const tab of tabConfigs) {
    console.log(`JPMC: scraping tab ${tab.name}...`);
    const result = await firecrawl.scrape(url, {
      formats: ['markdown'],
      waitFor: 2000,
      actions: [
        { type: 'wait', milliseconds: 2000 },
        { type: 'click', selector: tab.selector },
        { type: 'wait', milliseconds: 2000 },
      ],
    });
    const md = result.markdown || result.data?.markdown || '';
    const tabJobs = extractFromMarkdown(md, tab.name);
    allJobs.push(...tabJobs);
    console.log(`JPMC tab ${tab.name}: +${tabJobs.length} (${allJobs.length} total)`);
  }

  console.log(`JPMC: found ${allJobs.length} total programs`);
  return { jobs: allJobs, total: allJobs.length, firecrawlCalls: 4 };
}

// ========== tal.net: scrape via direct fetch (0 credits) ==========
async function scrapeTalNet(url) {
  const html = await fetchPage(url);
  if (!html || html.length < 200) return { jobs: [], total: 0 };

  const jobs = [];
  const seenUrls = new Set();
  const oppRegex = /href="(https?:\/\/[^"]*\/opp\/[^"]+)"[^>]*>([^<]+)/gi;
  let match;
  while ((match = oppRegex.exec(html)) !== null) {
    const applyUrl = match[1].trim();
    const title = match[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&#x[\dA-Fa-f]+;/g, '-').replace(/&#\d+;/g, '').trim();
    if (title.length < 3 || title.length > 300) continue;
    const oppIdMatch = applyUrl.match(/\/opp\/(\d+)/);
    const normKey = oppIdMatch ? `opp_${oppIdMatch[1]}` : applyUrl.split('?')[0].replace(/\/$/, '');
    if (seenUrls.has(normKey)) continue;
    seenUrls.add(normKey);
    const afterLink = html.substring(match.index, match.index + 500);
    const tdLocMatch = afterLink.match(/<\/a>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i);
    const location = tdLocMatch ? tdLocMatch[1].trim() : '';
    jobs.push({ title, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }

  console.log(`tal.net: found ${jobs.length} unique jobs`);
  return { jobs, total: jobs.length };
}

// ========== TalentBrew: scrape all pages via direct fetch (0 credits) ==========
async function scrapeTalentBrewAllPages(baseUrl, domain) {
  const allJobs = [];
  const page1Html = await fetchPage(baseUrl);
  if (!page1Html || page1Html.length < 200) return { jobs: [], total: 0, pages: 0 };

  const totalMatch = page1Html.match(/data-total-results="(\d+)"/);
  const totalPagesMatch = page1Html.match(/data-total-pages="(\d+)"/);
  const perPageMatch = page1Html.match(/data-records-per-page="(\d+)"/);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;
  const totalPages = totalPagesMatch ? parseInt(totalPagesMatch[1]) : 1;
  const perPage = perPageMatch ? parseInt(perPageMatch[1]) : 15;
  console.log(`TalentBrew: ${total} total results, ${totalPages} pages, ${perPage} per page`);

  allJobs.push(...parseTalentBrewHTML(page1Html, domain));
  console.log(`Page 1: ${allJobs.length} jobs`);

  const usesSpage = /spage=/i.test(baseUrl);
  for (let p = 2; p <= Math.min(totalPages, 20); p++) {
    let pageUrl;
    if (usesSpage) pageUrl = baseUrl.replace(/spage=\d+/, `spage=${p}`);
    else {
      const separator = baseUrl.includes('?') ? '&' : '?';
      pageUrl = `${baseUrl}${separator}p=${p}`;
    }
    const html = await fetchPage(pageUrl);
    if (!html || html.length < 200) continue;
    const pageJobs = parseTalentBrewHTML(html, domain);
    console.log(`Page ${p}: ${pageJobs.length} jobs`);
    allJobs.push(...pageJobs);
  }
  return { jobs: allJobs, total, pages: totalPages };
}

function parseTalentBrewHTML(html, domain) {
  const jobs = [];
  const linkRegex = /<a[^>]*class="[^"]*sr-job-item__link[^"]*"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const path = match[1].trim();
    const title = match[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&#x[\dA-Fa-f]+;/g, '-').replace(/&#\d+;/g, '').trim();
    if (title.length < 3 || title.length > 300) continue;
    const fullUrl = path.startsWith('http') ? path : `${domain}${path}`;
    const afterMatch = html.substring(match.index, match.index + 1000);
    const locMatch = afterMatch.match(/sr-job-location[^>]*>([^<]+)/i);
    const location = locMatch ? locMatch[1].trim() : '';
    jobs.push({ title, apply_url: fullUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }
  return jobs;
}

// ========== Deutsche Bank: scrape Recsolu job board (0 credits) ==========
async function scrapeDeutscheBank(url) {
  const boardId = 'DT5zqeU-qZM-ltrVsIvR9Q';
  const searchUrl = `https://db.recsolu.com/job_boards/${boardId}/search`;
  const resp = await fetch(searchUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'application/json' },
  });
  const rawText = await resp.text();
  let html = rawText;
  try { const json = JSON.parse(rawText); if (json.html) html = json.html; } catch (e) {}

  const allJobs = [];
  const seenUrls = new Set();
  const jobRegex = /<a[^>]*class="search-results__req_title"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?<div>\s*<span>([^<]*)<\/span>\s*<span>([^<]*)<\/span>/gi;
  let match;
  while ((match = jobRegex.exec(html)) !== null) {
    const path = match[1];
    let title = match[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&ndash;/g, '\u2013').trim();
    const country = match[3].trim();
    const city = match[4].trim();
    if (title.length < 3 || title.length > 400) continue;
    const applyUrl = path.startsWith('http') ? path : `https://db.recsolu.com${path}`;
    const hashMatch = path.match(/\/jobs\/([^?]+)/);
    const normKey = hashMatch ? hashMatch[1] : applyUrl;
    if (seenUrls.has(normKey)) continue;
    seenUrls.add(normKey);
    const location = city && city !== country ? `${city}, ${country}` : country;
    allJobs.push({ title, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }

  console.log(`Deutsche Bank (Recsolu): found ${allJobs.length} unique jobs`);
  return { jobs: allJobs, total: allJobs.length, firecrawlCalls: 0 };
}

// ========== Société Générale: Algolia SPA ==========
async function scrapeSocieteGenerale(url) {
  let firecrawlCalls = 0;
  const allJobs = [];
  console.log('SocGen: using Firecrawl with scroll...');
  const result = await firecrawl.scrape(url, {
    formats: ['markdown'], waitFor: 5000,
    actions: [
      { type: 'wait', milliseconds: 5000 },
      { type: 'scroll', direction: 'down', amount: 10 },
      { type: 'wait', milliseconds: 2000 },
      { type: 'scroll', direction: 'down', amount: 10 },
      { type: 'wait', milliseconds: 2000 },
    ],
  });
  firecrawlCalls++;
  const md = result.markdown || result.data?.markdown || '';
  console.log(`SocGen: markdown length ${md.length}`);

  const linkRegex = /\[([^\]]+)\]\((https?:\/\/careers\.societegenerale\.com\/en\/(?:job-offers|offer)\/[^\s)]+)\)/g;
  let match;
  const seenUrls = new Set();
  while ((match = linkRegex.exec(md)) !== null) {
    const rawTitle = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const applyUrl = match[2];
    if (rawTitle.length < 3 || rawTitle.length > 300) continue;
    if (seenUrls.has(applyUrl)) continue;
    seenUrls.add(applyUrl);
    allJobs.push({ title: rawTitle, apply_url: applyUrl, location: '', division: '', type: 'Other', start_year: '', description: '' });
  }

  if (allJobs.length === 0 && md.length > 500) {
    const lines = md.split('\n').map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      if (i + 1 < lines.length && /^internship$/i.test(lines[i + 1])) {
        const title = lines[i];
        if (title.length >= 5 && title.length <= 200 && !/^(search|filter|contract|location|published|clear|view)/i.test(title)) {
          const loc = (i + 2 < lines.length && !(/^internship$/i.test(lines[i + 2]))) ? lines[i + 2] : '';
          allJobs.push({ title, apply_url: url, location: loc, division: '', type: 'Summer Internship', start_year: '', description: '' });
        }
      }
    }
  }

  console.log(`SocGen: found ${allJobs.length} jobs. Credits: ${firecrawlCalls}`);
  return { jobs: allJobs, total: allJobs.length, firecrawlCalls };
}

// ========== Standard Chartered: single Firecrawl page (skip broken pagination) ==========
async function scrapeStandardCharteredGo(baseUrl) {
  const allJobs = [];
  const seenUrls = new Set();
  let firecrawlCalls = 0;

  // SC pagination click always fails — just scrape page 1 which gets 10/14
  // This saves 1 credit vs the broken retry
  const md = await scrapePage(baseUrl, 'markdown');
  firecrawlCalls++;
  if (!md || md.length < 200) return { jobs: [], total: 0, firecrawlCalls };

  const totalMatch = md.match(/(\d+)\s+Jobs/i) || md.match(/of\s+(\d+)\s+results/i);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;
  console.log(`SC /go/ listing: ${total} total jobs`);

  for (const j of parseStandardCharteredMarkdown(md)) {
    if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); }
  }
  console.log(`SC: found ${allJobs.length}/${total} jobs (1 credit)`);
  return { jobs: allJobs, total, firecrawlCalls };
}

function parseStandardCharteredMarkdown(md) {
  const jobs = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/jobs\.standardchartered\.com\/job\/[^\s)]+)\)/g;
  let match;
  const seenUrls = new Set();
  while ((match = linkRegex.exec(md)) !== null) {
    const title = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const applyUrl = match[2];
    if (title.length < 3 || title.length > 300) continue;
    if (seenUrls.has(applyUrl)) continue;
    seenUrls.add(applyUrl);
    const afterLink = md.substring(match.index + match[0].length, match.index + match[0].length + 300);
    const locMatch = afterLink.match(/^\s*\n+([A-Z][a-zA-Z\s]+,\s*[A-Z]{2,3})/m);
    const location = locMatch ? locMatch[1].trim() : '';
    jobs.push({ title, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }
  return jobs;
}

// ========== Phenom People (RBC etc) ==========
async function scrapePhenomPeople(url, domain) {
  const allJobs = [];
  const md = await scrapePage(url, 'markdown');
  if (!md || md.length < 200) return { jobs: [], total: 0, firecrawlCalls: 1 };

  const totalMatch = md.match(/(\d+)\s*jobs?\b/i);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;

  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]*\/job\/[^\s)]+)\)/g;
  let match;
  const seenUrls = new Set();
  while ((match = linkRegex.exec(md)) !== null) {
    const rawTitle = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const applyUrl = match[2];
    if (rawTitle.length < 3 || rawTitle.length > 300) continue;
    if (/^(search|filter|sort|page|next|prev|back|home|sign|cookie)/i.test(rawTitle)) continue;
    if (seenUrls.has(applyUrl)) continue;
    seenUrls.add(applyUrl);
    const afterLink = md.substring(match.index + match[0].length, match.index + match[0].length + 500);
    const locMatch = afterLink.match(/Location\s+([A-Z][^\n]{2,80})/i);
    const location = locMatch ? locMatch[1].trim() : '';
    allJobs.push({ title: rawTitle, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }

  console.log(`Phenom People: found ${allJobs.length} jobs (expected: ${total})`);
  return { jobs: allJobs, total, firecrawlCalls: 1 };
}

// ========== UBS BrassRing ==========
async function scrapeUBSBrassRing(url) {
  const allJobs = [];
  const seenUrls = new Set();
  let firecrawlCalls = 0;
  
  const r1 = await firecrawl.scrape(url, {
    formats: ['markdown'], waitFor: 5000,
    actions: [
      { type: 'wait', milliseconds: 3000 },
      { type: 'click', selector: '#button-container_BUTTON_0' },
      { type: 'wait', milliseconds: 2000 },
    ],
  });
  firecrawlCalls++;
  const md = r1.markdown || r1.data?.markdown || '';
  let pageJobs = parseUBSJobs(md);
  for (const j of pageJobs) {
    if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); }
  }
  console.log(`UBS page 1: ${pageJobs.length} jobs`);
  
  const totalMatch = md.match(/(\d+)\s+results/i);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;
  
  // Only attempt page 2 if we're clearly missing a lot (>5 missing)
  if (total > 0 && allJobs.length < total && (total - allJobs.length) > 5) {
    console.log(`UBS: have ${allJobs.length}/${total}. Clicking Next...`);
    try {
      const r2 = await firecrawl.scrape(url, {
        formats: ['markdown'], waitFor: 3000,
        actions: [
          { type: 'wait', milliseconds: 3000 },
          { type: 'click', selector: '#button-container_BUTTON_0' },
          { type: 'wait', milliseconds: 2000 },
          { type: 'scroll', direction: 'down', amount: 30 },
          { type: 'wait', milliseconds: 2000 },
          { type: 'click', selector: '.pagerNextLink, .pager a:last-child, a.next' },
          { type: 'wait', milliseconds: 5000 },
        ],
      });
      firecrawlCalls++;
      const md2 = r2.markdown || r2.data?.markdown || '';
      pageJobs = parseUBSJobs(md2);
      let newCount = 0;
      for (const j of pageJobs) {
        if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); newCount++; }
      }
      console.log(`UBS page 2: ${newCount} new (${allJobs.length} total)`);
    } catch (e) {
      console.error(`UBS page 2 failed: ${e.message}`);
    }
  }
  
  console.log(`UBS: found ${allJobs.length} total (expected: ${total}). Credits: ${firecrawlCalls}`);
  return { jobs: allJobs, total: total || allJobs.length, firecrawlCalls };
}

function parseUBSJobs(markdown) {
  const jobs = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]*(?:JobDetails|jobDetails|job-details|partnerid)[^\s)]+)\)/g;
  let match;
  while ((match = linkRegex.exec(markdown)) !== null) {
    const title = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const url = match[2];
    if (title.length < 3 || title.length > 300) continue;
    if (/^(search|filter|sort|next|prev|back|page|sign|log)/i.test(title)) continue;
    jobs.push({ title, apply_url: url, location: '', division: '', type: 'Other', start_year: '', description: '' });
  }
  return jobs;
}

// ========== KPMG: Firecrawl + LLM ==========
async function scrapeKPMG(baseUrl, base44, companyName, keywords) {
  const allJobs = [];
  const seenUrls = new Set();
  let firecrawlCalls = 0;

  const result = await firecrawl.scrape(baseUrl, {
    formats: ['markdown'], waitFor: 8000,
    actions: [
      { type: 'wait', milliseconds: 8000 },
      { type: 'scroll', direction: 'down', amount: 15 },
      { type: 'wait', milliseconds: 3000 },
      { type: 'scroll', direction: 'down', amount: 15 },
      { type: 'wait', milliseconds: 3000 },
      { type: 'scroll', direction: 'down', amount: 15 },
      { type: 'wait', milliseconds: 2000 },
    ],
  });
  firecrawlCalls++;
  const md = result.markdown || result.data?.markdown || '';
  if (!md || md.length < 200) return { jobs: [], total: 0, firecrawlCalls };

  const totalMatch = md.match(/(\d+)\s+Results?/i);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;
  console.log(`KPMG: ${total} total results, ${md.length} chars`);

  for (const j of parseKPMGMarkdown(md)) {
    if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); }
  }
  console.log(`KPMG regex: ${allJobs.length} jobs`);

  if (allJobs.length < total && md.length > 500) {
    console.log(`KPMG: regex found ${allJobs.length}/${total}, trying LLM...`);
    const llmJobs = await parseJobsWithLLM(md, companyName || 'KPMG', keywords || 'intern, analyst, summer, graduate', base44);
    for (const j of llmJobs) {
      if (j.apply_url && !seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); }
    }
    console.log(`KPMG after LLM: ${allJobs.length} jobs`);
  }

  if (allJobs.length < total) {
    const page2Url = baseUrl.replace(/spage=\d+/, 'spage=2');
    const result2 = await firecrawl.scrape(page2Url, {
      formats: ['markdown'], waitFor: 8000,
      actions: [
        { type: 'wait', milliseconds: 8000 },
        { type: 'scroll', direction: 'down', amount: 15 },
        { type: 'wait', milliseconds: 3000 },
        { type: 'scroll', direction: 'down', amount: 15 },
        { type: 'wait', milliseconds: 2000 },
      ],
    });
    firecrawlCalls++;
    const md2 = result2.markdown || result2.data?.markdown || '';
    if (md2 && md2.length > 200) {
      const page2Regex = parseKPMGMarkdown(md2);
      let newCount = 0;
      for (const j of page2Regex) {
        if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); newCount++; }
      }
      if (newCount === 0) {
        const llm2 = await parseJobsWithLLM(md2, companyName || 'KPMG', keywords || 'intern', base44);
        for (const j of llm2) {
          if (j.apply_url && !seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); newCount++; }
        }
      }
      console.log(`KPMG page 2: ${newCount} new (${allJobs.length} total)`);
    }
  }
  return { jobs: allJobs, total, firecrawlCalls };
}

function parseKPMGMarkdown(md) {
  const jobs = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/www\.kpmguscareers\.com\/jobdetail\/\?jobId=\d+)\)/g;
  let match;
  while ((match = linkRegex.exec(md)) !== null) {
    const rawText = match[1].replace(/\\n/g, '\n').replace(/\\/g, '');
    const applyUrl = match[2];
    const lines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    let title = '', location = '';
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (/^(early career|experienced|internship|contractor|executive)$/i.test(l)) continue;
      if (/^(advisory|audit|tax|consulting|business support|innovation|federal|performance)/i.test(l) && l.length < 40) continue;
      if (/^\d+ location/i.test(l)) continue;
      if (l.includes('|') && l.includes(',')) { location = l.split('|').slice(1).join('|').trim(); continue; }
      if (!title && l.length >= 10) title = l;
    }
    if (!title || title.length < 5) continue;
    jobs.push({ title, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }
  return jobs;
}

// ========== Macquarie: Firecrawl markdown (fix location artifact) ==========
async function scrapeMacquarie(url) {
  const allJobs = [];
  const seenIds = new Set();

  const md = await scrapePage(url, 'markdown');
  let firecrawlCalls = 1;

  const linkRegex = /\[([^\]]+)\]\((https?:\/\/recruitment\.macquarie\.com\/[^\s)]*JobDetail\?jobId=\d+)\)/g;
  let match;
  while ((match = linkRegex.exec(md)) !== null) {
    const rawTitle = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const applyUrl = match[2];
    if (rawTitle.length < 3 || rawTitle.length > 300) continue;
    if (/^(view details|apply|set up|search|filter)/i.test(rawTitle)) continue;
    const jobIdMatch = applyUrl.match(/jobId=(\d+)/);
    const jobId = jobIdMatch ? jobIdMatch[1] : applyUrl;
    if (seenIds.has(jobId)) continue;
    seenIds.add(jobId);
    
    const afterLink = md.substring(match.index + match[0].length, match.index + match[0].length + 500);
    const locMatch = afterLink.match(/(?:Office Location|Location)[:\s]*\n*([^\n]+)/i);
    // Clean markdown image artifacts from location
    let location = locMatch ? locMatch[1].trim().replace(/!\[.*?\]\([^)]+\)/g, '').replace(/\]\([^)]+\)/g, '').trim() : '';
    // If location still looks like markdown junk, clear it
    if (location.startsWith(']') || location.startsWith('(') || location.startsWith('!')) location = '';
    
    allJobs.push({ title: rawTitle, apply_url: applyUrl, location, division: '', type: 'Other', start_year: '', description: '' });
  }

  console.log(`Macquarie: found ${allJobs.length} jobs. Credits: ${firecrawlCalls}`);
  return { jobs: allJobs, total: allJobs.length, firecrawlCalls };
}

// ========== Workday (Houlihan Lokey, Apollo, etc): Firecrawl with scroll ==========
async function scrapeWorkday(url) {
  const allJobs = [];
  const seenUrls = new Set();
  let firecrawlCalls = 0;

  console.log('Workday: using Firecrawl with scroll...');
  const result = await firecrawl.scrape(url, {
    formats: ['markdown'], waitFor: 8000,
    actions: [
      { type: 'wait', milliseconds: 8000 },
      { type: 'scroll', direction: 'down', amount: 10 },
      { type: 'wait', milliseconds: 3000 },
      { type: 'scroll', direction: 'down', amount: 10 },
      { type: 'wait', milliseconds: 3000 },
      { type: 'scroll', direction: 'down', amount: 10 },
      { type: 'wait', milliseconds: 2000 },
    ],
  });
  firecrawlCalls++;
  const md = result.markdown || result.data?.markdown || '';
  console.log(`Workday: markdown length ${md.length}`);

  if (!md || md.length < 200) return { jobs: [], total: 0, firecrawlCalls };

  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]*myworkdayjobs\.com[^\s)]*\/job\/[^\s)]+)\)/g;
  let match;
  while ((match = linkRegex.exec(md)) !== null) {
    const rawTitle = match[1].replace(/\*\*/g, '').replace(/\\n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const applyUrl = match[2];
    if (rawTitle.length < 3 || rawTitle.length > 300) continue;
    if (/^(search|filter|sort|sign|cookie|view all|show more)/i.test(rawTitle)) continue;
    if (seenUrls.has(applyUrl)) continue;
    seenUrls.add(applyUrl);
    allJobs.push({ title: rawTitle, apply_url: applyUrl, location: '', division: '', type: 'Other', start_year: '', description: '' });
  }

  if (allJobs.length === 0) {
    const genericLinks = parseGenericJobLinks(md, new URL(url).origin);
    for (const j of genericLinks) {
      if (!seenUrls.has(j.apply_url)) { seenUrls.add(j.apply_url); allJobs.push(j); }
    }
  }

  console.log(`Workday: found ${allJobs.length} jobs. Credits: ${firecrawlCalls}`);
  return { jobs: allJobs, total: allJobs.length, firecrawlCalls };
}

// ========== BNP Paribas: Firecrawl + LLM ==========
async function scrapeBNPParibas(url, base44, companyName, keywords) {
  let firecrawlCalls = 0;

  console.log('BNP: using Firecrawl with extended wait + scroll...');
  const result = await firecrawl.scrape(url, {
    formats: ['markdown'], waitFor: 10000,
    actions: [
      { type: 'wait', milliseconds: 10000 },
      { type: 'scroll', direction: 'down', amount: 20 },
      { type: 'wait', milliseconds: 5000 },
      { type: 'scroll', direction: 'down', amount: 20 },
      { type: 'wait', milliseconds: 3000 },
      { type: 'scroll', direction: 'down', amount: 20 },
      { type: 'wait', milliseconds: 3000 },
    ],
  });
  firecrawlCalls++;
  const md = result.markdown || result.data?.markdown || '';
  console.log(`BNP: markdown length ${md.length}`);
  if (!md || md.length < 200) return { jobs: [], total: 0, firecrawlCalls };

  const totalMatch = md.match(/(\d+)\s+JOB OFFERS/i) || md.match(/(\d+)\s+offers/i);
  const total = totalMatch ? parseInt(totalMatch[1]) : 0;

  const allJobs = await parseJobsWithLLM(md, companyName || 'BNP Paribas', keywords || 'intern, analyst, summer, graduate, trainee', base44);

  console.log(`BNP: found ${allJobs.length} jobs (expected: ${total}). Credits: ${firecrawlCalls}`);
  return { jobs: allJobs, total: total || allJobs.length, firecrawlCalls };
}

// ========== GS-specific regex parser ==========
function parseGSJobs(markdown) {
  const jobs = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+\/roles\/\d+)\)/g;
  let match;
  while ((match = linkRegex.exec(markdown)) !== null) {
    const rawText = match[1];
    const applyUrl = match[2];
    const cleanText = rawText.replace(/\\+n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const parts = cleanText.split('|').map(s => s.trim());
    let startYear = '', location = '', division = '', title = cleanText, type = 'Other';
    if (parts.length >= 4) {
      startYear = parts[0].match(/\d{4}/)?.[0] || '';
      location = parts[2] || parts[1] || '';
      division = parts.slice(3, -1).join(', ');
      const levelStr = parts[parts.length - 1].toLowerCase();
      if (levelStr.includes('summer analyst') || levelStr.includes('summer associate')) type = 'Summer Internship';
      else if (levelStr.includes('new analyst') || levelStr.includes('analyst')) type = 'Full-Time Analyst';
      else if (levelStr.includes('seasonal') || levelStr.includes('off cycle') || levelStr.includes('off-cycle')) type = 'Off-Cycle Internship';
      else if (levelStr.includes('industrial') || levelStr.includes('placement') || levelStr.includes('work placement')) type = 'Industrial Placement';
      else if (levelStr.includes('spring week') || levelStr.includes('insight')) type = 'Spring Week / Insight Program';
      else if (levelStr.includes('graduate')) type = 'Graduate Programme';
    } else if (parts.length === 3) {
      startYear = parts[0].match(/\d{4}/)?.[0] || '';
      location = parts[1] || '';
    }
    jobs.push({ title, division, location, type, start_year: startYear, apply_url: applyUrl, description: '' });
  }
  return jobs;
}

// ========== Morgan Stanley parser ==========
function parseMorganStanleyJobs(markdown) {
  const jobs = [];
  const seenOppIds = new Set();
  const jobBlocks = markdown.split(/STUDENTS\s*&\s*GRADUATES/i).slice(1);
  for (const block of jobBlocks) {
    const titleMatch = block.match(/^\s*\n+([^\n]+?)\s*\n/);
    const applyMatch = block.match(/\(https?:\/\/morganstanley\.tal\.net\/[^)]*\/opp\/(\d+)[^)]*\)/);
    const learnMoreMatch = block.match(/\(https?:\/\/www\.morganstanley\.com\/careers\/students-graduates\/opportunities\/(\d+)\)/);
    if (!titleMatch) continue;
    const title = titleMatch[1].trim();
    if (title.length < 5 || /^(filter|sort|search|next)/i.test(title)) continue;
    const applyUrl = applyMatch 
      ? `https://morganstanley.tal.net/vx/candidate/so/pm/1/pl/1/opp/${applyMatch[1]}`
      : learnMoreMatch 
        ? `https://www.morganstanley.com/careers/students-graduates/opportunities/${learnMoreMatch[1]}`
        : '';
    if (!applyUrl) continue;
    const oppId = (applyMatch && applyMatch[1]) || (learnMoreMatch && learnMoreMatch[1]) || '';
    if (oppId && seenOppIds.has(oppId)) continue;
    if (oppId) seenOppIds.add(oppId);
    let location = '', division = '';
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    for (let i = 1; i < Math.min(lines.length, 6); i++) {
      if (/,\s*(United|Germany|France|Canada|Japan|Singapore|Hong Kong|India|Australia|Brazil|Switzerland)/i.test(lines[i])) { location = lines[i]; break; }
    }
    for (let i = 1; i < Math.min(lines.length, 5); i++) {
      if (lines[i] === location) break;
      if (/^(Institutional|Investment|Wealth|Operations|Technology|Company|Firm)/i.test(lines[i])) { division = lines[i]; break; }
    }
    let type = 'Other';
    const typeMatch = block.match(/Program Type:\s*(\w[\w\s]*)/i);
    if (typeMatch) {
      const t = typeMatch[1].trim().toLowerCase();
      if (t.includes('internship') || t.includes('intern')) type = 'Summer Internship';
      else if (t.includes('full time') || t.includes('full-time')) type = 'Full-Time Analyst';
      else if (t.includes('apprentice')) type = 'Graduate Programme';
    }
    const deadlineMatch = block.match(/Application Deadline:\s*([^\n]+)/);
    jobs.push({ title, division, location, type, start_year: '', apply_url: applyUrl, description: deadlineMatch ? `Deadline: ${deadlineMatch[1].trim()}` : '' });
  }
  return jobs;
}

// ========== Generic link-based parser ==========
function parseGenericJobLinks(markdown, baseDomain) {
  const jobs = [];
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let match;
  const jobUrlPatterns = ['/job/', '/jobs/', '/job-details/', '/job-detail/', '/position/', '/requisition/', '/opening/', '/career/', '/vacancy/', '/opp/', '/opportunities/', 'JobDetails', '/programs/', '/job-offer/'];
  const skipTextPatterns = /^(search|filter|sort|page|next|prev|back|home|sign|log in|apply now|get matched|skip|view all|show more|load more|cookie|privacy|terms|contact|about|faq|learn more|done|clear|start new)/i;
  const skipUrlPatterns = /\.(png|jpg|jpeg|svg|webp|gif|css|js|pdf)(\?|$)/i;
  while ((match = linkRegex.exec(markdown)) !== null) {
    const rawText = match[1].replace(/\\+n/g, ' ').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
    const url = match[2];
    if (rawText.length < 3 || rawText.length > 300) continue;
    if (skipTextPatterns.test(rawText)) continue;
    if (skipUrlPatterns.test(url)) continue;
    const isJobUrl = jobUrlPatterns.some(p => url.toLowerCase().includes(p.toLowerCase())) || /\/\d{5,}/.test(url);
    if (!isJobUrl) continue;
    const cleanTitle = rawText.replace(/\*\*/g, '').trim();
    jobs.push({ title: cleanTitle, division: '', location: '', type: 'Other', start_year: '', apply_url: url, description: '' });
  }
  return jobs;
}

// ========== LLM enrichment ==========
async function enrichJobsWithLLM(jobs, companyName, base44) {
  if (jobs.length === 0) return jobs;
  const titleList = jobs.map((j, i) => `${i}: ${j.title}`).join('\n');
  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `I have ${jobs.length} job listings from ${companyName}. Parse structured metadata from each title.
For each job (by index), extract: location, division, type (one of: "Summer Internship", "Full-Time Analyst", "Off-Cycle Internship", "Industrial Placement", "Spring Week / Insight Program", "Graduate Programme", "Part-Time", "Other"), start_year.
Titles:\n${titleList}`,
    response_json_schema: {
      type: 'object',
      properties: {
        jobs: { type: 'array', items: { type: 'object', properties: {
          index: { type: 'number' }, location: { type: 'string' },
          division: { type: 'string' }, type: { type: 'string' }, start_year: { type: 'string' },
        }}}
      }
    },
    model: 'gemini_3_flash',
  });
  for (const e of (result.jobs || [])) {
    const idx = e.index;
    if (idx >= 0 && idx < jobs.length) {
      if (e.location && !jobs[idx].location) jobs[idx].location = e.location;
      if (e.division && !jobs[idx].division) jobs[idx].division = e.division;
      if (e.type && e.type !== 'Other') jobs[idx].type = e.type;
      if (e.start_year && !jobs[idx].start_year) jobs[idx].start_year = e.start_year;
    }
  }
  return jobs;
}

// ========== LLM-based full parser ==========
async function parseJobsWithLLM(markdown, companyName, keywords, base44) {
  const truncated = markdown.length > 15000 ? markdown.substring(0, 15000) : markdown;
  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `Extract ALL job listings from this careers page markdown for ${companyName}.
Keywords: ${keywords || 'intern, analyst, summer, graduate'}.
For each job, extract: title, apply_url, location, division, type, start_year.
Page content:\n${truncated}`,
    response_json_schema: {
      type: 'object',
      properties: {
        jobs: { type: 'array', items: { type: 'object', properties: {
          title: { type: 'string' }, apply_url: { type: 'string' },
          location: { type: 'string' }, division: { type: 'string' },
          type: { type: 'string' }, start_year: { type: 'string' },
        }}}
      }
    },
    model: 'gemini_3_flash',
  });
  return (result.jobs || []).map(j => ({
    title: j.title || '', division: j.division || '', location: j.location || '',
    type: j.type || 'Other', start_year: j.start_year || '',
    apply_url: j.apply_url || '', description: '',
  }));
}

// ========== Utilities ==========
function detectTotalAndPagination(markdown, atsUrl) {
  const gsMatch = markdown.match(/Showing\s+\d+\s+of\s+(\d+)\s+match/i);
  if (gsMatch) return { total: parseInt(gsMatch[1]), perPage: 20, style: 'query' };
  const resultsMatch = markdown.match(/(\d+)\s+Results?\b/i);
  if (resultsMatch) return { total: parseInt(resultsMatch[1]), perPage: 999, style: 'scroll' };
  const boaMatch = markdown.match(/(\d+)\s*relevant\s+jobs/i);
  if (boaMatch) {
    const total = parseInt(boaMatch[1]);
    const rowsMatch = atsUrl && atsUrl.match(/rows=(\d+)/);
    const perPage = rowsMatch ? parseInt(rowsMatch[1]) : 10;
    return { total, perPage, style: 'boa_start' };
  }
  const genericMatch = markdown.match(/(\d+)\s+(?:jobs?|positions?|openings?|results?)\s+found/i);
  if (genericMatch) return { total: parseInt(genericMatch[1]), perPage: 25, style: 'query' };
  return { total: 0, perPage: 25, style: 'query' };
}

function buildPageUrl(baseUrl, pageNum) {
  const url = new URL(baseUrl);
  url.searchParams.set('page', String(pageNum));
  return url.toString();
}

function deduplicateJobs(jobs) {
  const seenUrls = new Set();
  const unique = [];
  for (const job of jobs) {
    if (!job.apply_url || job.apply_url.length < 5) continue;
    let normalizedUrl = job.apply_url.replace(/#.*$/, '').replace(/\/$/, '');
    const hasJobIdInQuery = /[?&](jobid|id|requisition|req)=/i.test(normalizedUrl);
    if (!hasJobIdInQuery) normalizedUrl = normalizedUrl.split('?')[0];
    if (seenUrls.has(normalizedUrl)) continue;
    seenUrls.add(normalizedUrl);
    unique.push(job);
  }
  return unique;
}

// ========== MAIN HANDLER ==========
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  // Support both scheduled (automated) and manual (admin) invocations
  const isScheduled = req.headers.get('x-base44-scheduled') === 'true';
  if (!isScheduled) {
    try {
      const user = await base44.auth.me();
      if (!user || user.role !== 'admin') {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    } catch (e) {
      // If auth fails, it might be a service-role invocation from scanTrackrJobs — allow
    }
  }

  const { company_id } = await req.json();
  if (!company_id) return Response.json({ error: 'company_id required' }, { status: 400 });

  const companies = await base44.asServiceRole.entities.TrackedCompany.filter({ id: company_id });
  const company = companies[0];
  if (!company) return Response.json({ error: 'Company not found' }, { status: 404 });

  console.log(`Scraping ${company.name}: ${company.ats_url}`);
  const baseDomain = new URL(company.ats_url).origin;
  let firecrawlCalls = 0;

  // Detect ATS type
  const isJPMC = /jpmorganchase\.com\/careers\/explore-opportunities\/programs/.test(company.ats_url);
  const isTalNet = !isJPMC && /\.tal\.net/.test(company.ats_url);
  const isDeutscheBank = /careers\.db\.com/.test(company.ats_url) || /db\.recsolu\.com/.test(company.ats_url);
  const isUBS = /jobs\.ubs\.com\/TGnewUI/.test(company.ats_url);
  const isSocGen = /careers\.societegenerale\.com/.test(company.ats_url);
  const isStandardCharteredGo = /jobs\.standardchartered\.com\/go\//.test(company.ats_url);
  const isPhenomPeople = /jobs\.rbc\.com/.test(company.ats_url);
  const isKPMG = /kpmguscareers\.com/.test(company.ats_url);
  const isMacquarie = /recruitment\.macquarie\.com/.test(company.ats_url);
  const isWorkday = /\.myworkdayjobs\.com/.test(company.ats_url);
  const isBNP = /group\.bnpparibas/.test(company.ats_url);
  const isMorganStanley = !isJPMC && !isTalNet && /morganstanley\.com\/careers/.test(company.ats_url);
  const isTalentBrew = !isJPMC && !isMorganStanley && !isTalNet && !isDeutscheBank && !isUBS && !isSocGen && !isStandardCharteredGo && !isPhenomPeople && !isKPMG && !isMacquarie && !isWorkday && !isBNP && /\/search-jobs/.test(company.ats_url) && !/higher\.gs\.com/.test(company.ats_url);

  let allJobs = [];
  let parseMethod = '';
  let total = 0;
  let style = 'unknown';

  try {
    if (isJPMC) {
      const result = await scrapeJPMCPrograms(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'jpmc_tabs'; style = 'jpmc';
    } else if (isTalNet) {
      const result = await scrapeTalNet(company.ats_url);
      allJobs = result.jobs; total = result.total;
      parseMethod = 'talnet_direct'; style = 'talnet';
    } else if (isKPMG) {
      const result = await scrapeKPMG(company.ats_url, base44, company.name, company.keywords);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'kpmg_firecrawl'; style = 'kpmg';
    } else if (isMacquarie) {
      const result = await scrapeMacquarie(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'macquarie'; style = 'macquarie';
    } else if (isWorkday) {
      const result = await scrapeWorkday(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'workday'; style = 'workday';
    } else if (isBNP) {
      const result = await scrapeBNPParibas(company.ats_url, base44, company.name, company.keywords);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'bnp_paribas'; style = 'bnp';
    } else if (isTalentBrew) {
      const result = await scrapeTalentBrewAllPages(company.ats_url, baseDomain);
      allJobs = result.jobs; total = result.total;
      parseMethod = 'talentbrew_paginated'; style = 'talentbrew';
      if (allJobs.length === 0) {
        const md = await scrapePage(company.ats_url, 'markdown');
        firecrawlCalls++;
        if (md && md.length > 200) {
          allJobs = parseGenericJobLinks(md, baseDomain);
          parseMethod = 'talentbrew_firecrawl';
          if (allJobs.length === 0) {
            allJobs = await parseJobsWithLLM(md, company.name, company.keywords, base44);
            parseMethod = 'talentbrew_llm';
          }
        }
      }
    } else if (isDeutscheBank) {
      const result = await scrapeDeutscheBank(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'deutsche_bank'; style = 'deutsche_bank';
    } else if (isUBS) {
      const result = await scrapeUBSBrassRing(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'ubs_brassring'; style = 'ubs_brassring';
    } else if (isSocGen) {
      const result = await scrapeSocieteGenerale(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'socgen_algolia'; style = 'socgen';
    } else if (isStandardCharteredGo) {
      const result = await scrapeStandardCharteredGo(company.ats_url);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'sc_go_listing'; style = 'sc_go';
    } else if (isPhenomPeople) {
      const result = await scrapePhenomPeople(company.ats_url, baseDomain);
      allJobs = result.jobs; total = result.total; firecrawlCalls = result.firecrawlCalls;
      parseMethod = 'phenom_people'; style = 'phenom';
    } else {
      // Generic: scrape markdown with Firecrawl
      const page1Md = await scrapePage(company.ats_url, 'markdown');
      firecrawlCalls++;
      if (!page1Md || page1Md.length < 200) {
        await base44.asServiceRole.entities.TrackedCompany.update(company.id, {
          status: 'failed', last_error: 'Scrape returned empty content',
        });
        return Response.json({ error: 'Empty content' }, { status: 500 });
      }

      const pag = detectTotalAndPagination(page1Md, company.ats_url);
      total = pag.total; const perPage = pag.perPage; style = pag.style;
      console.log(`Detected ${total} total results (style: ${style})`);

      allJobs = parseGSJobs(page1Md);
      parseMethod = 'gs_regex';
      if (allJobs.length === 0) { allJobs = parseGenericJobLinks(page1Md, baseDomain); parseMethod = 'generic_links'; }
      if (allJobs.length === 0) { allJobs = await parseJobsWithLLM(page1Md, company.name, company.keywords, base44); parseMethod = 'llm_full'; }

      if (style === 'query' && total > 0 && perPage > 0) {
        const totalPages = Math.min(Math.ceil(total / perPage), 10);
        for (let p = 2; p <= totalPages; p++) {
          const md = await scrapePage(buildPageUrl(company.ats_url, p), 'markdown');
          firecrawlCalls++;
          if (!md || md.length < 100) continue;
          let pageJobs = [];
          if (parseMethod === 'gs_regex') pageJobs = parseGSJobs(md);
          else if (parseMethod === 'generic_links') pageJobs = parseGenericJobLinks(md, baseDomain);
          else pageJobs = await parseJobsWithLLM(md, company.name, company.keywords, base44);
          allJobs.push(...pageJobs);
        }
      } else if (style === 'boa_start' && total > 0 && perPage > 0) {
        const totalPages = Math.min(Math.ceil(total / perPage), 10);
        for (let p = 2; p <= totalPages; p++) {
          const offset = (p - 1) * perPage;
          const pageUrl = company.ats_url.replace(/start=\d+/, `start=${offset}`);
          const md = await scrapePage(pageUrl, 'markdown');
          firecrawlCalls++;
          if (!md || md.length < 100) continue;
          let pageJobs = parseGenericJobLinks(md, baseDomain);
          if (pageJobs.length === 0) pageJobs = await parseJobsWithLLM(md, company.name, company.keywords, base44);
          allJobs.push(...pageJobs);
        }
      }
    }
  } catch (scrapeError) {
    console.error(`Scrape failed for ${company.name}: ${scrapeError.message}`);
    await base44.asServiceRole.entities.TrackedCompany.update(company.id, {
      status: 'failed', last_error: scrapeError.message,
    });
    return Response.json({ error: scrapeError.message }, { status: 500 });
  }

  if (allJobs.length === 0) {
    await base44.asServiceRole.entities.TrackedCompany.update(company.id, {
      status: 'failed', last_error: `${parseMethod || 'unknown'} returned no jobs`,
    });
    return Response.json({ error: 'No jobs found' }, { status: 500 });
  }

  // Deduplicate
  const uniqueJobs = deduplicateJobs(allJobs);
  console.log(`After dedup: ${uniqueJobs.length} unique jobs (expected: ${total}). Credits: ${firecrawlCalls}`);

  // Enrich with LLM
  let enrichedJobs = uniqueJobs;
  if (uniqueJobs.length > 0 && parseMethod !== 'gs_regex') {
    enrichedJobs = await enrichJobsWithLLM(uniqueJobs, company.name, base44);
  }

  // Filter non-student jobs using LLM
  enrichedJobs = await filterStudentRelevantJobs(enrichedJobs, base44);

  // Save to DB
  const today = new Date().toISOString().split('T')[0];
  const existingJobs = await base44.asServiceRole.entities.TrackedJob.filter({ company_id: company.id }, '-created_date', 500);
  const existingByUrl = {};
  for (const ej of existingJobs) existingByUrl[ej.apply_url] = ej;

  const foundUrls = new Set(enrichedJobs.map(j => j.apply_url));
  const toCreate = [];
  for (const job of enrichedJobs) {
    if (existingByUrl[job.apply_url]) continue;
    toCreate.push({
      title: job.title, company: company.name, company_id: company.id,
      division: job.division || '', location: job.location || '',
      type: job.type || 'Other', start_year: job.start_year || '',
      apply_url: job.apply_url, description: job.description || '',
      first_seen: today, last_seen: today, still_active: true, status: 'open',
    });
  }

  for (let i = 0; i < toCreate.length; i += 25) {
    await withRetry(() => base44.asServiceRole.entities.TrackedJob.bulkCreate(toCreate.slice(i, i + 25)));
    if (i + 25 < toCreate.length) await new Promise(r => setTimeout(r, 500));
  }

  const toUpdate = existingJobs.filter(ej => foundUrls.has(ej.apply_url));
  for (let i = 0; i < toUpdate.length; i++) {
    await withRetry(() => base44.asServiceRole.entities.TrackedJob.update(toUpdate[i].id, {
      last_seen: today, still_active: true, status: 'open',
    }));
    if ((i + 1) % 5 === 0) await new Promise(r => setTimeout(r, 300));
  }

  const goneJobs = existingJobs.filter(ej => ej.still_active && !foundUrls.has(ej.apply_url));
  for (let i = 0; i < goneJobs.length; i++) {
    await withRetry(() => base44.asServiceRole.entities.TrackedJob.update(goneJobs[i].id, { still_active: false }));
    if ((i + 1) % 5 === 0) await new Promise(r => setTimeout(r, 300));
  }

  await base44.asServiceRole.entities.TrackedCompany.update(company.id, {
    status: 'verified', last_scraped: new Date().toISOString(),
    last_error: '', jobs_found_last: enrichedJobs.length,
  });

  console.log(`Done: ${toCreate.length} new, ${toUpdate.length} updated, ${enrichedJobs.length} total. Credits: ${firecrawlCalls}`);

  return Response.json({
    success: true, company: company.name,
    total_found: enrichedJobs.length, new_jobs: toCreate.length,
    updated_jobs: toUpdate.length, total_expected: total,
    parse_method: parseMethod, pagination_style: style,
    firecrawl_credits_used: firecrawlCalls,
    jobs_preview: enrichedJobs.slice(0, 5),
  });
});