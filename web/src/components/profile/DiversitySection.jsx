import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CLEAR_VALUE = '__clear__';

const QUESTIONS = [
  {
    key: 'gender',
    label: 'Please indicate your gender.',
    options: ['Female', 'Male', 'Non-binary', 'Other', 'Prefer not to say'],
  },
  {
    key: 'transgender',
    label: 'Please indicate if you identify as Transgender.',
    options: ['Yes', 'No', 'I prefer not to say'],
  },
  {
    key: 'sexual_orientation',
    label: 'Please indicate your sexual orientation.',
    options: ['Bisexual', 'Gay', 'Lesbian', 'Heterosexual/Straight', 'Other', 'Prefer not to say'],
  },
  {
    key: 'pronouns',
    label: 'Please indicate your pronouns.',
    options: ['He / Him', 'She / Her', 'They / Them', 'Other', 'Prefer Not To Say'],
  },
  {
    key: 'disability',
    label: 'Do you consider yourself to have a disability?',
    options: ['Yes', 'No', 'Prefer not to say'],
  },
  {
    key: 'hispanic_latino',
    label: 'Are you Hispanic or Latino?',
    options: ['Yes', 'No', 'Prefer not to say'],
  },
  {
    key: 'race_ethnicity',
    label: 'Please indicate your race / ethnicity.',
    options: [
      'American Indian or Alaska Native',
      'Asian',
      'Black or African American',
      'Hispanic or Latino',
      'Native Hawaiian or Other Pacific Islander',
      'White',
      'Two or More Races',
      'Prefer not to say',
    ],
  },
  {
    key: 'military_experience',
    label: 'Please indicate your military experience.',
    options: [
      'No military experience/No obligation',
      'Pending Service Obligation',
      'Reservist or On Call',
      'Retired or Discharged from Service',
      'I prefer not to say',
    ],
  },
];

export default function DiversitySection({ values, onChange }) {
  const handleChange = (key, value) => {
    onChange(key, value === CLEAR_VALUE ? '' : value);
  };

  return (
    <section>
      <h3 className="text-lg font-semibold text-foreground mb-1">Diversity & Demographics</h3>
      <p className="text-sm text-muted-foreground mb-4">
        All questions are optional. This information helps auto-fill diversity questions on job applications.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {QUESTIONS.map((q) => (
          <div key={q.key} className="space-y-2">
            <Label>{q.label}</Label>
            <Select value={values[q.key] || ''} onValueChange={(v) => handleChange(q.key, v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                {values[q.key] && (
                  <SelectItem value={CLEAR_VALUE} className="text-muted-foreground italic">
                    Clear selection
                  </SelectItem>
                )}
                {q.options.map((opt) => (
                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </section>
  );
}