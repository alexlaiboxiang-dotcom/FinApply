import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { company_id, contact_name, contact_email, contact_title, company_name, company_description, custom_template, email_client } = await req.json();

  // Get student profile
  const profiles = await base44.asServiceRole.entities.StudentProfile.filter({ created_by: user.email });
  const profile = profiles?.[0];
  if (!profile) return Response.json({ error: 'Please complete your student profile first.' }, { status: 400 });

  const studentName = `${profile.first_name} ${profile.last_name}`;
  const university = profile.education?.[0]?.university || profile.university || 'N/A';
  const major = profile.education?.[0]?.major || profile.major || 'N/A';
  const gradYear = profile.education?.[0]?.graduation_year || profile.graduation_year || 'N/A';

  const workSummary = profile.work_experiences?.length
    ? profile.work_experiences.slice(0, 2).map(w => `${w.title} at ${w.company}`).join('; ')
    : (profile.work_experience || 'N/A');

  const leadershipSummary = profile.leadership?.length
    ? profile.leadership.slice(0, 2).map(l => `${l.role} at ${l.organization}`).join('; ')
    : 'N/A';

  const templateInstructions = custom_template
    ? `\n\nIMPORTANT: The student provided a custom template/example they want you to follow closely in tone and structure:\n---\n${custom_template}\n---\nAdapt this template to be specific to the company and contact, but keep the same style and approach.`
    : '';

  const prompt = `You are an expert at writing cold outreach emails for finance internships. Write a personalized, professional, and concise cold email from a student to a key decision maker at a boutique finance firm.

STUDENT INFO:
- Name: ${studentName}
- University: ${university}
- Major: ${major}
- Graduation Year: ${gradYear}
- Key Experience: ${workSummary}
- Leadership: ${leadershipSummary}
- Skills: ${profile.skills?.join(', ') || 'N/A'}
- Division Interests: ${profile.division_interests?.join(', ') || 'N/A'}

RECIPIENT INFO:
- Name: ${contact_name}
- Title: ${contact_title || 'N/A'}
- Company: ${company_name}
- Company Description: ${company_description || 'N/A'}
${templateInstructions}

RULES:
- Keep it under 150 words
- Be genuine and specific — reference the company/person where possible
- Express interest in an internship opportunity (possibly unpaid)
- Highlight 1-2 relevant qualifications briefly
- End with a clear, polite call to action
- Professional but warm tone — not generic or robotic
- Do NOT use placeholders like [X] or [Y] — write the final email ready to send

Return a JSON object with "subject" and "body" fields. The body should be plain text (no HTML).`;

  const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        subject: { type: "string" },
        body: { type: "string" }
      }
    },
    model: "gpt_5_mini"
  });

  const subject = result.subject || `Internship Inquiry — ${studentName}`;
  const body = result.body || '';

  // Determine which email client to use
  const client = email_client || 'gmail';
  let draftId = null;
  let draftCreated = false;
  let draftClient = null;

  if (client === 'outlook') {
    // Try Outlook via Microsoft Graph API
    try {
      const { accessToken } = await base44.asServiceRole.connectors.getConnection('outlook');

      const draftRes = await fetch('https://graph.microsoft.com/v1.0/me/messages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          subject,
          body: { contentType: 'Text', content: body },
          toRecipients: [{ emailAddress: { address: contact_email } }],
          isDraft: true
        })
      });

      if (draftRes.ok) {
        const draftData = await draftRes.json();
        draftId = draftData.id;
        draftCreated = true;
        draftClient = 'outlook';
      } else {
        console.error('Outlook draft failed:', await draftRes.text());
      }
    } catch (e) {
      console.error('Outlook draft creation failed:', e.message);
    }
  } else {
    // Try Gmail
    try {
      const { accessToken } = await base44.asServiceRole.connectors.getConnection('gmail');

      const rawMessage = [
        `To: ${contact_email}`,
        `Subject: ${subject}`,
        `Content-Type: text/plain; charset=UTF-8`,
        '',
        body
      ].join('\r\n');

      const encodedMessage = btoa(unescape(encodeURIComponent(rawMessage)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const draftRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: { raw: encodedMessage }
        })
      });

      if (draftRes.ok) {
        const draftData = await draftRes.json();
        draftId = draftData.id;
        draftCreated = true;
        draftClient = 'gmail';
      }
    } catch (e) {
      console.error('Gmail draft creation failed:', e.message);
    }
  }

  // Save outreach record
  const outreach = await base44.entities.BoutiqueOutreach.create({
    company_id: company_id || '',
    company_name: company_name || 'Unknown',
    contact_name,
    contact_email,
    status: 'drafted',
    email_subject: subject,
    email_body: body,
    draft_id: draftId || '',
  });

  return Response.json({
    success: true,
    subject,
    body,
    draft_id: draftId,
    outreach_id: outreach.id,
    draft_created: draftCreated,
    draft_client: draftClient,
  });
});