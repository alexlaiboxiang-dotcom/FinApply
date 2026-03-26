import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const { event, data } = await req.json();

  const company = data;
  if (!company) return Response.json({ skipped: true, reason: 'no data' });

  const linkedinUrl = company.linkedin_url;
  if (!linkedinUrl) return Response.json({ skipped: true, reason: 'no linkedin_url' });

  // For updates, only scrape if overview is still empty
  if (event?.type === 'update' && company.linkedin_overview) {
    return Response.json({ skipped: true, reason: 'overview already exists' });
  }

  const divisions = [
    "Investment Banking", "Investment Management", "Consulting Services",
    "Private Equity", "Venture Capital", "Wealth Management",
    "Real Estate", "Hedge Fund", "Corporate Advisory", "Restructuring"
  ];

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt: `Look up the company "${company.name}" on LinkedIn (URL: ${linkedinUrl}). Based on what you find, do two things:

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
    console.warn('No overview generated for', company.name);
    return Response.json({ skipped: true, reason: 'no overview generated' });
  }

  const updateData = { linkedin_overview: overview };
  if (newDivision && newDivision !== company.division) {
    updateData.division = newDivision;
  }

  await base44.asServiceRole.entities.BoutiqueCompany.update(event.entity_id, updateData);

  console.log(`Scraped overview for ${company.name}: ${overview.substring(0, 100)}...`);

  return Response.json({
    success: true,
    company: company.name,
    overview_length: overview.length,
    division: newDivision
  });
});