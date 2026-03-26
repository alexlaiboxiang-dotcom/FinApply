import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Upload, X, Loader2, Save, Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import RankedDivisionPicker from './RankedDivisionPicker';
// LearnedPreferences disabled for now
import EducationSection from './EducationSection';
import WorkExperienceSection from './WorkExperienceSection';
import LeadershipSection from './LeadershipSection';
import DiversitySection from './DiversitySection';
import ComplianceSection from './ComplianceSection';
import AddressSection from './AddressSection';
import VisaSection from './VisaSection';
import SearchableSelect from '@/components/ui/SearchableSelect';
import { PHONE_COUNTRY_CODES } from '@/lib/phoneCountryCodes';

// Strip leading country code from phone number to avoid duplication
const stripCountryCode = (phone, countryCode) => {
  if (!phone) return '';
  let p = phone.trim();
  // Sort codes longest-first so +852 is checked before +8
  const codes = PHONE_COUNTRY_CODES.map(c => c.code).sort((a, b) => b.length - a.length);
  const codeToStrip = countryCode || '';
  // Try the selected country code first, then any matching code
  for (const code of [codeToStrip, ...codes]) {
    if (!code) continue;
    if (p.startsWith(code)) {
      p = p.slice(code.length).trim();
      break;
    }
    // Handle without the +
    const digits = code.replace('+', '');
    if (p.startsWith('+' + digits)) {
      p = p.slice(digits.length + 1).trim();
      break;
    }
  }
  return p;
};

// Detect country code from a full phone string and return { countryCode, localNumber }
const parsePhoneWithCountryCode = (phone) => {
  if (!phone) return { countryCode: '+1', localNumber: '' };
  const p = phone.trim();
  if (!p.startsWith('+')) return { countryCode: '+1', localNumber: p };
  // Sort codes longest-first so +852 matches before +8
  const sorted = [...PHONE_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const entry of sorted) {
    if (p.startsWith(entry.code)) {
      return { countryCode: entry.code, localNumber: p.slice(entry.code.length).trim() };
    }
  }
  return { countryCode: '+1', localNumber: p };
};


// Migrate legacy single visa entry into regional_visa_info array
const initRegionalVisaInfo = (profile) => {
  if (profile?.regional_visa_info?.length) return profile.regional_visa_info;
  if (profile?.visa_status) {
    return [{ region: 'US', visa_status: profile.visa_status, requires_sponsorship: profile.requires_sponsorship || false }];
  }
  return [{ region: '', visa_status: '', requires_sponsorship: false }];
};


