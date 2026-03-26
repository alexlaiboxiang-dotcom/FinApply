import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import Firecrawl from 'npm:@mendable/firecrawl-js@4.17.0';

const firecrawl = new Firecrawl({ apiKey: Deno.env.get("FIRECRAWL_API_KEY") });

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Admin access required' }, { status: 403 });
  }

  const baseUrl = 'https://www.jpmorganchase.com/careers/explore-opportunities/programs';
  
  // Tab indices: 0=School Programs, 1=Early Insight, 2=Internship, 3=Full-Time
  // Use nth-child CSS selectors to click each tab button
  const tabSelectors = [
    null, // tab 0 is default, no click needed
    '[role="tablist"] button:nth-child(2)',  // Early Insight
    '[role="tablist"] button:nth-child(3)',  // Internship  
    '[role="tablist"] button:nth-child(4)',  // Full-Time
  ];
  
  const allPrograms = [];
  const seenSlugs = new Set();
  
  function extractPrograms(md) {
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
      
      // Extract category (first line before **)
      const catMatch = rawText.match(/^([^*\\]+)/);
      const category = catMatch ? catMatch[1].trim() : '';
      
      // Extract location (line after title)
      const afterTitle = rawText.split('**').slice(-1)[0] || '';
      const locMatch = afterTitle.match(/\\?\n\s*([A-Z][a-zA-Z\s,]+?)\\?\n/);
      const location = locMatch ? locMatch[1].trim() : '';
      
      found.push({ title, url: match[2], slug, category, location });
    }
    return found;
  }
  
  // Tab 0 - default
  console.log('Scraping default tab (School Programs)...');
  const result0 = await firecrawl.scrape(baseUrl, { formats: ['markdown'], waitFor: 3000 });
  const md0 = result0.markdown || result0.data?.markdown || '';
  const tab0 = extractPrograms(md0);
  allPrograms.push(...tab0);
  console.log(`Default tab: ${tab0.length} programs`);
  
  // Remaining tabs
  for (let i = 1; i < tabSelectors.length; i++) {
    const tabName = ['', 'Early Insight', 'Internship', 'Full-Time'][i];
    console.log(`Scraping tab: ${tabName}...`);
    try {
      const result = await firecrawl.scrape(baseUrl, {
        formats: ['markdown'],
        waitFor: 2000,
        actions: [
          { type: 'wait', milliseconds: 2000 },
          { type: 'click', selector: tabSelectors[i] },
          { type: 'wait', milliseconds: 2000 },
        ],
      });
      const md = result.markdown || result.data?.markdown || '';
      const tabPrograms = extractPrograms(md);
      allPrograms.push(...tabPrograms);
      console.log(`Tab ${tabName}: ${tabPrograms.length} new programs (${allPrograms.length} total)`);
    } catch (e) {
      console.error(`Tab ${tabName} failed: ${e.message}`);
    }
  }
  
  return Response.json({
    total_programs: allPrograms.length,
    programs: allPrograms,
  });
});