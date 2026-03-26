import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import AgentApplyStatusBadge from '@/components/agent-apply/AgentApplyStatusBadge';
import { Eye, FileText, Image as ImageIcon, ClipboardList, CheckCircle2, Ban, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'active', label: 'In Progress', statuses: ['assigned', 'awaiting_approval', 'approved'], icon: Clock },
  { id: 'completed', label: 'Completed', statuses: ['submitted'], icon: CheckCircle2 },
  { id: 'blocked', label: 'Blocked / Failed', statuses: ['blocked', 'failed'], icon: Ban },
];

export default function AgentApplyTaskList({ tasks, onOpenTask }) {
  const [activeTab, setActiveTab] = useState('active');
  const currentTab = TABS.find(t => t.id === activeTab);
  const filteredTasks = tasks.filter(t => currentTab.statuses.includes(t.status));

  const tabCounts = TABS.reduce((acc, tab) => {
    acc[tab.id] = tasks.filter(t => tab.statuses.includes(t.status)).length;
    return acc;
  }, {});

  return (
    <div id="agent-task-portal" className="space-y-5">
      {/* Summary counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard label="Total Assigned" count={tasks.length} icon={ClipboardList} />
        <SummaryCard label="In Progress" count={tabCounts.active} icon={Clock} accent />
        <SummaryCard label="Completed" count={tabCounts.completed} icon={CheckCircle2} />
        <SummaryCard label="Blocked / Failed" count={tabCounts.blocked} icon={Ban} />
      </div>

      {/* Task Portal */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        {/* Tabs */}
        <div className="flex border-b border-border bg-muted/30">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 sm:flex-none px-5 py-3.5 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition-colors",
                  activeTab === tab.id
                    ? "border-primary text-primary bg-card"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{tab.label}</span>
                {tabCounts[tab.id] > 0 && (
                  <Badge variant={activeTab === tab.id ? "default" : "secondary"} className="ml-1 h-5 min-w-[20px] px-1.5 text-xs">
                    {tabCounts[tab.id]}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-5">
          {filteredTasks.length === 0 ? (
            <EmptyState tab={activeTab} />
          ) : (
            <div className="space-y-3">
              {filteredTasks.map(task => (
                <TaskRow key={task.id} task={task} onOpenTask={onOpenTask} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, count, icon: Icon, accent }) {
  return (
    <div className={cn("rounded-2xl border border-border p-4", accent && count > 0 && "bg-primary/5 border-primary/20")}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn("w-4 h-4", accent && count > 0 ? "text-primary" : "text-muted-foreground")} />
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
      <p className={cn("text-2xl font-semibold", accent && count > 0 ? "text-primary" : "text-foreground")}>{count}</p>
    </div>
  );
}

function TaskRow({ task, onOpenTask }) {
  return (
    <div className="rounded-xl border border-border p-4 flex items-start justify-between gap-4 hover:bg-muted/30 transition-colors">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-medium text-foreground">{task.job_title}</p>
          <AgentApplyStatusBadge status={task.status} />
        </div>
        <p className="text-sm text-muted-foreground mt-1">{task.company}</p>
        {task.last_feedback && (
          <p className="text-xs text-muted-foreground mt-2 italic">"{task.last_feedback}"</p>
        )}
        <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground flex-wrap">
          {task.job_location && <span>{task.job_location}</span>}
          {task.application_screenshot_url && (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <ImageIcon className="w-3 h-3" />Screenshot
            </span>
          )}
          {task.form_data_snapshot && (
            <span className="inline-flex items-center gap-1 text-emerald-600">
              <FileText className="w-3 h-3" />Form data
            </span>
          )}
          <span>Updated {new Date(task.updated_date || task.created_date).toLocaleDateString()}</span>
        </div>
      </div>
      <Button variant="outline" className="rounded-xl shrink-0" onClick={() => onOpenTask(task)}>
        <Eye className="w-4 h-4 mr-2" />Review
      </Button>
    </div>
  );
}

function EmptyState({ tab }) {
  const messages = {
    active: { title: 'No active tasks', desc: 'Assign jobs above to get started. The agent will queue them here.' },
    completed: { title: 'No completed applications yet', desc: 'Once the agent finishes a submission, it will appear here with proof.' },
    blocked: { title: 'Nothing blocked', desc: 'Tasks you block or that fail will show up here so you can re-queue them.' },
  };
  const msg = messages[tab] || messages.active;
  return (
    <div className="rounded-xl border border-dashed border-border p-10 text-center">
      <p className="text-sm font-medium text-foreground">{msg.title}</p>
      <p className="text-sm text-muted-foreground mt-1">{msg.desc}</p>
    </div>
  );
}