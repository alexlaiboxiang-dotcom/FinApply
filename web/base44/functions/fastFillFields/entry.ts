import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

// Direct profile field matchers — no LLM needed for these
const DIRECT_MATCHERS = [
  // Name fields
  { patterns: [/first.?name/i, /given.?name/i, /fname/i, /forename/i], field: 'first_name', alt: 'preferred_first_name' },
  { patterns: [/last.?name/i, /sur.?name/i, /family.?name/i, /lname/i], field: 'last_name', alt: 'preferred_last_name' },
  { patterns: [/full.?name/i, /your.?name/i, /^name$/i, /legal.?name/i, /candidate.?name/i, /applicant.?name/i], compose: p => `${p.preferred_first_name || p.first_name || ''} ${p.preferred_last_name || p.last_name || ''}`.trim() },
  { patterns: [/preferred.?first/i, /preferred.?name/i, /nick.?name/i, /goes.?by/i], field: 'preferred_first_name', fallback: 'first_name' },
  { patterns: [/preferred.?last/i], field: 'preferred_last_name', fallback: 'last_name' },
  { patterns: [/other.?name/i, /maiden/i, /former.?name/i, /alias/i, /previous.?name/i], field: 'other_names' },
  { patterns: [/native.?alphabet/i, /non.?english/i, /local.?name/i, /chinese.?name/i, /japanese.?name/i, /korean.?name/i, /arabic.?name/i], field: 'native_alphabet_name' },
  { patterns: [/^prefix/i, /^title$/i, /^salutation/i, /name.?prefix/i, /honorific/i], field: 'name_prefix' },
  { patterns: [/pronouns?/i], field: 'pronouns' },

  // Contact fields
  { patterns: [/secondary.?email/i, /alternate.?email/i, /additional.?email/i, /other.?email/i, /personal.?email/i, /backup.?email/i], field: 'secondary_email' },
  { patterns: [/e.?mail/i, /email.?address/i], field: 'email' },
  { patterns: [/phone.?country/i, /country.?code/i, /dial/i, /calling.?code/i], field: 'phone_country_code' },
  { patterns: [/phone/i, /mobile/i, /cell/i, /telephone/i, /contact.?number/i, /tel/i], field: 'phone', compose: p => {
    const code = (p.phone_country_code || '').replace(/^\+/, '');
    const num = (p.phone || '').replace(/^\+/, '');
    if (code && num) return `+${code}${num.startsWith(code) ? num.slice(code.length) : num}`;
    return num || '';
  }},

  // Address fields
  { patterns: [/address.?line.?2/i, /apt/i, /suite/i, /unit/i, /apartment/i, /floor/i, /building/i], field: 'address_line2' },
  { patterns: [/address/i, /street/i, /address.?line.?1/i, /mailing.?address/i, /home.?address/i, /residential/i], field: 'address_line1' },
  { patterns: [/^city/i, /town/i, /municipality/i], field: 'city' },
  { patterns: [/^state/i, /province/i, /region/i, /county/i], field: 'state' },
  { patterns: [/zip/i, /postal/i, /post.?code/i, /postcode/i], field: 'zip_code' },
  { patterns: [/^country$/i, /country.?of.?residence/i, /home.?country/i, /residing.?country/i], field: 'country' },
  { patterns: [/county/i, /district/i, /sub.?region/i, /borough/i, /parish/i], field: 'county' },

  // Online profiles
  { patterns: [/linkedin/i], field: 'linkedin_url' },
  { patterns: [/website/i, /portfolio/i, /personal.?site/i, /homepage/i], field: 'linkedin_url' },

  // Education fields
  { patterns: [/universit/i, /school/i, /college/i, /institution/i, /alma.?mater/i, /where.?did.?you.?study/i, /attended/i], compose: p => (p.education?.[0]?.university || p.university || '') },
  { patterns: [/major/i, /field.?of.?study/i, /degree.?name/i, /concentration/i, /course/i, /program.?of.?study/i, /subject/i, /discipline/i, /specializ/i], compose: p => (p.education?.[0]?.major || p.major || '') },
  { patterns: [/gpa/i, /grade.?point/i, /cumulative/i, /academic.?average/i, /cgpa/i], compose: p => (p.education?.[0]?.gpa || p.gpa || '') },
  { patterns: [/gpa.?scale/i, /grading.?scale/i, /out.?of/i, /maximum.?gpa/i], compose: p => (p.education?.[0]?.gpa_scale || '4.0') },
  { patterns: [/graduat/i, /completion.?year/i, /expected.?year/i, /class.?of/i, /year.?of.?completion/i, /when.?will.?you.?graduate/i, /anticipated.?graduat/i], compose: p => (p.education?.[0]?.graduation_year || p.graduation_year || '') },
  { patterns: [/graduation.?month/i, /month.?of.?graduat/i, /expected.?month/i], compose: p => (p.education?.[0]?.graduation_month || '') },
  { patterns: [/degree.?type/i, /degree.?level/i, /level.?of.?education/i, /highest.?degree/i, /education.?level/i], compose: p => {
    const major = (p.education?.[0]?.major || p.major || '').toLowerCase();
    if (/mba|master|msc|ms |ma /i.test(major)) return "Master's Degree";
    if (/phd|doctor/i.test(major)) return 'Doctorate';
    return "Bachelor's Degree";
  }},

  // Work experience summary
  { patterns: [/current.?employer/i, /current.?company/i, /most.?recent.?employer/i, /present.?employer/i], compose: p => (p.work_experiences?.[0]?.company || '') },
  { patterns: [/current.?title/i, /current.?position/i, /current.?role/i, /job.?title/i, /most.?recent.?title/i], compose: p => (p.work_experiences?.[0]?.title || '') },
  { patterns: [/years?.?of.?experience/i, /total.?experience/i, /how.?many.?years/i], compose: p => {
    if (!p.work_experiences?.length) return '0';
    let total = 0;
    for (const w of p.work_experiences) {
      if (!w.start_date) continue;
      const start = new Date(w.start_date);
      const end = w.end_date ? new Date(w.end_date) : new Date();
      total += (end - start) / (365.25 * 24 * 60 * 60 * 1000);
    }
    return String(Math.round(total));
  }},

  // Skills
  { patterns: [/skills?/i, /competenc/i, /proficienc/i, /technical.?skills/i], compose: p => (p.skills || []).join(', ') },

  // Interests / targets
  { patterns: [/area.?of.?interest/i, /division.?interest/i, /department.?preference/i, /preferred.?team/i, /business.?area/i, /which.?division/i, /which.?department/i, /group.?preference/i], compose: p => (p.division_interests || []).join(', ') },
  { patterns: [/position.?type/i, /job.?type/i, /employment.?type/i, /what.?type.?of.?position/i, /opportunity.?type/i], compose: p => (p.target_position_types || [])[0] || '' },
  { patterns: [/preferred.?location/i, /preferred.?region/i, /target.?location/i, /where.?would.?you.?like.?to.?work/i, /work.?location.?prefer/i], compose: p => (p.target_regions || []).join(', ') },
  { patterns: [/start.?date/i, /earliest.?start/i, /available.?from/i, /when.?can.?you.?start/i, /availability/i, /available.?to.?start/i, /date.?available/i], compose: p => {
    if (p.availability_to_start) return p.availability_to_start;
    const gradYear = p.education?.[0]?.graduation_year || p.graduation_year;
    const gradMonth = p.education?.[0]?.graduation_month;
    if (gradYear && gradMonth) return `${gradMonth} ${gradYear}`;
    if (gradYear) return `June ${gradYear}`;
    return '';
  }},
  { patterns: [/how.?did.?you.?hear/i, /where.?did.?you.?hear/i, /how.?did.?you.?learn/i, /how.?did.?you.?find/i, /referral.?source/i, /source.?of.?application/i, /where.?did.?you.?find/i, /hear.?about.?us/i, /learn.?about.?this/i, /discover.?this/i], field: 'how_did_you_hear' },
  { patterns: [/recruiting.?season/i, /target.?season/i, /application.?cycle/i], field: 'target_recruiting_season' },

  // Diversity & demographics
  { patterns: [/gender/i, /sex/i], field: 'gender' },
  { patterns: [/transgender/i], field: 'transgender' },
  { patterns: [/sexual.?orientation/i], field: 'sexual_orientation' },
  { patterns: [/race/i, /ethnicit/i], field: 'race_ethnicity' },
  { patterns: [/hispanic/i, /latin/i], field: 'hispanic_latino' },
  { patterns: [/disabilit/i, /handicap/i, /impairment/i, /special.?needs/i], field: 'disability' },
  { patterns: [/military/i, /veteran/i, /armed.?force/i, /service.?member/i, /national.?guard/i], field: 'military_experience' },

  // Visa & work authorization
  { patterns: [/legally.?auth/i, /authorized.?to.?work/i, /right.?to.?work/i, /work.?auth/i, /eligible.?to.?work/i, /permitted.?to.?work/i, /lawfully/i], compose: p => {
    const noSponsor = ['US Citizen / Permanent Resident', 'Canadian Citizen / PR', 'UK / EU Citizen', 'OPT / STEM OPT'];
    if (p.visa_status && noSponsor.some(s => p.visa_status.includes(s))) return 'Yes';
    if (p.requires_sponsorship === false) return 'Yes';
    if (p.requires_sponsorship === true) return 'No';
    return p.visa_status || null;
  }},
  { patterns: [/visa/i, /immigration/i, /visa.?status/i, /visa.?type/i, /immigration.?status/i, /current.?visa/i], field: 'visa_status' },
  { patterns: [/require.?sponsor/i, /need.?sponsor/i, /visa.?sponsor/i, /sponsorship/i, /immigration.?sponsor/i], compose: p => p.requires_sponsorship ? 'Yes' : 'No' },
  { patterns: [/future.?sponsor/i, /future.?require.?sponsor/i, /will.?you.?in.?the.?future/i, /future.?need.?sponsor/i], field: 'future_sponsorship' },
  { patterns: [/do.?you.?have.?a.?visa/i, /hold.?a.?visa/i, /current.?visa/i, /possess.?a.?visa/i], field: 'has_visa' },
  { patterns: [/citizen/i, /dual.?citizen/i, /nationality/i, /nationalities/i, /passport/i, /country.?of.?citizenship/i], field: 'citizenships', fallback: 'country' },
  { patterns: [/dual.?citizen/i], field: 'dual_citizenship' },

  // Compliance & relationships
  { patterns: [/family.?executive/i, /relative.?executive/i, /family.?member.?board/i, /relative.?board/i, /family.?officer/i], field: 'family_executive_relationship' },
  { patterns: [/family.?employee/i, /relative.?employee/i, /family.?member.?work/i, /romantic.?partner.?work/i, /spouse.?work/i, /related.?to.?employee/i], field: 'family_employee_relationship' },
  { patterns: [/client.?relationship/i, /family.?client/i, /account.?holder/i, /brokerage.?account/i], field: 'client_relationship' },
  { patterns: [/conflict.?of.?interest/i, /other.?relationship/i, /material.?relationship/i], field: 'conflict_of_interest' },
  { patterns: [/government.?position/i, /regulatory.?entity/i, /public.?official/i, /political.?position/i, /government.?role/i], field: 'government_position' },
  { patterns: [/family.?government/i, /relative.?government/i, /family.?member.?government/i, /family.?public.?official/i], field: 'family_government_position' },

  // Common yes/no questions about the applicant
  { patterns: [/18.?years/i, /legal.?age/i, /at.?least.?18/i, /over.?18/i, /age.?requirement/i, /minimum.?age/i], compose: () => 'Yes' },
  { patterns: [/background.?check/i, /willing.?to.?undergo/i, /consent.?to.?background/i, /agree.?to.?background/i, /screening/i], compose: () => 'Yes' },
  { patterns: [/drug.?test/i, /drug.?screen/i, /substance.?test/i], compose: () => 'Yes' },
  { patterns: [/non.?compete/i, /non.?disclosure/i, /restrictive.?covenant/i, /bound.?by.?agreement/i], compose: () => 'No' },
  { patterns: [/convicted/i, /felony/i, /criminal/i, /misdemeanor/i, /arrested/i, /pending.?charges/i], compose: () => 'No' },
  { patterns: [/previously.?applied/i, /applied.?before/i, /former.?employee/i, /previously.?employed/i, /worked.?here.?before/i], compose: () => 'No' },
  { patterns: [/relocat/i, /willing.?to.?relocat/i, /open.?to.?relocat/i, /open.?to.?travel/i, /willing.?to.?travel/i], compose: () => 'Yes' },
  { patterns: [/agree.?to.?terms/i, /terms.?and.?conditions/i, /accept.?terms/i, /privacy.?policy/i, /data.?processing/i, /consent/i], compose: () => 'Yes' },
  { patterns: [/night.?shift/i, /weekend/i, /flexible.?hours/i, /overtime/i, /shift.?work/i], compose: () => 'Yes' },
  { patterns: [/salary.?expect/i, /desired.?salary/i, /expected.?compensation/i, /pay.?expect/i, /compensation.?expect/i], compose: () => 'Competitive / Market Rate' },
  { patterns: [/notice.?period/i, /how.?soon.?can.?you/i, /earliest.?join/i, /when.?can.?you.?join/i], compose: p => p.availability_to_start || 'Immediately' },
  { patterns: [/cover.?letter/i, /motivation.?letter/i, /statement.?of.?interest/i], compose: () => '' },
  { patterns: [/additional.?info/i, /anything.?else/i, /supplemental/i, /further.?info/i, /other.?info/i], compose: () => '' },
  { patterns: [/referr?al/i, /who.?referred/i, /referred.?by/i, /employee.?referr/i], field: 'how_did_you_hear' },
  { patterns: [/preferred.?contact/i, /best.?way.?to.?reach/i, /contact.?preference/i, /method.?of.?contact/i], compose: () => 'Email' },
  { patterns: [/language/i, /languages?.?spoken/i, /fluent/i, /proficient.?in/i], compose: () => 'English' },
  { patterns: [/certif/i, /license/i, /accreditation/i, /professional.?qualif/i, /cfa/i, /series.?[0-9]/i], compose: () => '' },
  { patterns: [/portfolio/i, /github/i, /personal.?website/i, /blog/i, /website.?url/i], field: 'linkedin_url' },
];

