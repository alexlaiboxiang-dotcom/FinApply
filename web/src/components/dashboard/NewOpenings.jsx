import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, ArrowRight, MapPin } from 'lucide-react';
import { format } from 'date-fns';

const UK_KEYWORDS = ['london', 'uk', 'united kingdom', 'england', 'scotland', 'wales', 'edinburgh', 'manchester', 'birmingham', 'bristol', 'leeds', 'glasgow', 'cambridge', 'oxford', 'liverpool', 'cardiff', 'belfast'];
const APAC_KEYWORDS = ['hong kong', 'singapore', 'tokyo', 'sydney', 'melbourne', 'mumbai', 'shanghai', 'beijing', 'seoul', 'dubai', 'abu dhabi'];
const EU_KEYWORDS = ['paris', 'frankfurt', 'amsterdam', 'zurich', 'geneva', 'madrid', 'milan', 'dublin', 'luxembourg', 'berlin', 'munich', 'stockholm', 'copenhagen', 'vienna', 'brussels', 'lisbon', 'europe'];

function getRegion(location) {
  if (!location) return null;
  const loc = location.toLowerCase();
  if (UK_KEYWORDS.some(k => loc.includes(k))) return 'UK';
  if (APAC_KEYWORDS.some(k => loc.includes(k))) return 'APAC';
  if (EU_KEYWORDS.some(k => loc.includes(k))) return 'EU';
  return 'NA';
}

const REGION_FILTERS = ['All', 'NA', 'UK'];

export default function NewOpenings({ jobs }) {
  const [regionFilter, setRegionFilter] = useState('All');

  const openJobs = jobs
    .filter(job => job.status !== 'closed')
    .filter(job => regionFilter === 'All' || getRegion(job.location) === regionFilter)
    .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
    .slice(0, 5);

  const allOpen = jobs.filter(job => job.status !== 'closed');
  if (allOpen.length === 0) return null;

  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-emerald-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-emerald-600" />
          <h3 className="font-semibold text-emerald-900 text-sm">New Openings</h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-emerald-100 rounded-full p-0.5">
            {REGION_FILTERS.map(r => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  regionFilter === r
                    ? 'bg-white text-emerald-900 shadow-sm'
                    : 'text-emerald-700 hover:text-emerald-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <Link to="/jobs" className="text-xs text-emerald-700 hover:underline flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
      <div className="divide-y divide-emerald-100">
        {openJobs.length === 0 ? (
          <div className="px-6 py-6 text-center text-sm text-emerald-600">No openings in this region</div>
        ) : openJobs.map(job => (
          <Link
            key={job.id}
            to={`/jobs/${job.id}`}
            className="px-6 py-3 flex items-center justify-between hover:bg-emerald-100/50 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-emerald-900 truncate">{job.title}</p>
              <p className="text-xs text-emerald-700">{job.company}{job.division ? ` · ${job.division}` : ''}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 ml-4">
              {getRegion(job.location) && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-200/60 text-emerald-800">
                  <MapPin className="w-3 h-3" />
                  {getRegion(job.location)}
                </span>
              )}
              {job.created_date && (
                <span className="text-xs text-emerald-600">
                  {format(new Date(job.created_date), 'MMM d')}
                </span>
              )}
              <ArrowRight className="w-3.5 h-3.5 text-emerald-500" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}