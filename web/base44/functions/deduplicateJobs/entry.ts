import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

// Normalize strings for fuzzy matching: lowercase, collapse whitespace, strip punctuation
const normalize = (s) => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (user?.role !== 'admin') {
    return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  // Load all jobs
  const allJobs = await base44.asServiceRole.entities.Job.list('-created_date', 2000);

  // Group by normalized company+title
  const groups = {};
  for (const job of allJobs) {
    const key = `${normalize(job.company)}|${normalize(job.title)}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(job);
  }

  const body = await req.json().catch(() => ({}));
  const maxDeletes = body.maxDeletes || 50;

  const toDelete = [];

  for (const [key, dupes] of Object.entries(groups)) {
    if (dupes.length <= 1) continue;

    // Pick the best record to keep:
    // Prefer open over closed, then newest (most recently updated)
    dupes.sort((a, b) => {
      // Prefer open status
      if (a.status === 'open' && b.status !== 'open') return -1;
      if (b.status === 'open' && a.status !== 'open') return 1;
      // Then prefer newer updated_date
      return new Date(b.updated_date) - new Date(a.updated_date);
    });

    const keeper = dupes[0];
    const deletable = dupes.slice(1);

    // Merge useful fields from duplicates into the keeper before deleting
    let mergeUpdates = {};
    for (const dup of deletable) {
      if (!keeper.apply_url && dup.apply_url) mergeUpdates.apply_url = dup.apply_url;
      if (!keeper.deadline && dup.deadline) mergeUpdates.deadline = dup.deadline;
      if (!keeper.start_year && dup.start_year) mergeUpdates.start_year = dup.start_year;
      if (!keeper.company_logo_url && dup.company_logo_url) mergeUpdates.company_logo_url = dup.company_logo_url;
      if (!keeper.location && dup.location) mergeUpdates.location = dup.location;
      if (!keeper.type && dup.type) mergeUpdates.type = dup.type;
      if (!keeper.description && dup.description) mergeUpdates.description = dup.description;
    }

    if (Object.keys(mergeUpdates).length > 0) {
      await base44.asServiceRole.entities.Job.update(keeper.id, mergeUpdates);
    }

    for (const dup of deletable) {
      toDelete.push({ id: dup.id, title: dup.title, company: dup.company });
    }
    if (toDelete.length >= maxDeletes) break;
  }

  // Delete duplicates in small batches with delays to avoid rate limits
  for (let i = 0; i < toDelete.length; i++) {
    try {
      await base44.asServiceRole.entities.Job.delete(toDelete[i].id);
    } catch (e) {
      // Ignore 404s (already deleted)
    }
    if ((i + 1) % 10 === 0) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  return Response.json({
    success: true,
    duplicateGroupsFound: Object.values(groups).filter(g => g.length > 1).length,
    recordsDeleted: toDelete.length,
    deleted: toDelete.map(d => `${d.company} - ${d.title}`),
  });
});