function directMatch(fieldId, fieldLabel, fieldHint, profile, options) {
  const searchText = `${fieldId} ${fieldLabel} ${fieldHint}`.toLowerCase();

  for (const matcher of DIRECT_MATCHERS) {
    const matched = matcher.patterns.some(p => p.test(searchText));
    if (!matched) continue;

    let value;
    if (matcher.compose) {
      value = matcher.compose(profile);
    } else {
      value = profile[matcher.field];
      if (!value && matcher.fallback) value = profile[matcher.fallback];
      if (!value && matcher.alt) value = profile[matcher.alt];
    }

    if (!value || (typeof value === 'string' && !value.trim())) return null;
    value = String(value).trim();

    // If options provided, find best match
    if (options?.length > 0) {
      const exactMatch = options.find(o => String(o.value).toLowerCase() === value.toLowerCase());
      if (exactMatch) return String(exactMatch.value);

      const containsMatch = options.find(o =>
        String(o.value).toLowerCase().includes(value.toLowerCase()) ||
        value.toLowerCase().includes(String(o.value).toLowerCase()) ||
        (o.label && (String(o.label).toLowerCase().includes(value.toLowerCase()) || value.toLowerCase().includes(String(o.label).toLowerCase())))
      );
      if (containsMatch) return String(containsMatch.value);

      // For yes/no type fields
      const valLower = value.toLowerCase();
      if (['yes', 'true', '1'].includes(valLower)) {
        const yesOpt = options.find(o => /^yes/i.test(String(o.value)) || /^yes/i.test(String(o.label)));
        if (yesOpt) return String(yesOpt.value);
      }
      if (['no', 'false', '0'].includes(valLower)) {
        const noOpt = options.find(o => /^no/i.test(String(o.value)) || /^no/i.test(String(o.label)));
        if (noOpt) return String(noOpt.value);
      }

      return null; // Can't match options — defer to LLM
    }

    return value;
  }
  return undefined; // No pattern matched — defer to LLM
}

