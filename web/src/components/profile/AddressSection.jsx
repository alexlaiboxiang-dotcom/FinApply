import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/components/ui/SearchableSelect';
import { COUNTRIES, STATES_BY_COUNTRY, CITIES_BY_STATE, CITIES_BY_COUNTRY, COUNTIES_BY_COUNTRY } from '@/lib/locationData';

export default function AddressSection({ values, onChange }) {
  const states = STATES_BY_COUNTRY[values.country] || [];
  const cities = CITIES_BY_STATE[values.state] || CITIES_BY_COUNTRY[values.country] || [];
  const counties = COUNTIES_BY_COUNTRY[values.country] || [];

  const handleCountryChange = (country) => {
    onChange('country', country);
    // Reset state & city if country changes
    if (country !== values.country) {
      onChange('state', '');
      onChange('city', '');
    }
  };

  const handleStateChange = (state) => {
    onChange('state', state);
    if (state !== values.state) {
      onChange('city', '');
    }
  };

  return (
    <section>
      <h3 className="text-lg font-semibold text-foreground mb-1">Contact</h3>
      <p className="text-sm text-muted-foreground mb-4">Your mailing address for applications</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 md:col-span-2">
          <Label>Country</Label>
          <SearchableSelect
            value={values.country}
            onValueChange={handleCountryChange}
            options={COUNTRIES}
            placeholder="Select country"
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Address Line 1</Label>
          <Input value={values.address_line1} onChange={e => onChange('address_line1', e.target.value)} placeholder="Street address, P.O. box" />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Address Line 2</Label>
          <Input value={values.address_line2} onChange={e => onChange('address_line2', e.target.value)} placeholder="Apt, suite, unit, building (optional)" />
        </div>
        <div className="space-y-2">
          <Label>State / Province</Label>
          {states.length > 0 ? (
            <SearchableSelect
              value={values.state}
              onValueChange={handleStateChange}
              options={states}
              placeholder="Select state / province"
            />
          ) : (
            <Input value={values.state} onChange={e => onChange('state', e.target.value)} placeholder="State or province" />
          )}
        </div>
        <div className="space-y-2">
          <Label>City</Label>
          {cities.length > 0 ? (
            <SearchableSelect
              value={values.city}
              onValueChange={v => onChange('city', v)}
              options={cities}
              placeholder="Select city"
            />
          ) : (
            <Input value={values.city} onChange={e => onChange('city', e.target.value)} placeholder="City" />
          )}
        </div>
        <div className="space-y-2">
          <Label>County / District</Label>
          {counties.length > 0 ? (
            <SearchableSelect
              value={values.county}
              onValueChange={v => onChange('county', v)}
              options={counties}
              placeholder="Select county / district"
            />
          ) : (
            <Input value={values.county} onChange={e => onChange('county', e.target.value)} placeholder="County, district, or sub-region (optional)" />
          )}
        </div>
        <div className="space-y-2">
          <Label>ZIP / Postal Code</Label>
          <Input value={values.zip_code} onChange={e => onChange('zip_code', e.target.value)} placeholder="ZIP or postal code" />
        </div>
      </div>
    </section>
  );
}