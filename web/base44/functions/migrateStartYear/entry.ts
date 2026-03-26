import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  // Get batch offset from payload
  let body = {};
  try { body = await req.json(); } catch {}
  const batchStart = body.batchStart || 0;
  const batchSize = 50;

  const jobs = await base44.asServiceRole.entities.Job.list('-created_date', 2000);
  const batch = jobs.slice(batchStart, batchStart + batchSize);
  let updated = 0;

  for (const job of batch) {
    if (job.start_year) continue;

    const titleMatch = job.title?.match(/\b(202[4-9]|203[0-9])\b/);
    let startYear = titleMatch ? titleMatch[1] : '';

    if (!startYear && job.recruiting_season) {
      const seasonMatch = job.recruiting_season.match(/\d{4}\/(\d{4})/);
      if (seasonMatch) startYear = seasonMatch[1];
    }

    if (startYear) {
      await base44.asServiceRole.entities.Job.update(job.id, { start_year: startYear });
      updated++;
    }
  }

  const hasMore = batchStart + batchSize < jobs.length;

  return Response.json({ 
    success: true, 
    total: jobs.length, 
    processed: batch.length,
    updated,
    hasMore,
    nextBatchStart: hasMore ? batchStart + batchSize : null
  });
});