// Simple in-memory profile cache (per isolate, TTL 60s)
const _profileCache = {};
const CACHE_TTL = 60_000;

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const body = await req.json();
  const { fields, job_url, job_title, company } = body;

  if (!fields || !Array.isArray(fields)) {
    return Response.json({ error: 'fields array required' }, { status: 400 });
  }

  // Auth + Profile fetch in PARALLEL
  const apiKey = req.headers.get('x-api-key');

  // Step 1: Resolve user
  let user = null;
  if (apiKey) {
    // Fire both auth paths simultaneously — API key validation + session check
    const [keyResult, sessionUser] = await Promise.all([
      base44.asServiceRole.functions.invoke('validateApiKey', { api_key: apiKey }).catch(() => null),
      base44.auth.me().catch(() => null),
    ]);
    if (keyResult?.data?.valid && keyResult.data.user_email) {
      const users = await base44.asServiceRole.entities.User.filter({ email: keyResult.data.user_email });
      user = users?.[0];
    }
    if (!user) user = sessionUser;
  } else {
    user = await base44.auth.me().catch(() => null);
  }
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  // Step 2: Fetch profile (with cache)
  const cacheKey = user.email;
  let profile = null;
  if (_profileCache[cacheKey] && (Date.now() - _profileCache[cacheKey].ts < CACHE_TTL)) {
    profile = _profileCache[cacheKey].data;
  } else {
    const profiles = await base44.asServiceRole.entities.StudentProfile.filter({ created_by: user.email });
    profile = profiles?.[0];
    if (profile) _profileCache[cacheKey] = { data: profile, ts: Date.now() };
  }
  if (!profile) return Response.json({ error: 'No profile found' }, { status: 404 });

  const fills = [];
  const llmFields = [];

  // Pass 1: Direct mapping (instant, no LLM)
  for (const field of fields) {
    if (field.type === 'file') {
      fills.push({ id: field.id, type: 'skip', reason: 'File handled separately' });
      continue;
    }

    const result = directMatch(field.id, field.label || '', field.hint || '', profile, field.options);

    if (result === undefined) {
      // No pattern matched — needs LLM
      llmFields.push(field);
    } else if (result === null) {
      // Pattern matched but no value or can't match options — needs LLM if options exist, otherwise skip
      if (field.options?.length > 0) {
        llmFields.push(field);
      } else {
        fills.push({ id: field.id, type: 'skip', reason: 'No matching profile data' });
      }
    } else {
      fills.push({ id: field.id, type: field.type || 'text', value: result });
    }
  }

  // Pass 2: LLM for remaining ambiguous fields (single batch call)
  if (llmFields.length > 0) {
    const profileSummary = buildProfileSummary(profile);
    const fieldDescriptions = llmFields.map((f, i) => {
      let desc = `${i}: id="${f.id}" label="${f.label || ''}" type="${f.type || 'text'}"`;
      if (f.hint) desc += ` hint="${f.hint}"`;
      if (f.options?.length > 0) {
        desc += ` options=[${f.options.map(o => `"${o.value}"`).join(',')}]`;
      }
      return desc;
    }).join('\n');

    const llmResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `Fill these form fields using the user profile. Return JSON only.

RULES:
- For select/radio/checkbox: value MUST exactly match one options[] value. If no good match, use type:"skip".
- For textarea: 2-3 sentences max.
- For text: direct values, no essays.
- If no profile data matches: {"type":"skip","reason":"No matching data"}
- Copy the id exactly as given.

PROFILE:
${profileSummary}

JOB: ${job_title || 'Unknown'} at ${company || 'Unknown'}
URL: ${job_url || 'N/A'}

FIELDS:
${fieldDescriptions}

Return: {"fills":[{"id":"...","type":"text|select|radio|checkbox|textarea|skip","value":"...","reason":"...if skip"}]}`,
      response_json_schema: {
        type: 'object',
        properties: {
          fills: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                type: { type: 'string' },
                value: { type: 'string' },
                reason: { type: 'string' },
              }
            }
          }
        }
      },
      model: 'gemini_3_flash',
    });

    if (llmResult?.fills) {
      for (const fill of llmResult.fills) {
        // Validate option matching
        const originalField = llmFields.find(f => f.id === fill.id);
        if (originalField?.options?.length > 0 && fill.type !== 'skip') {
          const optMatch = originalField.options.find(o => String(o.value) === fill.value);
          if (!optMatch) {
            // Fuzzy retry
            const fuzzy = originalField.options.find(o =>
              String(o.value).toLowerCase().includes((fill.value || '').toLowerCase()) ||
              (fill.value || '').toLowerCase().includes(String(o.value).toLowerCase())
            );
            if (fuzzy) {
              fill.value = String(fuzzy.value);
            } else {
              fill.type = 'skip';
              fill.reason = 'Could not match to available options';
            }
          }
        }
        fills.push(fill);
      }
    }

    // Add skips for any LLM fields that weren't returned
    const llmFilledIds = new Set((llmResult?.fills || []).map(f => f.id));
    for (const f of llmFields) {
      if (!llmFilledIds.has(f.id)) {
        fills.push({ id: f.id, type: 'skip', reason: 'Could not determine value' });
      }
    }
  }

  return Response.json({
    fills,
    resume_url: profile.resume_url || null,
    cover_letter_url: profile.cover_letter_url || null,
    direct_filled: fills.length - llmFields.length,
    llm_filled: llmFields.length,
  });
});

