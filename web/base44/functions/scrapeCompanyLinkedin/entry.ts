import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { company_id } = await req.json();
  if (!company_id) return Response.json({ error: 'company_id is required' }, { status: 400 });

  // Fetch company
  const companies = await base44.entities.BoutiqueCompany.filter({ id: company_id });
  const company = companies?.[0];
  if (!company) return Response.json({ error: 'Company not found' }, { status: 404 });

  const linkedinUrl = company.linkedin_url;
  if (!linkedinUrl) return Response.json({ error: 'No LinkedIn URL for this company' }, { status: 400 });

  const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');

  // Scrape LinkedIn page via Firecrawl
  const scrapeRes = await fetch('https://api.firecrawl.dev/v1/scrape', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${FIRECRAWL_API_KEY}`
    },
    body: JSON.stringify({
      url: linkedinUrl,
      formats: ['markdown']
    })
  });

  if (!scrapeRes.ok) {
    const errText = await scrapeRes.text();
    console.error('Firecrawl scrape failed:', errText);
    return Response.json({ error: 'Failed to scrape LinkedIn page' }, { status: 500 });
  }

  const scrapeData = await scrapeRes.json();
  const markdown = scrapeData?.data?.markdown || '';

  if (!markdown) {
    return Response.json({ error: 'No content found on LinkedIn page' }, { status: 400 });
  }

  // Use LLM to extract overview and re-classify division
  const divisions = [
    "Investment Banking", "Investment Management", "Consulting Services",
    "Private Equity", "Venture Capital", "Wealth Management",
    "Real Estate", "Hedge Fund", "Corporate Advisory", "Restructuring"
  ];

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `You are an expert at classifying finance firms. Given the following scraped LinkedIn page content for the company "${company.name}", do two things:

1. Write a clean, concise company overview (2-4 sentences) summarizing what the firm does, their specialties, and any notable details. Do NOT include any markdown or formatting.
2. Classify the company into the single most appropriate division from this list: ${divisions.join(', ')}

LINKEDIN PAGE CONTENT:
${markdown.substring(0, 8000)}

Return JSON with "overview" (string) and "division" (string from the list above).`,
    response_json_schema: {
      type: "object",
      properties: {
        overview: { type: "string" },
        division: { type: "string", enum: divisions }
      }
    },
    model: "gpt_5_mini"
  });

  const overview = result.overview || '';
  const newDivision = result.division || company.division;

  // Update the company record
  const updateData = { linkedin_overview: overview };
  if (newDivision && newDivision !== company.division) {
    updateData.division = newDivision;
  }

  await base44.entities.BoutiqueCompany.update(company_id, updateData);

  return Response.json({
    success: true,
    overview,
    division: newDivision,
    previous_division: company.division,
    division_changed: newDivision !== company.division
  });
});