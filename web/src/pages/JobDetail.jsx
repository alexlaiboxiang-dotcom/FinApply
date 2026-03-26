import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, MapPin, Clock, TrendingUp, ExternalLink, Loader2 } from 'lucide-react';
import CompanyLogo from '@/components/jobs/CompanyLogo';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: job, isLoading } = useQuery({
    queryKey: ['job', id],
    queryFn: async () => {
      const jobs = await base44.entities.Job.filter({ id });
      return jobs?.[0] || null;
    },
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications'],
    queryFn: () => base44.entities.Application.list('-created_date', 200),
  });

  const isApplied = applications.some(a => a.job_id === id);

  const applyMutation = useMutation({
    mutationFn: async () => {
      await base44.entities.Application.create({
        job_id: job.id,
        job_title: job.title,
        company: job.company,
        division: job.division,
        status: 'submitted',
        applied_date: format(new Date(), 'yyyy-MM-dd'),
      });

      // Open the company application page
      if (job.apply_url) {
        window.open(job.apply_url, '_blank');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application tracked! Complete your application on the company site.');
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Job not found.</p>
        <Button variant="outline" className="mt-4 rounded-full" onClick={() => navigate('/jobs')}>
          Back to Jobs
        </Button>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-3xl mx-auto">
      <button
        onClick={() => navigate('/jobs')}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Jobs
      </button>

      <div className="bg-card rounded-2xl border border-border p-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <CompanyLogo company={job.company} size="lg" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">{job.title}</h1>
              <p className="text-muted-foreground mt-1 text-lg">{job.company}</p>
            </div>
          </div>
          {job.match_score && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent/20 flex-shrink-0">
              <TrendingUp className="w-3.5 h-3.5 text-accent-foreground" />
              <span className="text-sm font-semibold text-accent-foreground">{job.match_score}% match</span>
            </div>
          )}
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-2 mt-5">
          <Badge variant="secondary" className="rounded-full">{job.division}</Badge>
          <Badge variant="outline" className="rounded-full">{job.type || 'Full-Time'}</Badge>
          {job.location && (
            <Badge variant="outline" className="rounded-full flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {job.location}
            </Badge>
          )}
          {job.start_year && (
            <Badge variant="outline" className="rounded-full text-muted-foreground">
              Starts {job.start_year}
            </Badge>
          )}
          {job.deadline && (
            <Badge variant="outline" className="rounded-full flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Deadline: {format(new Date(job.deadline), 'MMM d, yyyy')}
            </Badge>
          )}
          {job.salary_range && (
            <Badge variant="outline" className="rounded-full">{job.salary_range}</Badge>
          )}
        </div>

        {/* Description */}
        {job.description && (
          <div className="mt-6">
            <h2 className="font-semibold text-foreground mb-2">About the Role</h2>
            <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{job.description}</p>
          </div>
        )}

        {/* Requirements */}
        {job.requirements && (
          <div className="mt-6">
            <h2 className="font-semibold text-foreground mb-2">Requirements</h2>
            <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{job.requirements}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3 mt-8 pt-6 border-t border-border">
          <Button
            onClick={() => applyMutation.mutate()}
            disabled={applyMutation.isPending || isApplied}
            className={isApplied ? "bg-muted text-muted-foreground" : "rounded-full px-6"}
            size="lg"
          >
            {applyMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Opening...
              </>
            ) : isApplied ? (
              'Already Applied'
            ) : (
              <>
                <ExternalLink className="w-4 h-4 mr-2" />
                Apply Now
              </>
            )}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}