function buildProfileSummary(p) {
  const lines = [];
  if (p.first_name) lines.push(`First Name: ${p.first_name}`);
  if (p.last_name) lines.push(`Last Name: ${p.last_name}`);
  if (p.preferred_first_name) lines.push(`Preferred First Name: ${p.preferred_first_name}`);
  if (p.preferred_last_name) lines.push(`Preferred Last Name: ${p.preferred_last_name}`);
  if (p.name_prefix) lines.push(`Prefix: ${p.name_prefix}`);
  if (p.pronouns) lines.push(`Pronouns: ${p.pronouns}`);
  if (p.email) lines.push(`Email: ${p.email}`);
  if (p.secondary_email) lines.push(`Secondary Email: ${p.secondary_email}`);
  if (p.phone) lines.push(`Phone: ${p.phone_country_code || ''}${p.phone}`);
  if (p.address_line1) lines.push(`Address: ${p.address_line1}${p.address_line2 ? ', ' + p.address_line2 : ''}`);
  if (p.city) lines.push(`City: ${p.city}`);
  if (p.state) lines.push(`State: ${p.state}`);
  if (p.zip_code) lines.push(`Zip: ${p.zip_code}`);
  if (p.country) lines.push(`Country: ${p.country}`);
  if (p.linkedin_url) lines.push(`LinkedIn: ${p.linkedin_url}`);

  if (p.education?.length > 0) {
    for (const e of p.education) {
      lines.push(`Education: ${e.university || ''}, ${e.major || ''}, GPA ${e.gpa || 'N/A'}, Grad ${e.graduation_month || ''} ${e.graduation_year || ''}`);
    }
  } else {
    if (p.university) lines.push(`University: ${p.university}`);
    if (p.major) lines.push(`Major: ${p.major}`);
    if (p.gpa) lines.push(`GPA: ${p.gpa}`);
    if (p.graduation_year) lines.push(`Graduation: ${p.graduation_year}`);
  }

  if (p.work_experiences?.length > 0) {
    for (const w of p.work_experiences) {
      lines.push(`Work: ${w.title || ''} at ${w.company || ''} (${w.start_date || ''}-${w.end_date || ''})`);
    }
  }
  if (p.skills?.length > 0) lines.push(`Skills: ${p.skills.join(', ')}`);
  if (p.division_interests?.length > 0) lines.push(`Division Interests: ${p.division_interests.join(', ')}`);
  if (p.target_position_types?.length > 0) lines.push(`Target Positions: ${p.target_position_types.join(', ')}`);
  if (p.target_regions?.length > 0) lines.push(`Target Regions: ${p.target_regions.join(', ')}`);

  if (p.gender) lines.push(`Gender: ${p.gender}`);
  if (p.race_ethnicity) lines.push(`Race/Ethnicity: ${p.race_ethnicity}`);
  if (p.hispanic_latino) lines.push(`Hispanic/Latino: ${p.hispanic_latino}`);
  if (p.disability) lines.push(`Disability: ${p.disability}`);
  if (p.military_experience) lines.push(`Military: ${p.military_experience}`);
  if (p.sexual_orientation) lines.push(`Sexual Orientation: ${p.sexual_orientation}`);
  if (p.transgender) lines.push(`Transgender: ${p.transgender}`);
  if (p.visa_status) lines.push(`Visa: ${p.visa_status}`);
  if (p.requires_sponsorship !== undefined) lines.push(`Requires Sponsorship: ${p.requires_sponsorship ? 'Yes' : 'No'}`);
  if (p.citizenships) lines.push(`Citizenships: ${p.citizenships}`);
  if (p.dual_citizenship) lines.push(`Dual Citizenship: ${p.dual_citizenship}`);

  if (p.family_executive_relationship) lines.push(`Family Executive: ${p.family_executive_relationship}`);
  if (p.family_employee_relationship) lines.push(`Family Employee: ${p.family_employee_relationship}`);
  if (p.client_relationship) lines.push(`Client Relationship: ${p.client_relationship}`);
  if (p.conflict_of_interest) lines.push(`Conflict of Interest: ${p.conflict_of_interest}`);
  if (p.government_position) lines.push(`Government Position: ${p.government_position}`);
  if (p.family_government_position) lines.push(`Family Government Position: ${p.family_government_position}`);

  return lines.join('\n');
}