import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { DEV_TEST_CREDENTIALS } from '../data/devAccounts';
import { getHomeRouteForRole, hasRequiredRole } from '../utils/rbac';

interface LocationState {
  from?: { pathname?: string; search?: string };
}

export function LoginPage() {
  const { login, authNotice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as LocationState;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [showDevAccounts, setShowDevAccounts] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearNotice();

    const nextFieldErrors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      nextFieldErrors.username = 'Username is required.';
    }
    if (!password) {
      nextFieldErrors.password = 'Password is required.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(null);
      return;
    }

    setFieldErrors({});
    setError(null);
    setIsSubmitting(true);

    const result = await login({ username, password });
    setIsSubmitting(false);

    if (!result.success || !result.session) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }

    const userRole = result.session.user.role;
    const requestedPath = state.from?.pathname;

    // Only redirect back to requested path if it matches the user's authorized zone
    const canReturnToRequested =
      requestedPath &&
      requestedPath !== '/login' &&
      requestedPath !== '/unauthorized' &&
      (requestedPath.startsWith('/admin')
        ? hasRequiredRole(userRole, ['admin', 'super_admin']) &&
          (!requestedPath.startsWith('/admin/system') || userRole === 'super_admin')
        : requestedPath.startsWith('/student')
          ? hasRequiredRole(userRole, ['student', 'super_admin'])
          : true);

    if (canReturnToRequested && requestedPath) {
      navigate(`${requestedPath}${state.from?.search ?? ''}`, { replace: true });
      return;
    }

    navigate(getHomeRouteForRole(userRole), { replace: true });
  };

  const fillDevAccount = (nextUser: string, nextPass: string) => {
    setUsername(nextUser);
    setPassword(nextPass);
    setFieldErrors({});
    setError(null);
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-[420px] space-y-4 animate-page-enter">
        {/* Unified Executive Sign-In Card with Black Brand Header */}
        <div className="rounded-[24px] overflow-hidden bg-surface border border-border card-shadow">
          {/* Sleek Black Logo Section */}
          <div className="bg-[#0a0a0a] px-6 py-8 text-center relative border-b-2 border-[#c59a3f]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(197,154,63,0.14),transparent_65%)]"
            />
            <div className="relative z-10 space-y-3">
              <img
                src="/images/huda-logo.png"
                alt="Huda — Quran Completion Campaign"
                className="h-16 sm:h-[72px] w-auto max-w-[240px] object-contain mx-auto"
              />
              <div>
                <h1 className="text-[22px] font-bold tracking-[-0.02em] text-white leading-tight">
                  Huda
                </h1>
                <p className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#e6c97f] mt-1">
                  Quran Completion Campaign
                </p>
              </div>
            </div>
          </div>

          {/* Clean Sign-In Form */}
          <div className="p-6 sm:p-7">
            {authNotice && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 rounded-[12px] bg-accent-amber-soft border border-[#e6d2a2] px-3.5 py-2.5 text-xs text-[#915626]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authNotice}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-[12px] bg-accent-danger-soft border border-[#ecc9c5] px-3.5 py-2.5 text-xs text-accent-danger"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
              <Input
                label="Username"
                name="username"
                autoComplete="username"
                placeholder="e.g. student01"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
                }}
                error={fieldErrors.username}
                leftIcon={<User className="w-4 h-4" />}
                required
              />

              <Input
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                error={fieldErrors.password}
                leftIcon={<Lock className="w-4 h-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-ink-muted hover:text-ink transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
                required
              />

              <Button type="submit" fullWidth size="lg" isLoading={isSubmitting} className="mt-1">
                {isSubmitting ? 'Signing in…' : 'Sign In'}
              </Button>
            </form>

            <p className="text-[11px] text-ink-muted text-center mt-5">
              Darul Hasanath · Official Portal
            </p>
          </div>
        </div>

        {/* Discreet Collapsible Development Accounts Panel */}
        <Card variant="tinted" padding="sm">
          <button
            type="button"
            onClick={() => setShowDevAccounts((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer px-1"
          >
            <span className="flex items-center gap-2">
              <Badge variant="sage">Dev Only</Badge>
              <span>Development test accounts</span>
            </span>
            {showDevAccounts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showDevAccounts && (
            <div className="mt-3 pt-3 border-t border-[#d8e5db] space-y-2">
              <p className="text-[11px] text-ink-muted px-1">
                Simulated local credentials for Phase 2 testing. Click a row to autofill:
              </p>
              {[
                { label: 'Student', badge: 'emerald' as const, creds: DEV_TEST_CREDENTIALS.student },
                { label: 'Admin', badge: 'blue' as const, creds: DEV_TEST_CREDENTIALS.admin },
                {
                  label: 'Super Admin',
                  badge: 'violet' as const,
                  creds: DEV_TEST_CREDENTIALS.super_admin,
                },
              ].map((item) => (
                <button
                  key={item.creds.username}
                  type="button"
                  onClick={() => fillDevAccount(item.creds.username, item.creds.password)}
                  className="w-full flex items-center justify-between rounded-[10px] bg-surface border border-border px-3 py-2 text-left hover:border-primary/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant={item.badge}>{item.label}</Badge>
                    <span className="text-xs font-semibold text-ink">{item.creds.username}</span>
                  </div>
                  <code className="text-[11px] text-ink-muted">{item.creds.password}</code>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
