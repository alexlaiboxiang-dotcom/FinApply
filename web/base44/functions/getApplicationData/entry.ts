import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const body = await req.json();
  const { job_url, job_title, company, form_fields, api_key } = body;

  let userEmail;

  // Support both session auth and API key auth
  if (api_key) {
    const users = await base44.asServiceRole.entities.User.filter({ extension_api_key: api_key });
    if (!users || users.length === 0) {
      return Response.json({ error: 'Invalid API key' }, { status: 401 });
    }
    userEmail = users[0].email;
  } else {
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    userEmail = user.email;
  }

  // Parallelize: fetch profile and check existing application at the same time
  const [profiles, existingApps] = await Promise.all([
    base44.asServiceRole.entities.StudentProfile.filter({ created_by: userEmail }),
    base44.asServiceRole.entities.Application.filter({
      user_email: userEmail,
      company: company || 'Unknown',
      job_title: job_title || 'Unknown',
    }),
  ]);

  const profile = profiles?.[0];

  if (!profile) {
    return Response.json({ error: 'No student profile found. Please complete your profile first.' }, { status: 400 });
  }

  if (!form_fields || form_fields.length === 0) {
    return Response.json({ error: 'form_fields array is required' }, { status: 400 });
  }

  // Build education summary
  const educationSummary = profile.education?.length
    ? profile.education.map(e => `${e.university || 'N/A'} — ${e.major || 'N/A'}, Grad: ${e.graduation_month ? e.graduation_month + ' ' : ''}${e.graduation_year || 'N/A'}, GPA: ${e.gpa || 'N/A'}${e.gpa_scale ? '/' + e.gpa_scale : ''}`).join('\n')
    : `${profile.university || 'N/A'} — ${profile.major || 'N/A'}, Grad: ${profile.graduation_year || 'N/A'}, GPA: ${profile.gpa || 'N/A'}`;

  // Build work experience summary
  const workExpSummary = profile.work_experiences?.length
    ? profile.work_experiences.map(w => `${w.title || 'N/A'} at ${w.company || 'N/A'} (${w.start_date || '?'} — ${w.end_date || 'Present'}): ${w.description || ''}`).join('\n')
    : (profile.work_experience || 'N/A');

  // Build leadership summary
  const leadershipSummary = profile.leadership?.length
    ? profile.leadership.map(l => `${l.role || 'N/A'} at ${l.organization || 'N/A'} (${l.start_date || '?'} — ${l.end_date || 'Present'}): ${l.description || ''}`).join('\n')
    : 'N/A';

  // Build diversity summary
  const diversitySummary = [
    profile.gender ? `Gender: ${profile.gender}` : null,
    profile.transgender ? `Transgender: ${profile.transgender}` : null,
    profile.sexual_orientation ? `Sexual Orientation: ${profile.sexual_orientation}` : null,
    profile.pronouns ? `Pronouns: ${profile.pronouns}` : null,
    profile.disability ? `Disability: ${profile.disability}` : null,
    profile.hispanic_latino ? `Hispanic or Latino: ${profile.hispanic_latino}` : null,
    profile.race_ethnicity ? `Race/Ethnicity: ${profile.race_ethnicity}` : null,
    profile.military_experience ? `Military Experience: ${profile.military_experience}` : null,
  ].filter(Boolean).join('\n') || 'N/A';

  // Build compliance summary
  const complianceSummary = [
    `Family Executive Relationship: ${profile.family_executive_relationship || 'No'}`,
    `Family Employee Relationship: ${profile.family_employee_relationship || 'No'}`,
    `Client Relationship: ${profile.client_relationship || 'No'}`,
    `Conflict of Interest: ${profile.conflict_of_interest || 'No'}`,
    `Government Position: ${profile.government_position || 'No'}`,
    `Family Government Position: ${profile.family_government_position || 'No'}`,
  ].join('\n');

  // Build profile summary
  const preferredFirst = profile.preferred_first_name || profile.first_name;
  const preferredLast = profile.preferred_last_name || profile.last_name;

  const profileSummary = `
Name Prefix / Title: ${profile.name_prefix || 'N/A'}
Legal Name: ${profile.first_name} ${profile.last_name}
Preferred Name: ${preferredFirst} ${preferredLast}
Other Names: ${profile.other_names || 'N/A'}
Name in Native Alphabet: ${profile.native_alphabet_name || 'N/A'}
Email: ${profile.email}
Secondary Email: ${profile.secondary_email || 'N/A'}
Phone: ${profile.phone ? `${profile.phone_country_code || '+1'} ${profile.phone}` : 'N/A'}
Phone Country Code: ${profile.phone_country_code || '+1'}
Phone Number (without code): ${profile.phone || 'N/A'}
LinkedIn: ${profile.linkedin_url || 'N/A'}

ADDRESS:
Address Line 1: ${profile.address_line1 || 'N/A'}
Address Line 2: ${profile.address_line2 || 'N/A'}
City: ${profile.city || 'N/A'}
State/Province: ${profile.state || 'N/A'}
ZIP/Postal Code: ${profile.zip_code || 'N/A'}
Country: ${profile.country || 'N/A'}

EDUCATION:
${educationSummary}

WORK EXPERIENCE:
${workExpSummary}

LEADERSHIP & EXTRACURRICULARS:
${leadershipSummary}

Skills: ${profile.skills?.join(', ') || 'N/A'}
Division Interests: ${profile.division_interests?.join(', ') || 'N/A'}
Target Position Types: ${profile.target_position_types?.join(', ') || 'N/A'}
Target Regions: ${profile.target_regions?.join(', ') || 'N/A'}

VISA & WORK AUTHORIZATION BY REGION:
${profile.regional_visa_info?.length
    ? profile.regional_visa_info.map(v => `- ${v.region}: ${v.visa_status || 'N/A'}, Requires Sponsorship: ${v.requires_sponsorship ? 'Yes' : 'No'}`).join('\n')
    : (profile.visa_status ? `- ${profile.visa_status}, Requires Sponsorship: ${profile.requires_sponsorship ? 'Yes' : 'No'}` : '- NOT PROVIDED (student has not filled in visa/work authorization info)')}
Dual/Multiple Citizenship: ${profile.dual_citizenship || 'N/A'}
Countries of Citizenship: ${profile.citizenships || 'N/A'}
Visa Notes: ${profile.visa_notes || 'N/A'}

DIVERSITY & DEMOGRAPHICS:
${diversitySummary}

COMPLIANCE & RELATIONSHIPS (default to No if not specified):
${complianceSummary}

LEARNED PREFERENCES & PAST APPLICATION PATTERNS:
${profile.learned_preferences || 'None yet'}
  `.trim();

  // Build form fields description for the LLM
  const fieldsDescription = form_fields.map((f, i) => {
    let desc = `Field ${i}: id="${f.id}", type="${f.type}", label="${f.label}"`;
    if (f.options && f.options.length > 0) {
      desc += `\n  Options: ${f.options.map(o => `"${o.value}" (${o.text})`).join(', ')}`;
    }
    return desc;
  }).join('\n');

  const prompt = `You are an expert job application assistant. A student is applying to a job and you must fill form fields STRICTLY using data from their profile and learned preferences. NEVER invent, fabricate, or generate answers that are not directly supported by the data below.

JOB:
- Company: ${company || 'Unknown'}
- Title: ${job_title || 'Unknown'}
- URL: ${job_url || 'N/A'}

STUDENT PROFILE:
${profileSummary}

FORM FIELDS TO FILL:
${fieldsDescription}

INSTRUCTIONS:
- For each field, return a fill instruction.
- For "text" and "textarea" fields: return {"id": "<field_id>", "type": "<type>", "value": "<your answer>"}
- For "select" and "radio" fields: return {"id": "<field_id>", "type": "<type>", "value": "<one of the option values>"} — you MUST pick from the available options
- For "checkbox" fields: return {"id": "<field_id>", "type": "checkbox", "values": ["<value1>", "<value2>"]} — pick all that apply from the available options
- For "date" fields: return {"id": "<field_id>", "type": "date", "value": "YYYY-MM-DD"}
- For file upload fields or fields you cannot answer: return {"id": "<field_id>", "type": "skip", "reason": "<brief reason>"}

CRITICAL RULES:
- READ EACH FIELD'S LABEL CAREFULLY. The answer MUST directly correspond to what the field label is asking. Do NOT put irrelevant content into a field.
  Examples:
  - "Name in native alphabet" → put the student's name, NOT a work experience paragraph.
  - "Secondary email" → put an email address or skip. NOT a work experience paragraph.
  - "Why this company?" → only answer if Learned Preferences contain a relevant answer to reuse. Otherwise SKIP.
- ONLY answer a field if the answer is explicitly recorded in the student's profile data above.
- If a field asks for information that is NOT present in the profile, you MUST SKIP it with type "skip" and reason "Not in profile".
- NEVER fabricate, guess, or generate creative answers for open-ended questions (e.g. "Why this company?", "Tell us about yourself", cover letters) unless the student's Learned Preferences contain a relevant response to reuse/adapt.
- For factual fields (name, email, phone, university, GPA, graduation year, skills, work experience, leadership, visa status, diversity info, etc.), use the exact data from the profile. Match the field label to the correct profile field.
- For select/radio/checkbox fields about demographics, visa, sponsorship, etc., answer based on the student's actual profile data. If the profile field is empty or N/A for diversity/demographics questions (gender, race, disability, sexual orientation, transgender, military, pronouns), default to "Prefer not to say" / "Prefer not to disclose" / "Decline to self-identify" or the closest available option. For other fields that are empty, SKIP.
- For graduation date fields, use May of the student's graduation year if available.
- Pick the BEST matching option for dropdowns/radios — do not invent option values.
- You MUST return exactly one entry per form field, in the same order.
- DOUBLE CHECK: Before returning, verify each answer actually matches what the field label is asking for. A name field should have a name. An email field should have an email. A work experience field should have work experience. If mismatched, fix it or skip.
- For "Did you previously work at [Company]?" or "Have you worked at [Company]?" questions: Check the student's work experience list. If the company appears in their work history, answer "Yes". If NOT in their work experience, answer "No".
- For family/social relationship questions (executive, employee, client, conflict of interest, government): Use the COMPLIANCE & RELATIONSHIPS data above. If the profile value is empty or not set, default to "No".
- For CONSENT / AGREEMENT / TERMS questions (e.g. "I consent to...", "I agree to...", "Do you consent to..."), ALWAYS select the affirmative option ("I consent", "I agree", "Yes", etc.). Never decline consent on behalf of the applicant.`;

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        fills: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              type: { type: "string" },
              value: { type: "string" },
              values: { type: "array", items: { type: "string" } },
              reason: { type: "string" }
            }
          }
        }
      }
    },
    model: "gpt_5_mini"
  });

  // The LLM may wrap the result in a "response" key — normalize
  const rawFills = result?.fills || result?.response?.fills || [];

  // Attach the original field label to each fill so the UI can show readable questions
  const fills = rawFills.map((fill, idx) => {
    const originalField = form_fields[idx];
    return { ...fill, label: originalField?.label || fill.id || '' };
  });

  // Return response immediately — track application asynchronously in background
  const response = Response.json({ fills, resume_url: profile.resume_url || null, cover_letter_url: profile.cover_letter_url || null });

  // Fire-and-forget: auto-track application + learn from this application
  const trackPromise = (async () => {
    try {
      if (!existingApps || existingApps.length === 0) {
        let jobId = '';
        if (company) {
          const matchingJobs = await base44.asServiceRole.entities.Job.filter({ company });
          if (matchingJobs && matchingJobs.length > 0) {
            const exactMatch = job_title
              ? matchingJobs.find(j => j.title?.toLowerCase() === job_title.toLowerCase())
              : null;
            jobId = exactMatch ? exactMatch.id : '';
          }
        }

        const today = new Date().toISOString().split('T')[0];
        await base44.asServiceRole.entities.Application.create({
          job_id: jobId,
          job_title: job_title || 'Unknown Position',
          company: company || 'Unknown Company',
          division: '',
          status: 'submitted',
          applied_date: today,
          notes: `Auto-tracked via Chrome Extension from: ${job_url || 'N/A'}`,
          generated_form_data: JSON.stringify(fills),
          user_email: userEmail,
          source_url: job_url || '',
        });
      } else {
        await base44.asServiceRole.entities.Application.update(existingApps[0].id, {
          generated_form_data: JSON.stringify(fills),
        });
      }
    } catch (appErr) {
      console.error('Failed to auto-track application:', appErr.message);
    }

    // Incrementally learn from this application's fills
    try {
      await base44.asServiceRole.functions.invoke('learnFromSingleApplication', {
        userEmail,
        company: company || 'Unknown',
        job_title: job_title || 'Unknown',
        fills,
      });
    } catch (learnErr) {
      console.error('Failed to learn from application:', learnErr.message);
    }
  })();

  // Wait for background tasks with a timeout so the runtime doesn't kill them
  // Use waitUntil-like pattern: we already sent the response, but Deno.serve
  // keeps the handler alive until the returned promise settles.
  // We need to await here so Deno doesn't terminate the isolate early.
  await Promise.race([
    trackPromise,
    new Promise(resolve => setTimeout(resolve, 15000)), // 15s safety timeout
  ]);

  return response;
});