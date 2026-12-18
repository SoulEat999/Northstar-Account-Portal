import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-28 text-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700 bg-brand-50 border border-brand-200 rounded-full px-3 py-1 mb-4">
          404 · Not found
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-ink-900">
          Page not found
        </h1>
        <p className="mt-3 text-sm text-ink-600 leading-relaxed">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-7 flex items-center gap-3">
          <Link to="/">
            <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>Back to home</Button>
          </Link>
          <Link to="/login">
            <Button variant="secondary">Sign in</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
