import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ScatterChart, Scatter, CartesianGrid, ZAxis } from 'recharts';
import { format, subWeeks, startOfWeek, endOfWeek, isWithinInterval, differenceInDays } from 'date-fns';

const STATUS_COLORS = {
  submitted: 'hsl(221, 83%, 53%)',
  under_review: 'hsl(43, 96%, 56%)',
  interview: 'hsl(142, 71%, 45%)',
  offer: 'hsl(142, 71%, 35%)',
  rejected: 'hsl(0, 84%, 60%)',
  withdrawn: 'hsl(215, 16%, 70%)',
};

const STATUS_LABELS = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export default function ApplicationCharts({ applications, jobs = [] }) {
  // Weekly bar chart data (last 8 weeks)
  const weeklyData = useMemo(() => {
    const now = new Date();
    const weeks = [];
    for (let i = 7; i >= 0; i--) {
      const weekStart = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const weekEnd = endOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const count = applications.filter(a => {
        if (!a.applied_date && !a.created_date) return false;
        const d = new Date(a.applied_date || a.created_date);
        return isWithinInterval(d, { start: weekStart, end: weekEnd });
      }).length;
      weeks.push({
        label: format(weekStart, 'MMM d'),
        count,
      });
    }
    return weeks;
  }, [applications]);

  // Timing analysis: how many days after a job was posted did the user apply?
  const timingData = useMemo(() => {
    if (!jobs.length) return [];
    const jobMap = new Map(jobs.map(j => [j.id, j]));
    const buckets = {
      '0-3 days': 0,
      '4-7 days': 0,
      '1-2 weeks': 0,
      '2-4 weeks': 0,
      '4+ weeks': 0,
    };
    let matched = 0;
    applications.forEach(a => {
      const job = jobMap.get(a.job_id);
      if (!job) return;
      const appliedDate = new Date(a.applied_date || a.created_date);
      const postedDate = new Date(job.created_date);
      const days = differenceInDays(appliedDate, postedDate);
      if (days < 0) return;
      matched++;
      if (days <= 3) buckets['0-3 days']++;
      else if (days <= 7) buckets['4-7 days']++;
      else if (days <= 14) buckets['1-2 weeks']++;
      else if (days <= 28) buckets['2-4 weeks']++;
      else buckets['4+ weeks']++;
    });
    return Object.entries(buckets).map(([label, count]) => ({ label, count }));
  }, [applications, jobs]);

  if (applications.length === 0) return null;

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Weekly applications */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">Applications Per Week</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={weeklyData}>
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={24} />
            <Tooltip
              contentStyle={{ borderRadius: '12px', border: '1px solid hsl(214, 32%, 91%)', fontSize: '13px' }}
              cursor={{ fill: 'hsl(210, 40%, 96%)' }}
            />
            <Bar dataKey="count" fill="hsl(221, 83%, 53%)" radius={[6, 6, 0, 0]} name="Applications" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Timing analysis */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h3 className="text-sm font-semibold text-foreground mb-1">Application Speed</h3>
        <p className="text-xs text-muted-foreground mb-4">How quickly you applied after a position opened</p>
        {timingData.length > 0 && timingData.some(d => d.count > 0) ? (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={timingData}>
              <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={24} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: '1px solid hsl(214, 32%, 91%)', fontSize: '13px' }}
                cursor={{ fill: 'hsl(210, 40%, 96%)' }}
              />
              <Bar dataKey="count" fill="hsl(43, 96%, 56%)" radius={[6, 6, 0, 0]} name="Applications" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-[200px] text-sm text-muted-foreground">
            Apply to tracked positions to see timing data
          </div>
        )}
      </div>
    </div>
  );
}