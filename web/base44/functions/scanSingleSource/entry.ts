import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const FIRECRAWL_API_KEY = Deno.env.get("FIRECRAWL_API_KEY");

async function scrapeWithFirecrawl(url) {
  const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${FIRECRAWL_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url,
      formats: ["markdown"],
      waitFor: 2000,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Firecrawl error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data?.data?.markdown || "";
}

const EXTRACTION_PROMPT = (sourceLabel, chunk) => `Below is the raw markdown content scraped from a finance job tracker page (${sourceLabel}).
Each row in the table represents one job/programme listing.

Extract EVERY listing you can find. For each one extract:
- Company name
- Programme/job title (exact)
- Status: ONLY mark as "closed" if the page EXPLICITLY says "Closed", "Applications Closed", "No Longer Accepting Applications", or "Filled". If the status says "Offers Out", "Under Review", "In Progress", or is blank/unclear/missing, mark as "open". When in doubt, default to "open".
- Deadline date if shown (format YYYY-MM-DD, omit if not shown)
- Location (city/country, omit if not shown)
- Division: map to one of: Investment Banking, Private Equity, Venture Capital, Asset Management, Hedge Fund, Sales & Trading, Equity Research, Wealth Management, Corporate Finance, Risk Management, Quantitative Finance, Consulting, Fintech
- Apply URL: extract the actual href from any markdown links like [text](url)

Be thorough — extract every single row. Do not skip any.

---PAGE CONTENT---
${chunk}`;

const JOB_SCHEMA = {
  type: "object",
  properties: {
    jobs: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          company: { type: "string" },
          division: { type: "string" },
          location: { type: "string" },
          status: { type: "string", enum: ["open", "closed"] },
          deadline: { type: "string" },
          apply_url: { type: "string" },
        }
      }
    }
  }
};

async function parseJobs(base44, markdown, sourceLabel) {
  if (!markdown || markdown.length < 100) {
    throw new Error("Page content too short or empty");
  }

  // Use gemini_3_flash — huge context window, fast, handles 200k+ chars
  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: EXTRACTION_PROMPT(sourceLabel, markdown.slice(0, 200000)),
    response_json_schema: JOB_SCHEMA,
    model: "gemini_3_flash",
  });

  return result?.jobs || [];
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const body = await req.json();
  const { url, label, type, start_year, region } = body;

  if (!url) {
    return Response.json({ error: 'url is required' }, { status: 400 });
  }

  try {
    const markdown = await scrapeWithFirecrawl(url);
    const jobs = await parseJobs(base44, markdown, label || url);

    // Load existing jobs for dedup
    const existing = await base44.asServiceRole.entities.Job.list('-created_date', 2000);

    // Normalize strings for fuzzy matching: lowercase, collapse whitespace, strip punctuation
    const normalize = (s) => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

    // Build dedup map using normalized company+title as key
    const existingMap = new Map();
    for (const j of existing) {
      const key = `${normalize(j.company)}|${normalize(j.title)}`;
      // Keep the newest record (first encountered since sorted by -created_date)
      if (!existingMap.has(key)) {
        existingMap.set(key, j);
      }
    }

    // Build a map of company -> logo_url from existing jobs
    const companyLogoMap = {};
    for (const j of existing) {
      if (j.company_logo_url && j.company) {
        companyLogoMap[normalize(j.company)] = j.company_logo_url;
      }
    }

    const toCreate = [];
    const toUpdate = [];

    for (const j of jobs) {
      if (!j.company || !j.title) continue;
      // Skip placeholder entries from the-trackr where programme name is not yet announced
      if (/\bTBC\b/i.test(j.title) || /\bto be confirmed\b/i.test(j.title)) continue;
      const key = `${normalize(j.company)}|${normalize(j.title)}`;

      // Use the source region as location fallback when scraped location is empty or vague
      let location = j.location || '';
      const locLower = location.toLowerCase().trim();
      const isVague = !locLower || /^\d+\s+location/.test(locLower) || locLower === 'multiple' || locLower === 'various' || locLower === 'global' || locLower === 'remote';
      if (isVague && region) {
        location = region;
      }

      // Extract start year from the title if possible (e.g. "2027 Summer Analyst" → "2027")
      const titleYearMatch = j.title?.match(/\b(202[4-9]|203[0-9])\b/);
      const resolvedStartYear = titleYearMatch ? titleYearMatch[1] : (start_year || '');

      const jobData = {
        title: j.title,
        company: j.company,
        division: j.division || 'Investment Banking',
        location,
        deadline: j.deadline || '',
        apply_url: j.apply_url || '',
        status: j.status || 'open',
        type: type || '',
        start_year: resolvedStartYear,
      };

      if (existingMap.has(key)) {
        const existingJob = existingMap.get(key);
        const updates = {};
        // Only update status from open→closed, never closed→open from a scan
        // (to avoid LLM misclassification flipping status back and forth)
        // Jobs can only be re-opened manually or via explicit "open" from a scan that was previously open
        if (existingJob.status === 'open' && jobData.status === 'closed') updates.status = jobData.status;
        if (!existingJob.start_year && jobData.start_year) updates.start_year = jobData.start_year;
        if (!existingJob.type && jobData.type) updates.type = jobData.type;
        if (jobData.apply_url && jobData.apply_url.length > (existingJob.apply_url?.length || 0)) updates.apply_url = jobData.apply_url;
        if (jobData.deadline && !existingJob.deadline) updates.deadline = jobData.deadline;
        if (jobData.location && !existingJob.location) updates.location = jobData.location;
        if (Object.keys(updates).length > 0) {
          toUpdate.push({ id: existingJob.id, ...updates });
        }
      } else {
        // Reuse existing logo from same company if available
        const existingLogo = companyLogoMap[normalize(j.company)];
        if (existingLogo) {
          jobData.company_logo_url = existingLogo;
        }
        toCreate.push(jobData);
      }
    }

    if (toCreate.length > 0) {
      await base44.asServiceRole.entities.Job.bulkCreate(toCreate);
    }
    for (const { id, ...updates } of toUpdate) {
      await base44.asServiceRole.entities.Job.update(id, updates);
    }

    return Response.json({
      success: true,
      found: jobs.length,
      added: toCreate.length,
      updated: toUpdate.length,
      markdown_length: markdown.length,
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});