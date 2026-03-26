import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { FileText, TrendingUp, ArrowRight, CheckCircle2, AlertCircle, BarChart3, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import StatCard from '@/components/dashboard/StatCard';
import ApplicationCard from '@/components/applications/ApplicationCard';
import ApplicationCharts from '@/components/dashboard/ApplicationCharts';
import NewOpenings from '@/components/dashboard/NewOpenings';
import { motion } from 'framer-motion';

export default function Dashboard() {
  const { data: currentUser } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const profiles = await base44.entities.StudentProfile.filter({ created_by: me.email });
      return profiles?.[0] || null;
    },
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const [ownApps, extensionApps] = await Promise.all([
        base44.entities.Application.list('-created_date', 50),
        base44.entities.Application.filter({ user_email: me.email }, '-created_date', 50),
      ]);
      const map = new Map();
      for (const app of [...ownApps, ...extensionApps]) {
        if (!map.has(app.id)) map.set(app.id, app);
      }
      return Array.from(map.values()).sort((a, b) => 
        new Date(b.created_date) - new Date(a.created_date)
      );
    },
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => base44.entities.Job.list('-created_date', 2000),
  });

  const appliedJobIds = applications.map(a => a.job_id);
  const recentApps = applications.slice(0, 3);
  const interviewCount = applications.filter(a => a.status === 'interview').length;

  const offerCount = applications.filter(a => a.status === 'offer').length;
  const pendingCount = applications.filter(a => ['submitted', 'under_review'].includes(a.status)).length;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-8">
      {/* Page header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Your application activity at a glance.</p>
      </motion.div>

      {/* New Openings */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <NewOpenings jobs={jobs} />
      </motion.div>

      {/* Stats */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ delay: 0.2 }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatCard title="Total Applications" value={applications.length} icon={FileText} />
        <StatCard title="Interviews" value={interviewCount} icon={TrendingUp} accentColor="bg-chart-3/10" />
        <StatCard title="Offers" value={offerCount} icon={CheckCircle2} accentColor="bg-chart-3/10" />
        <StatCard title="Pending" value={pendingCount} icon={Clock} accentColor="bg-chart-2/10" />
      </motion.div>

      {/* Application Charts */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <ApplicationCharts applications={applications} jobs={jobs} />
      </motion.div>

      {/* Recent Applications */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ delay: 0.35 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-foreground">Recent Applications</h2>
          {applications.length > 0 && (
            <Link to="/applications" className="text-sm text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
        {recentApps.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-12 text-center">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No applications yet. Start by finding jobs that match your profile.</p>
            <Button asChild className="mt-4 rounded-full" variant="outline">
              <Link to="/jobs">Browse Jobs</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {recentApps.map(app => (
              <ApplicationCard key={app.id} application={app} />
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}