import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Fetch profile and applications
  const profiles = await base44.asServiceRole.entities.StudentProfile.filter({ created_by: user.email });
  const profile = profiles?.[0];
  if (!profile) {
    return Response.json({ error: 'No profile found' }, { status: 400 });
  }

  const applications = await base44.asServiceRole.entities.Application.filter({ created_by: user.email });

  // Collect all form data from applications
  const appSummaries = applications
    .filter(a => a.generated_form_data)
    .map(a => {
      let parsed;
      try { parsed = JSON.parse(a.generated_form_data); } catch { return null; }
      return {
        company: a.company,
        job_title: a.job_title,
        division: a.division,
        status: a.status,
        form_data: parsed
      };
    })
    .filter(Boolean);

  if (appSummaries.length === 0) {
    return Response.json({ error: 'No application form data found to learn from. Apply to more jobs first.' }, { status: 400 });
  }

  // Build profile summary so LLM knows what's already stored
  const profileFactsSummary = `
Name: ${profile.first_name} ${profile.last_name}
Email: ${profile.email}
Phone: ${profile.phone || 'N/A'}
University: ${profile.education?.map(e => e.university).join(', ') || profile.university || 'N/A'}
Major: ${profile.education?.map(e => e.major).join(', ') || profile.major || 'N/A'}
GPA: ${profile.education?.map(e => e.gpa).join(', ') || profile.gpa || 'N/A'}
Graduation: ${profile.education?.map(e => `${e.graduation_month || ''} ${e.graduation_year || ''}`).join(', ') || profile.graduation_year || 'N/A'}
Skills: ${profile.skills?.join(', ') || 'N/A'}
Division Interests: ${profile.division_interests?.join(', ') || 'N/A'}
Target Positions: ${profile.target_position_types?.join(', ') || 'N/A'}
Work Experiences: ${profile.work_experiences?.map(w => `${w.title} at ${w.company}`).join('; ') || 'N/A'}
Leadership: ${profile.leadership?.map(l => `${l.role} at ${l.organization}`).join('; ') || 'N/A'}
Visa: ${profile.regional_visa_info?.map(v => `${v.region}: ${v.visa_status}`).join('; ') || profile.visa_status || 'N/A'}
Gender: ${profile.gender || 'N/A'}, Race: ${profile.race_ethnicity || 'N/A'}, Disability: ${profile.disability || 'N/A'}
  `.trim();

  // Ask LLM to extract patterns and preferences
  const prompt = `You are analyzing a student's past job applications to extract ONLY insights that go beyond what is already stored in their profile.

STUDENT PROFILE (already stored — do NOT repeat any of this):
${profileFactsSummary}

PAST APPLICATIONS (${appSummaries.length} total):
${JSON.stringify(appSummaries, null, 2)}

CURRENT LEARNED PREFERENCES (if any):
${profile.learned_preferences || 'None yet'}

TASK:
Extract insights from application answers that are NOT already captured in the profile fields above. Organize into these sections using markdown:

## Motivation & "Why" Answers
- Reusable answers to "Why this industry?", "Why finance?", "Why this role?" etc.

## Narrative & Selling Points
- Key stories, achievements, or talking points the student highlights repeatedly

## Writing Style
- Tone, length preferences, and phrasing patterns for open-ended answers

## Situational Answers
- How they answer company-specific or behavioral questions (e.g. teamwork, challenges)

## Other Insights
- Anything else useful that is NOT a factual profile field

RULES:
- NEVER include factual data already in the profile (name, email, GPA, university, skills, work history titles, demographics, visa status, etc.)
- Only capture subjective preferences, writing patterns, and reusable answer templates
- Each bullet should be a concrete, actionable insight a future AI can directly use
- Omit any section that has no insights — don't include empty sections
- Keep it concise — no preamble, no closing remarks
- Merge with existing preferences: keep what's relevant, update what's changed, add new insights`;

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    model: "claude_sonnet_4_6"
  });

  // Save to profile
  await base44.asServiceRole.entities.StudentProfile.update(profile.id, {
    learned_preferences: result
  });

  return Response.json({ learned_preferences: result, applications_analyzed: appSummaries.length });
});