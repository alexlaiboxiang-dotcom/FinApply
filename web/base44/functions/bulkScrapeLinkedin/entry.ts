import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (user?.role !== 'admin') return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const batchSize = body.batch_size || 5;



  // Get all companies without an overview but with a linkedin_url
  const allCompanies = await base44.asServiceRole.entities.BoutiqueCompany.list('-created_date', 500);
  const toScrape = allCompanies.filter(c => c.linkedin_url && !c.linkedin_overview);

  console.log(`Total: ${allCompanies.length}, Need scraping: ${toScrape.length}, Batch size: ${batchSize}`);

  // Only process a batch at a time to avoid timeout
  const batch = toScrape.slice(0, batchSize);

  const divisions = [
    "Investment Banking", "Investment Management", "Consulting Services",
    "Private Equity", "Venture Capital", "Wealth Management",
    "Real Estate", "Hedge Fund", "Corporate Advisory", "Restructuring"
  ];

  const results = [];

  for (const company of batch) {
    try {
      await new Promise(r => setTimeout(r, 500));

      const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `Look up the company "${company.name}" on LinkedIn (URL: ${company.linkedin_url}). Based on what you find, do two things:

1. Write a clean, concise company overview (2-4 sentences) summarizing what the firm does, their specialties, and any notable details. Do NOT include any markdown or formatting.
2. Classify the company into the single most appropriate division from this list: ${divisions.join(', ')}

If you cannot find useful information, return overview as empty string and keep the current division "${company.division}".`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            overview: { type: "string" },
            division: { type: "string", enum: divisions }
          }
        },
        model: "gemini_3_flash"
      });

      const overview = result.overview || '';
      const newDivision = result.division || company.division;

      if (!overview) {
        console.warn(`No overview generated for ${company.name}`);
        results.push({ company: company.name, status: 'no_content' });
        continue;
      }

      const updateData = { linkedin_overview: overview };
      if (newDivision && newDivision !== company.division) {
        updateData.division = newDivision;
      }

      await base44.asServiceRole.entities.BoutiqueCompany.update(company.id, updateData);
      console.log(`✓ ${company.name}`);
      results.push({ company: company.name, status: 'success' });
    } catch (err) {
      console.error(`Error for ${company.name}:`, err.message);
      results.push({ company: company.name, status: 'error', error: err.message });
    }
  }

  const succeeded = results.filter(r => r.status === 'success').length;
  const remaining = toScrape.length - batch.length;

  return Response.json({
    total_companies: allCompanies.length,
    needed_scraping: toScrape.length,
    processed: batch.length,
    succeeded,
    remaining,
    results
  });
});