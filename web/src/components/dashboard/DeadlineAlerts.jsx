import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, ArrowRight } from 'lucide-react';
import { differenceInDays, format } from 'date-fns';

export default function DeadlineAlerts({ jobs, appliedJobIds }) {
  const now = new Date();

  const upcoming = jobs
    .filter(job => {
      if (!job.deadline) return false;
      if (job.status === 'closed') return false;
      if (appliedJobIds?.includes(job.id)) return false;
      const daysLeft = differenceInDays(new Date(job.deadline), now);
      return daysLeft >= 0 && daysLeft <= 7;
    })
    .map(job => ({
      ...job,
      daysLeft: differenceInDays(new Date(job.deadline), now),
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5);

  if (upcoming.length === 0) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-amber-200 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600" />
        <h3 className="font-semibold text-amber-900 text-sm">Upcoming Deadlines</h3>
      </div>
      <div className="divide-y divide-amber-100">
        {upcoming.map(job => (
          <Link
            key={job.id}
            to={`/jobs/${job.id}`}
            className="px-6 py-3 flex items-center justify-between hover:bg-amber-100/50 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-amber-900 truncate">{job.title}</p>
              <p className="text-xs text-amber-700">{job.company}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 ml-4">
              <div className="flex items-center gap-1 text-xs font-medium text-amber-700">
                <Calendar className="w-3 h-3" />
                {job.daysLeft === 0
                  ? 'Today!'
                  : job.daysLeft === 1
                    ? 'Tomorrow'
                    : `${job.daysLeft} days left`}
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}