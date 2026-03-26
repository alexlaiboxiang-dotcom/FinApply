import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

const REGIONS = ["US", "UK", "Hong Kong", "Europe", "Other"];
const START_YEARS = ['All Years', '2025', '2026', '2027', '2028'];
const POSITION_TYPES = [
  "Summer Internship",
  "Full-Time Analyst",
  "Off-Cycle Internship",
  "Industrial Placement",
  "Spring Week / Insight Program",
  "Graduate Programme",
  "Part-Time"
];

export default function JobFilters({ selectedTypes, onTypesChange, selectedRegions, onRegionsChange, selectedSeason, onSeasonChange }) {
  const [expanded, setExpanded] = useState(false);

  const toggleType = (type) => {
    onTypesChange(
      selectedTypes.includes(type)
        ? selectedTypes.filter(t => t !== type)
        : [...selectedTypes, type]
    );
  };

  const toggleRegion = (region) => {
    onRegionsChange(
      selectedRegions.includes(region)
        ? selectedRegions.filter(r => r !== region)
        : [...selectedRegions, region]
    );
  };

  const activeCount = selectedTypes.length + selectedRegions.length + (selectedSeason !== 'All Years' ? 1 : 0);

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
      >
        <span>
          Filters
          {activeCount > 0 && (
            <Badge variant="default" className="ml-2 rounded-full text-xs px-2 py-0">{activeCount}</Badge>
          )}
        </span>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border pt-4">
          {/* Start Year */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Position Start Year</p>
            <Select value={selectedSeason} onValueChange={onSeasonChange}>
              <SelectTrigger className="w-full sm:w-56 rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {START_YEARS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Position Types */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Position Type</p>
            <div className="flex flex-wrap gap-2">
              {POSITION_TYPES.map(type => (
                <Badge
                  key={type}
                  variant={selectedTypes.includes(type) ? "default" : "outline"}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-xs transition-all hover:shadow-sm"
                  onClick={() => toggleType(type)}
                >
                  {type}
                </Badge>
              ))}
            </div>
          </div>

          {/* Regions */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">Region</p>
            <div className="flex flex-wrap gap-2">
              {REGIONS.map(region => (
                <Badge
                  key={region}
                  variant={selectedRegions.includes(region) ? "default" : "outline"}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-xs transition-all hover:shadow-sm"
                  onClick={() => toggleRegion(region)}
                >
                  {region}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}