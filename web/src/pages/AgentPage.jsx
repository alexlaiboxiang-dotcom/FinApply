import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { AlertCircle, Sparkles, Shield, Camera, FileText } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import AgentApplySettingsCard from '@/components/agent-apply/AgentApplySettingsCard';
import AgentApplyAssignmentCard from '@/components/agent-apply/AgentApplyAssignmentCard';
import AgentApplyTaskList from '@/components/agent-apply/AgentApplyTaskList';
import AgentApplyTaskDialog from '@/components/agent-apply/AgentApplyTaskDialog';

export default function AgentPage() {
  const queryClient = useQueryClient();
  const [selectedTask, setSelectedTask] = useState(null);

  const { data: profile } = useQuery({
    queryKey: ['agentApplyProfile'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const profiles = await base44.entities.StudentProfile.filter({ created_by: me.email });
      return profiles?.[0] || null;
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['agentApplySettings'],
    queryFn: async () => {
      const records = await base44.entities.AgentApplySettings.list('-created_date', 1);
      return records?.[0] || null;
    },
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['agentApplyTasks'],
    queryFn: () => base44.entities.AgentApplyTask.list('-updated_date', 100),
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['agentApplyJobs'],
    queryFn: () => base44.entities.Job.list('-created_date', 300),
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['agentApplyApplications'],
    queryFn: async () => {
      const me = await base44.auth.me();
      const [ownApps, extensionApps] = await Promise.all([
        base44.entities.Application.list('-created_date', 100),
        base44.entities.Application.filter({ user_email: me.email }, '-created_date', 100),
      ]);
      const map = new Map();
      for (const app of [...ownApps, ...extensionApps]) {
        if (!map.has(app.id)) map.set(app.id, app);
      }
      return Array.from(map.values());
    },
  });

  const settingsMutation = useMutation({
    mutationFn: async (payload) => {
      if (settings?.id) {
        return base44.entities.AgentApplySettings.update(settings.id, payload);
      }
      return base44.entities.AgentApplySettings.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agentApplySettings'] });
      toast.success('Agent controls saved');
    },
  });

  const assignMutation = useMutation({
    mutationFn: (job) => base44.entities.AgentApplyTask.create({
      job_id: job.id,
      job_title: job.title,
      company: job.company,
      apply_url: job.apply_url,
      job_location: job.location || '',
      job_type: job.type || '',
      status: 'assigned',
      source: 'manual_assignment',
      last_feedback: 'Queued by user',
    }),
    onSuccess: (_, job) => {
      queryClient.invalidateQueries({ queryKey: ['agentApplyTasks'] });
      toast.success(`${job.title} at ${job.company} assigned`, {
        description: 'Track progress in the task portal below.',
        action: { label: 'View tasks', onClick: () => document.getElementById('agent-task-portal')?.scrollIntoView({ behavior: 'smooth' }) },
      });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status, last_feedback }) => base44.entities.AgentApplyTask.update(id, {
      status,
      last_feedback,
      reviewed_at: new Date().toISOString(),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agentApplyTasks'] });
      toast.success('Agent instructions updated');
    },
  });

  const sortedTasks = [...tasks].sort((a, b) => new Date(b.updated_date || b.created_date) - new Date(a.updated_date || a.created_date));

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
          <Sparkles className="w-4 h-4" />Agent Apply
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Assign jobs, review every move, keep proof after each application.</h1>
          <p className="text-muted-foreground mt-2 max-w-3xl">This workspace is built around control first: you decide which jobs the agent may touch, whether it must ask before submitting, and whether each run must save a screenshot and form snapshot.</p>
        </div>
      </div>

      {!profile?.profile_complete && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <p className="font-medium text-amber-900">Complete your profile before letting the agent work.</p>
              <p className="text-sm text-amber-700 mt-1">Your existing auto-fill relies on profile data, so a complete profile gives the agent cleaner answers and better review drafts.</p>
            </div>
          </div>
          <Button asChild variant="outline" className="rounded-xl border-amber-200 bg-white hover:bg-amber-100">
            <Link to="/profile">Finish Profile</Link>
          </Button>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">Approval flow</h2>
          </div>
          <p className="text-sm text-muted-foreground">Default mode is set to <span className="font-medium text-foreground">Ask before submit</span>, so the user stays in charge.</p>
        </div>
        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <Camera className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">Visual proof</h2>
          </div>
          <p className="text-sm text-muted-foreground">Every completed run can store a screenshot or saved print page so the user can audit what happened.</p>
        </div>
        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">Form snapshot</h2>
          </div>
          <p className="text-sm text-muted-foreground">The same application answers can be saved and reviewed afterward, so feedback is specific instead of vague.</p>
        </div>
      </div>

      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <AgentApplySettingsCard
          settings={settings}
          isSaving={settingsMutation.isPending}
          onSave={(payload) => settingsMutation.mutate(payload)}
        />
        <AgentApplyAssignmentCard
          jobs={jobs}
          applications={applications}
          tasks={tasks}
          isAssigning={assignMutation.isPending}
          onAssign={(job) => assignMutation.mutate(job)}
        />
      </div>

      <AgentApplyTaskList tasks={sortedTasks} onOpenTask={setSelectedTask} />

      <AgentApplyTaskDialog
        task={selectedTask}
        open={!!selectedTask}
        onOpenChange={(open) => !open && setSelectedTask(null)}
        isSaving={reviewMutation.isPending}
        onApprove={(task) => reviewMutation.mutate({ id: task.id, status: 'approved', last_feedback: 'Approved by user' })}
        onBlock={(task) => reviewMutation.mutate({ id: task.id, status: 'blocked', last_feedback: 'Blocked by user' })}
        onRequeue={(task) => reviewMutation.mutate({ id: task.id, status: 'assigned', last_feedback: 'Re-queued by user' })}
      />
    </motion.div>
  );
}