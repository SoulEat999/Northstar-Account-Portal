import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { NorthstarLogo } from '../components/NorthstarLogo';
import { Button } from '../components/ui/Button';

interface PublicLayoutProps {
  children: ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <NorthstarLogo showSubtitle />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-600" aria-label="Primary">
            <a href="/#security" className="hover:text-ink-900 transition-colors">
              Security
            </a>
            <a href="/#workflow" className="hover:text-ink-900 transition-colors">
              How it works
            </a>
            <a href="/#architecture" className="hover:text-ink-900 transition-colors">
              Architecture
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm">Open dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Create account</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-7 sm:px-6 lg:px-8 text-sm text-ink-500">
          <div className="flex items-center gap-3">
            <NorthstarLogo size="sm" />
            <span className="hidden sm:inline text-slate-300">|</span>
            <span>Secure Account Portal</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-ink-800 transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-ink-800 transition-colors">
              Register
            </Link>
            <Link to="/forgot-password" className="hover:text-ink-800 transition-colors">
              Reset password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