export default function ProfileForm({ profile, onSave }) {
  // Migrate legacy single education entry into the array format
  const initEducation = () => {
    if (profile?.education?.length) return profile.education;
    if (profile?.university || profile?.major || profile?.graduation_year || profile?.gpa) {
      return [{ university: profile.university || '', major: profile.major || '', graduation_year: profile.graduation_year || '', gpa: profile.gpa || '' }];
    }
    return [{ university: '', major: '', graduation_year: '', gpa: '' }];
  };

  // Migrate legacy work_experience string into the array format
  const initWorkExperiences = () => {
    if (profile?.work_experiences?.length) return profile.work_experiences;
    if (profile?.work_experience) {
      return [{ company: '', title: '', start_date: '', end_date: '', description: profile.work_experience }];
    }
    return [{ company: '', title: '', start_date: '', end_date: '', description: '' }];
  };

  const NAME_PREFIXES = ['Mr.', 'Mrs.', 'Ms.', 'Miss', 'Dr.', 'Prof.', 'Mx.'];

  const [form, setForm] = useState({
    name_prefix: profile?.name_prefix || '',
    first_name: profile?.first_name || '',
    last_name: profile?.last_name || '',
    preferred_first_name: profile?.preferred_first_name || '',
    preferred_last_name: profile?.preferred_last_name || '',
    other_names: profile?.other_names || '',
    native_alphabet_name: profile?.native_alphabet_name || '',
    email: profile?.email || '',
    secondary_email: profile?.secondary_email || '',
    phone_country_code: profile?.phone_country_code || '+1',
    phone: stripCountryCode(profile?.phone || '', profile?.phone_country_code || '+1'),
    address_line1: profile?.address_line1 || '',
    address_line2: profile?.address_line2 || '',
    city: profile?.city || '',
    state: profile?.state || '',
    zip_code: profile?.zip_code || '',
    country: profile?.country || '',
    education: initEducation(),
    work_experiences: initWorkExperiences(),
    leadership: profile?.leadership?.length ? profile.leadership : [{ organization: '', role: '', start_date: '', end_date: '', description: '' }],
    linkedin_url: profile?.linkedin_url || '',
    division_interests: profile?.division_interests || [],
    skills: profile?.skills || [],
    resume_url: profile?.resume_url || '',
    cover_letter_url: profile?.cover_letter_url || '',
    regional_visa_info: initRegionalVisaInfo(profile),
    visa_notes: profile?.visa_notes || '',
    dual_citizenship: profile?.dual_citizenship || '',
    citizenships: profile?.citizenships || '',
    gender: profile?.gender || '',
    transgender: profile?.transgender || '',
    sexual_orientation: profile?.sexual_orientation || '',
    pronouns: profile?.pronouns || '',
    disability: profile?.disability || '',
    hispanic_latino: profile?.hispanic_latino || '',
    race_ethnicity: profile?.race_ethnicity || '',
    military_experience: profile?.military_experience || '',
    family_executive_relationship: profile?.family_executive_relationship || '',
    family_employee_relationship: profile?.family_employee_relationship || '',
    client_relationship: profile?.client_relationship || '',
    conflict_of_interest: profile?.conflict_of_interest || '',
    government_position: profile?.government_position || '',
    family_government_position: profile?.family_government_position || '',
    county: profile?.county || '',
    availability_to_start: profile?.availability_to_start || '',
    how_did_you_hear: profile?.how_did_you_hear || '',
    future_sponsorship: profile?.future_sponsorship || '',
    has_visa: profile?.has_visa || '',
  });
  const [skillInput, setSkillInput] = useState('');
  const [uploading, setUploading] = useState({});
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));




  const addSkill = () => {
    if (skillInput.trim() && !form.skills.includes(skillInput.trim())) {
      setForm(prev => ({ ...prev, skills: [...prev.skills, skillInput.trim()] }));
      setSkillInput('');
    }
  };

  const removeSkill = (skill) => {
    setForm(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));
  };

  const handleFileUpload = async (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(prev => ({ ...prev, [field]: true }));
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    updateField(field, file_url);
    setUploading(prev => ({ ...prev, [field]: false }));
    toast.success(`${field === 'resume_url' ? 'Resume' : 'Cover letter'} uploaded`);
  };

  const parseResume = async () => {
    if (!form.resume_url) {
      toast.error('Please upload a resume first');
      return;
    }
    setParsing(true);
    toast.info('Parsing your resume...');
    const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
      file_url: form.resume_url,
      json_schema: {
        type: "object",
        properties: {
          first_name: { type: "string" },
          last_name: { type: "string" },
          email: { type: "string" },
          phone: { type: "string", description: "Full phone number including country code, e.g. +44 7911 123456 or +1 212 555 1234" },
          education: { type: "array", items: { type: "object", properties: { university: { type: "string" }, major: { type: "string" }, graduation_year: { type: "string", description: "4-digit year" }, gpa: { type: "string" } } } },
          work_experiences: { type: "array", items: { type: "object", properties: { company: { type: "string" }, title: { type: "string" }, start_date: { type: "string", description: "YYYY-MM" }, end_date: { type: "string", description: "YYYY-MM or empty if current" }, description: { type: "string" } } } },
          leadership: { type: "array", description: "Leadership roles and extracurricular activities", items: { type: "object", properties: { organization: { type: "string" }, role: { type: "string" }, start_date: { type: "string", description: "YYYY-MM" }, end_date: { type: "string", description: "YYYY-MM or empty if current" }, description: { type: "string" } } } },
          linkedin_url: { type: "string" },
          skills: { type: "array", items: { type: "string" } },
        }
      }
    });
    if (result.status === 'success' && result.output) {
      const d = result.output;
      // Parse phone: detect country code and split
      let phoneParsed = {};
      if (d.phone) {
        const { countryCode, localNumber } = parsePhoneWithCountryCode(d.phone);
        phoneParsed = { phone_country_code: countryCode, phone: localNumber };
      }
      setForm(prev => ({
        ...prev,
        first_name: d.first_name || prev.first_name,
        last_name: d.last_name || prev.last_name,
        email: d.email || prev.email,
        ...(phoneParsed.phone !== undefined ? phoneParsed : { phone: prev.phone }),
        education: d.education?.length ? d.education : prev.education,
        work_experiences: d.work_experiences?.length ? d.work_experiences : prev.work_experiences,
        leadership: d.leadership?.length ? d.leadership : prev.leadership,
        linkedin_url: d.linkedin_url || prev.linkedin_url,
        skills: d.skills?.length ? d.skills : prev.skills,
      }));
      toast.success('Resume parsed! Review the auto-filled fields below.');
    } else {
      toast.error('Could not parse resume. Try a different file format.');
    }
    setParsing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    // Flatten primary education into legacy fields for backward compat
    const primaryEdu = form.education?.[0] || {};
    // Flatten primary visa into legacy fields for backward compat
    const primaryVisa = form.regional_visa_info?.[0] || {};
    const data = {
      ...form,
      university: primaryEdu.university || '',
      major: primaryEdu.major || '',
      graduation_year: primaryEdu.graduation_year || '',
      gpa: primaryEdu.gpa || '',
      work_experience: form.work_experiences?.map(w => `${w.title || ''} at ${w.company || ''}: ${w.description || ''}`).join('\n').trim(),
      visa_status: primaryVisa.visa_status || '',
      requires_sponsorship: primaryVisa.requires_sponsorship || false,
      target_regions: form.regional_visa_info?.map(v => v.region).filter(Boolean) || [],
      profile_complete: true,
    };
    if (profile?.id) {
      await base44.entities.StudentProfile.update(profile.id, data);
    } else {
      await base44.entities.StudentProfile.create(data);
    }
    setSaving(false);
    toast.success('Profile saved successfully');
    onSave?.();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Documents - moved to top */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-1">Documents</h3>
        <p className="text-sm text-muted-foreground mb-4">Upload your resume and we'll auto-fill your profile details</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-dashed border-border rounded-xl p-6 text-center">
            <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground mb-1">Resume</p>
            <p className="text-xs text-muted-foreground mb-3">
              {form.resume_url ? 'File uploaded ✓' : 'PDF, DOC, or DOCX'}
            </p>
            <label className="cursor-pointer">
              <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={uploading.resume_url} asChild>
                <span>
                  {uploading.resume_url ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
                  {form.resume_url ? 'Replace' : 'Upload'}
                </span>
              </Button>
              <input type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={e => handleFileUpload(e, 'resume_url')} />
            </label>
          </div>
          <div className="border border-dashed border-border rounded-xl p-6 text-center">
            <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground mb-1">Cover Letter</p>
            <p className="text-xs text-muted-foreground mb-3">
              {form.cover_letter_url ? 'File uploaded ✓' : 'PDF, DOC, or DOCX (optional)'}
            </p>
            <label className="cursor-pointer">
              <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={uploading.cover_letter_url} asChild>
                <span>
                  {uploading.cover_letter_url ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
                  {form.cover_letter_url ? 'Replace' : 'Upload'}
                </span>
              </Button>
              <input type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={e => handleFileUpload(e, 'cover_letter_url')} />
            </label>
          </div>
        </div>
        {form.resume_url && (
          <Button type="button" variant="default" className="mt-4 rounded-full" onClick={parseResume} disabled={parsing}>
            {parsing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
            {parsing ? 'Parsing Resume...' : 'Auto-Fill from Resume'}
          </Button>
        )}
      </section>

      {/* Personal Info */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-4">Personal Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 md:col-span-2">
            <Label>Name Prefix</Label>
            <Select value={form.name_prefix} onValueChange={v => updateField('name_prefix', v)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select prefix" />
              </SelectTrigger>
              <SelectContent>
                {NAME_PREFIXES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Legal First Name *</Label>
            <Input value={form.first_name} onChange={e => updateField('first_name', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Legal Last Name *</Label>
            <Input value={form.last_name} onChange={e => updateField('last_name', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Preferred First Name</Label>
            <Input value={form.preferred_first_name} onChange={e => updateField('preferred_first_name', e.target.value)} placeholder={form.first_name || 'Same as legal first name'} />
          </div>
          <div className="space-y-2">
            <Label>Preferred Last Name</Label>
            <Input value={form.preferred_last_name} onChange={e => updateField('preferred_last_name', e.target.value)} placeholder={form.last_name || 'Same as legal last name'} />
          </div>
          <div className="space-y-2">
            <Label>Email *</Label>
            <Input type="email" value={form.email} onChange={e => updateField('email', e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Other Names</Label>
            <Input value={form.other_names} onChange={e => updateField('other_names', e.target.value)} placeholder="Maiden name, nickname, etc." />
          </div>
          <div className="space-y-2">
            <Label>Name in Native Alphabet</Label>
            <Input value={form.native_alphabet_name} onChange={e => updateField('native_alphabet_name', e.target.value)} placeholder="Full name in non-English characters" />
          </div>
          <div className="space-y-2">
            <Label>Secondary Email</Label>
            <Input type="email" value={form.secondary_email} onChange={e => updateField('secondary_email', e.target.value)} placeholder="Optional secondary email" />
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <div className="flex gap-2">
              <div className="w-48">
                <SearchableSelect
                  value={PHONE_COUNTRY_CODES.find(c => c.code === form.phone_country_code)?.label || form.phone_country_code}
                  onValueChange={v => {
                    const match = PHONE_COUNTRY_CODES.find(c => c.label === v);
                    updateField('phone_country_code', match ? match.code : v);
                  }}
                  options={PHONE_COUNTRY_CODES.map(c => c.label)}
                  placeholder="Country code"
                />
              </div>
              <Input className="flex-1" value={form.phone} onChange={e => updateField('phone', e.target.value)} placeholder="Phone number" />
            </div>
          </div>
        </div>
      </section>

      {/* Contact / Address */}
      <AddressSection values={form} onChange={(key, value) => updateField(key, value)} />

      {/* Education */}
      <EducationSection entries={form.education} onChange={v => updateField('education', v)} />

      {/* LinkedIn */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-4">LinkedIn</h3>
        <div className="space-y-2">
          <Label>LinkedIn Profile URL</Label>
          <Input value={form.linkedin_url} onChange={e => updateField('linkedin_url', e.target.value)} placeholder="https://linkedin.com/in/..." />
        </div>
      </section>

      {/* Availability & Application Defaults */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-1">Availability & Application Defaults</h3>
        <p className="text-sm text-muted-foreground mb-4">These answers will be auto-filled when applications ask these common questions</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Availability to Start</Label>
            <Select value={form.availability_to_start} onValueChange={v => updateField('availability_to_start', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select availability" />
              </SelectTrigger>
              <SelectContent>
                {['Immediately', 'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026', 'July 2026', 'August 2026', 'September 2026', 'October 2026', 'November 2026', 'December 2026', 'January 2027', 'February 2027', 'March 2027', 'April 2027', 'May 2027', 'June 2027', 'July 2027', 'August 2027', 'September 2027', 'October 2027', 'November 2027', 'December 2027', 'January 2028', 'June 2028', 'Other'].map(o => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>How Did You Hear About Us?</Label>
            <Select value={form.how_did_you_hear} onValueChange={v => updateField('how_did_you_hear', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent>
                {['University / Campus Career Fair', 'LinkedIn', 'Company Website', 'Job Board (Indeed, Glassdoor, etc.)', 'Referral / Word of Mouth', 'Recruiter', 'Social Media', 'News Article', 'University Career Services', 'Online Search', 'Alumni Network', 'Other'].map(o => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* Division Interests */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-4">Finance Division Interests</h3>
        <p className="text-sm text-muted-foreground mb-3">Rank your top 3 divisions in order of preference</p>
        <RankedDivisionPicker
          value={form.division_interests}
          onChange={(val) => updateField('division_interests', val)}
        />
      </section>

      {/* Skills */}
      <section>
        <h3 className="text-lg font-semibold text-foreground mb-4">Skills</h3>
        <div className="flex gap-2 mb-3">
          <Input
            value={skillInput}
            onChange={e => setSkillInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSkill())}
            placeholder="Type a skill and press Enter"
          />
          <Button type="button" variant="outline" onClick={addSkill}>Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {form.skills.map(skill => (
            <Badge key={skill} variant="secondary" className="rounded-full px-3 py-1.5 text-sm flex items-center gap-1">
              {skill}
              <X className="w-3 h-3 cursor-pointer" onClick={() => removeSkill(skill)} />
            </Badge>
          ))}
        </div>
      </section>

      {/* Visa / Work Authorization */}
      <VisaSection
        entries={form.regional_visa_info}
        onChange={v => updateField('regional_visa_info', v)}
        visaNotes={form.visa_notes}
        onVisaNotesChange={v => updateField('visa_notes', v)}
        dualCitizenship={form.dual_citizenship}
        onDualCitizenshipChange={v => updateField('dual_citizenship', v)}
        citizenships={form.citizenships}
        onCitizenshipsChange={v => updateField('citizenships', v)}
        futureSponsor={form.future_sponsorship}
        onFutureSponsorChange={v => updateField('future_sponsorship', v)}
        hasVisa={form.has_visa}
        onHasVisaChange={v => updateField('has_visa', v)}
      />

      {/* Work Experience */}
      <WorkExperienceSection entries={form.work_experiences} onChange={v => updateField('work_experiences', v)} />

      {/* Leadership & Extracurriculars */}
      <LeadershipSection entries={form.leadership} onChange={v => updateField('leadership', v)} />

      {/* Diversity & Demographics */}
      <DiversitySection
        values={form}
        onChange={(key, value) => updateField(key, value)}
      />

      {/* Compliance & Relationships */}
      <ComplianceSection
        values={form}
        onChange={(key, value) => updateField(key, value)}
      />

      {/* Learned Preferences — disabled for now */}

      <div className="flex justify-end pt-4">
        <Button type="submit" size="lg" className="rounded-full px-8" disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Profile
        </Button>
      </div>
    </form>
  );
}