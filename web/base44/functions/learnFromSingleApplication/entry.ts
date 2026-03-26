import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const body = await req.json();
  const { userEmail, company, job_title, fills } = body;

  if (!userEmail || !fills) {
    return Response.json({ error: 'Missing required fields' }, { status: 400 });
  }

  // Fetch profile
  const profiles = await base44.asServiceRole.entities.StudentProfile.filter({ created_by: userEmail });
  const profile = profiles?.[0];
  if (!profile) {
    return Response.json({ error: 'No profile found' }, { status: 400 });
  }

  // Only learn from fills that have actual values (skip skipped fields)
  const meaningfulFills = fills.filter(f => f.type !== 'skip' && (f.value || f.values?.length));
  if (meaningfulFills.length === 0) {
    return Response.json({ message: 'No meaningful fills to learn from' });
  }

  // Build a compact summary of what was filled
  const fillSummary = meaningfulFills.map(f => {
    const val = f.values ? f.values.join(', ') : f.value;
    return `"${f.label}": "${val}"`;
  }).join('\n');

  // Build profile facts summary so LLM knows what's already stored
  const profileFactsSummary = `
Name: ${profile.first_name} ${profile.last_name}, Email: ${profile.email}
University: ${profile.education?.map(e => e.university).join(', ') || profile.university || 'N/A'}
Major: ${profile.education?.map(e => e.major).join(', ') || profile.major || 'N/A'}
Skills: ${profile.skills?.join(', ') || 'N/A'}
Work: ${profile.work_experiences?.map(w => `${w.title} at ${w.company}`).join('; ') || 'N/A'}
  `.trim();

  const prompt = `You are updating a student's learned preferences based on a new job application.

STUDENT PROFILE (already stored — do NOT repeat):
${profileFactsSummary}

APPLICATION CONTEXT:
- Company: ${company}
- Job Title: ${job_title}

ANSWERS FROM THIS APPLICATION:
${fillSummary}

CURRENT LEARNED PREFERENCES:
${profile.learned_preferences || 'None yet'}

TASK:
Update learned preferences with any NEW insights from this application that are NOT already in the profile. Organize into these markdown sections:

## Motivation & "Why" Answers
## Narrative & Selling Points
## Writing Style
## Situational Answers
## Other Insights

RULES:
- NEVER store factual profile data (name, email, GPA, university, skills, work history titles, demographics, visa)
- Only store subjective preferences, writing patterns, and reusable answer templates
- Each bullet must be concrete and actionable for a future AI
- Omit empty sections
- If no new insights, return existing preferences unchanged
- Merge, don't duplicate — update existing bullets if refined
- No preamble, no closing remarks`;

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    model: "gpt_5_mini"
  });

  // Save updated preferences
  await base44.asServiceRole.entities.StudentProfile.update(profile.id, {
    learned_preferences: result
  });

  return Response.json({ success: true, learned_preferences: result });
});