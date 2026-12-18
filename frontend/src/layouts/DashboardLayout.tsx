import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { NorthstarLogo } from '../components/NorthstarLogo';
import { Badge } from '../components/ui/Badge';
import { getInitials } from '../utils/formatters';
import type { User } from '../types/auth';

export type DashboardTab = 'overview' | 'profile' | 'security';

interface DashboardLayoutProps {
  user: User;
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onLogout: () => void;
  isLoggingOut: boolean;
  children: ReactNode;
}

const navItems: Array<{ id: DashboardTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

export function DashboardLayout({
  user,
  activeTab,
  onSelectTab,
  onLogout,
  isLoggingOut,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const selectTab = (tab: DashboardTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-200">
          <NorthstarLogo size="md" showSubtitle to="/dashboard" />
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Dashboard navigation">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-ink-600 hover:bg-slate-100 hover:text-ink-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-brand-700' : 'text-ink-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">
              {getInitials(user.full_name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            disabled={isLoggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 hover:bg-slate-50 hover:text-ink-900 transition-colors disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{isLoggingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-ink-700 hover:bg-slate-100"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="lg:hidden">
              <NorthstarLogo size="sm" to="/dashboard" />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-sm text-ink-500">
              <span>Account Portal</span>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-ink-900 capitalize">{activeTab}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant={user.is_email_verified ? 'success' : 'warning'}>
              {user.is_email_verified ? 'Email verified' : 'Verification pending'}
            </Badge>
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className="inline-flex lg:hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            className="lg:hidden border-b border-slate-200 bg-white px-4 py-3 space-y-1"
            aria-label="Mobile dashboard navigation"
          >
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                    active ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
