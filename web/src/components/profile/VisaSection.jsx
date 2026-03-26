import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2 } from 'lucide-react';

const REGIONS = [
  "US",
  "UK",
  "Hong Kong",
  "Europe",
  "Canada",
  "Singapore",
  "Middle East",
  "Australia",
  "Other"
];

const VISA_STATUSES_BY_REGION = {
  "US": [
    "US Citizen / Permanent Resident",
    "F-1 Student Visa",
    "J-1 Exchange Visitor",
    "H-1B (or pending)",
    "OPT / STEM OPT",
    "Other Work Authorization"
  ],
  "UK": [
    "UK / EU Citizen",
    "Tier 4 Student Visa",
    "Skilled Worker Visa",
    "Graduate Visa",
    "Other Work Authorization"
  ],
  "Hong Kong": [
    "Hong Kong Permanent Resident",
    "Student Visa",
    "Employment Visa",
    "Other Work Authorization"
  ],
  "Europe": [
    "EU / EEA Citizen",
    "Student Visa",
    "Work Permit",
    "Blue Card",
    "Other Work Authorization"
  ],
  "Canada": [
    "Canadian Citizen / PR",
    "Study Permit",
    "Post-Graduation Work Permit",
    "Work Permit",
    "Other Work Authorization"
  ],
  "Singapore": [
    "Singapore Citizen / PR",
    "Student Pass",
    "Employment Pass",
    "S Pass",
    "Other Work Authorization"
  ],
  "Middle East": [
    "Citizen / Resident",
    "Employment Visa",
    "Other Work Authorization"
  ],
  "Australia": [
    "Australian Citizen / PR",
    "Student Visa (Subclass 500)",
    "Temporary Graduate Visa",
    "Work Visa",
    "Other Work Authorization"
  ],
  "Other": [
    "Citizen / Permanent Resident",
    "Student Visa",
    "Work Visa / Permit",
    "Other Work Authorization"
  ]
};

export default function VisaSection({ entries, onChange, visaNotes, onVisaNotesChange, dualCitizenship, onDualCitizenshipChange, citizenships, onCitizenshipsChange, futureSponsor, onFutureSponsorChange, hasVisa, onHasVisaChange }) {
  const updateEntry = (index, field, value) => {
    const updated = entries.map((entry, i) => {
      if (i !== index) return entry;
      if (field === 'region') {
        return { ...entry, region: value, visa_status: '', requires_sponsorship: false };
      }
      return { ...entry, [field]: value };
    });
    onChange(updated);
  };

  const addEntry = () => {
    const usedRegions = entries.map(e => e.region);
    const nextRegion = REGIONS.find(r => !usedRegions.includes(r)) || '';
    onChange([...entries, { region: nextRegion, visa_status: '', requires_sponsorship: false }]);
  };

  const removeEntry = (index) => {
    if (entries.length <= 1) return;
    onChange(entries.filter((_, i) => i !== index));
  };

  return (
    <section>
      <h3 className="text-lg font-semibold text-foreground mb-1">Visa & Work Authorization</h3>
      <p className="text-sm text-muted-foreground mb-4">Add your visa status for each region you're targeting</p>

      <div className="space-y-4">
        {entries.map((entry, index) => (
          <div key={index} className="rounded-xl border border-border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">Region {index + 1}</span>
              {entries.length > 1 && (
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => removeEntry(index)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Target Region</Label>
                <Select value={entry.region} onValueChange={v => updateEntry(index, 'region', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select region" />
                  </SelectTrigger>
                  <SelectContent>
                    {REGIONS.map(r => (
                      <SelectItem key={r} value={r} disabled={entries.some((e, i) => i !== index && e.region === r)}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Visa / Citizenship Status</Label>
                <Select
                  value={entry.visa_status}
                  onValueChange={v => updateEntry(index, 'visa_status', v)}
                  disabled={!entry.region}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={entry.region ? "Select status" : "Pick a region first"} />
                  </SelectTrigger>
                  <SelectContent>
                    {(VISA_STATUSES_BY_REGION[entry.region] || []).map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Requires Visa Sponsorship</p>
                <p className="text-xs text-muted-foreground mt-0.5">Do you need employer sponsorship in this region?</p>
              </div>
              <Switch
                checked={entry.requires_sponsorship || false}
                onCheckedChange={v => updateEntry(index, 'requires_sponsorship', v)}
              />
            </div>
          </div>
        ))}

        {entries.length < REGIONS.length && (
          <Button type="button" variant="outline" className="rounded-full" onClick={addEntry}>
            <Plus className="w-4 h-4 mr-2" /> Add Another Region
          </Button>
        )}

        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="space-y-2">
            <Label>Do you hold citizenship in more than one country?</Label>
            <Select value={dualCitizenship} onValueChange={onDualCitizenshipChange}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Yes">Yes</SelectItem>
                <SelectItem value="No">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {dualCitizenship === 'Yes' && (
            <div className="space-y-2">
              <Label>Countries of citizenship</Label>
              <Input
                value={citizenships}
                onChange={e => onCitizenshipsChange(e.target.value)}
                placeholder="e.g. United States, Canada"
              />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border p-4 space-y-4">
          <div className="space-y-2">
            <Label>Will you in the future require sponsorship to work legally?</Label>
            <Select value={futureSponsor} onValueChange={onFutureSponsorChange}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Choose one..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Yes">Yes</SelectItem>
                <SelectItem value="No">No</SelectItem>
                <SelectItem value="Unsure">Unsure</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Do you have a visa?</Label>
            <Select value={hasVisa} onValueChange={onHasVisaChange}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Choose one..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Yes">Yes</SelectItem>
                <SelectItem value="No">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Additional Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
          <Textarea
            value={visaNotes}
            onChange={e => onVisaNotesChange(e.target.value)}
            placeholder="e.g. Currently on OPT, eligible for STEM OPT extension..."
            rows={2}
          />
        </div>
      </div>
    </section>
  );
}