import { cn } from '@/lib/utils';

export default function StatCard({ title, value, icon: Icon, accentColor }) {
  return (
    <div className="bg-card rounded-2xl p-6 border border-border shadow-sm hover:shadow-md transition-shadow duration-300">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-bold text-foreground mt-2">{value}</p>
        </div>
        <div className={cn("p-3 rounded-xl", accentColor || "bg-primary/10")}>
          <Icon className={cn("w-5 h-5", accentColor ? "text-foreground" : "text-primary")} />
        </div>
      </div>
    </div>
  );
}