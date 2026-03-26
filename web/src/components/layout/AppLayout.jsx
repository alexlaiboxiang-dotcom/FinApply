import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Search, FileText, Building2, PanelLeftClose, PanelLeft, LogOut, User, Sparkles, Rocket, Radar } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';
import ThemeToggle from '@/components/layout/ThemeToggle';

const mainNav = [
  { path: '/get-started', label: 'Get Started', icon: Rocket },
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/jobs', label: 'Find Positions', icon: Search },
  { path: '/tracker', label: 'Proprietary Tracker', icon: Radar },
  { path: '/boutique', label: 'Boutique Internships', icon: Building2 },
];

const bottomNav = [
  { path: '/profile', label: 'My Profile', icon: User },
  { path: '/agent', label: 'Agent Apply', icon: Sparkles },
  { id: 'logout', label: 'Log Out', icon: LogOut },
];

export default function AppLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavLink = ({ path, label, icon: Icon }) => (
    <Link
      to={path}
      onClick={() => setMobileOpen(false)}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group",
        location.pathname === path
          ? "bg-sidebar-primary text-sidebar-primary-foreground"
          : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
      )}
    >
      <Icon className="w-5 h-5 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  return (
    <div className="min-h-screen bg-background font-inter flex">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed md:sticky top-0 left-0 z-50 h-screen bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-300",
        collapsed ? "w-[68px]" : "w-60",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        {/* Logo + collapse */}
        <div className="flex items-center justify-between h-16 px-3 border-b border-sidebar-border shrink-0">
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
              <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
                <span className="text-sidebar-primary-foreground font-bold text-sm">F</span>
              </div>
              <span className="font-bold text-lg text-sidebar-foreground tracking-tight">FinApply</span>
            </Link>
          )}
          {collapsed && (
            <Link to="/" className="mx-auto">
              <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
                <span className="text-sidebar-primary-foreground font-bold text-sm">F</span>
              </div>
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:flex text-sidebar-foreground/60 hover:text-sidebar-foreground p-1.5 rounded-md hover:bg-sidebar-accent transition-colors"
          >
            {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Main nav */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {mainNav.map(item => <NavLink key={item.path} {...item} />)}
        </nav>

        {/* Bottom section: Profile, Agent, Theme, Logout */}
        <div className="px-2 py-3 border-t border-sidebar-border space-y-1">
          {bottomNav.filter(i => i.path).map(item => <NavLink key={item.path} {...item} />)}
          <button
            onClick={() => base44.auth.logout()}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 w-full",
              "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
            )}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span className="truncate">Log Out</span>}
          </button>
          <div className={cn("flex items-center pt-2", collapsed ? "justify-center" : "px-3")}>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden sticky top-0 z-30 bg-card/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between h-14 px-4">
            <button
              onClick={() => setMobileOpen(true)}
              className="text-foreground p-2 -ml-2 rounded-lg hover:bg-muted"
            >
              <PanelLeft className="w-5 h-5" />
            </button>
            <Link to="/" className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-xs">F</span>
              </div>
              <span className="font-bold text-foreground">FinApply</span>
            </Link>
            <div className="w-9" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}