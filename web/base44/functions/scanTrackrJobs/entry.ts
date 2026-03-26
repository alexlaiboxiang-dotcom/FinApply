import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

// Coordinator function: fires off parallel sub-scrapes for Trackr sources + proprietary companies.
// Each sub-function runs independently to avoid timeout limits.
// Staggered invocations to avoid rate-limiting Firecrawl.

const TRACKR_SOURCES = [
  // UK
  { label: "UK Summer Internships", url: "https://app.the-trackr.com/uk-finance/summer-internships", type: "Summer Internship", start_year: "2026", region: "UK" },
  { label: "UK Spring Weeks", url: "https://app.the-trackr.com/uk-finance/spring-weeks", type: "Spring Week / Insight Program", start_year: "2026", region: "UK" },
  { label: "UK Off-Cycle Internships", url: "https://app.the-trackr.com/uk-finance/off-cycle-internships", type: "Off-Cycle Internship", start_year: "", region: "UK" },
  { label: "UK Industrial Placements", url: "https://app.the-trackr.com/uk-finance/industrial-placements", type: "Industrial Placement", start_year: "2026", region: "UK" },
  { label: "UK Graduate Programmes", url: "https://app.the-trackr.com/uk-finance/graduate-programmes", type: "Graduate Programme", start_year: "2026", region: "UK" },
  // NA 2027
  { label: "NA 2027 Summer Internships", url: "https://app.the-trackr.com/na-finance-2027/summer-internships", type: "Summer Internship", start_year: "2027", region: "US" },
  { label: "NA 2027 Full-Time Programmes", url: "https://app.the-trackr.com/na-finance-2027/full-time-programmes", type: "Full-Time Analyst", start_year: "2027", region: "US" },
  { label: "NA 2027 Insight Programmes", url: "https://app.the-trackr.com/na-finance-2027/insight-programmes", type: "Spring Week / Insight Program", start_year: "2027", region: "US" },
  // NA 2026
  { label: "NA 2026 Summer Internships", url: "https://app.the-trackr.com/na-finance-2026/summer-internships", type: "Summer Internship", start_year: "2026", region: "US" },
  { label: "NA 2026 Full-Time Programmes", url: "https://app.the-trackr.com/na-finance-2026/full-time-programmes", type: "Full-Time Analyst", start_year: "2026", region: "US" },
  { label: "NA 2026 Insight Programmes", url: "https://app.the-trackr.com/na-finance-2026/insight-programmes", type: "Spring Week / Insight Program", start_year: "2026", region: "US" },
];

const BATCH_DELAY_MS = 5000; // 5 seconds between batches to avoid rate limits

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  // Allow both scheduled and admin invocations
  const isScheduled = req.headers.get('x-base44-scheduled') === 'true';
  if (!isScheduled) {
    try {
      const user = await base44.auth.me();
      if (user?.role !== 'admin') {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    } catch (e) {
      // Service role invocation — allow
    }
  }

  // ---- Phase 1: Fire off Trackr source scans (staggered in batches of 3) ----
  const TRACKR_BATCH_SIZE = 3;
  for (let i = 0; i < TRACKR_SOURCES.length; i += TRACKR_BATCH_SIZE) {
    const batch = TRACKR_SOURCES.slice(i, i + TRACKR_BATCH_SIZE);
    for (const source of batch) {
      base44.asServiceRole.functions.invoke('scanSingleSource', {
        url: source.url, label: source.label,
        type: source.type, start_year: source.start_year, region: source.region,
      }).catch(() => {});
    }
    // Small delay between batches to avoid Firecrawl rate limits
    if (i + TRACKR_BATCH_SIZE < TRACKR_SOURCES.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  // ---- Phase 2: Fire off proprietary company scrapers (staggered in batches of 2) ----
  let trackedCompanies = [];
  try {
    trackedCompanies = await base44.asServiceRole.entities.TrackedCompany.filter({}, '-created_date', 100);
  } catch (e) {
    console.error('Failed to fetch TrackedCompanies:', e.message);
  }

  const COMPANY_BATCH_SIZE = 2;
  for (let i = 0; i < trackedCompanies.length; i += COMPANY_BATCH_SIZE) {
    const batch = trackedCompanies.slice(i, i + COMPANY_BATCH_SIZE);
    for (const company of batch) {
      base44.asServiceRole.functions.invoke('scrapeCompanyCareers', {
        company_id: company.id,
      }).catch(() => {});
    }
    if (i + COMPANY_BATCH_SIZE < trackedCompanies.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  // ---- Summary ----
  // Estimate daily credit usage
  // Free scrapers: tal.net (Nomura, MS), TalentBrew (Citi, BofA), Recsolu (DB) = 0 credits
  // 1-credit scrapers: GS, SC, Macquarie, HL (Workday), RBC, SocGen = ~6 credits
  // 2-credit scrapers: KPMG, UBS = ~4 credits
  // 4-credit scrapers: JPMC = 4 credits
  // 1-credit scrapers: BNP, Apollo (Workday) = ~2 credits
  // Trackr sources: 11 pages × 1 credit = 11 credits
  // Total: ~27 Firecrawl credits/day + ~17 LLM calls/day

  const summary = {
    success: true,
    message: `Dispatched ${TRACKR_SOURCES.length} Trackr sources + ${trackedCompanies.length} proprietary scrapers (staggered).`,
    trackr_sources: TRACKR_SOURCES.length,
    proprietary_companies: trackedCompanies.map(c => c.name),
    estimated_daily_credits: {
      firecrawl: `~${11 + trackedCompanies.length + 5} credits`, // trackr + companies + extras for pagination
      llm_calls: `~${TRACKR_SOURCES.length + trackedCompanies.length * 2} calls`,
      note: 'Free scrapers (tal.net, TalentBrew, Recsolu) use 0 Firecrawl credits.',
    },
    scanned_at: new Date().toISOString(),
  };
  console.log(JSON.stringify(summary, null, 2));
  return Response.json(summary);
});