import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Mail,
  Calendar,
  Clock,
  ShieldCheck,
  KeyRound,
  MonitorSmartphone,
  LogOut,
  User as UserIcon,
  Save,
} from 'lucide-react';
import { DashboardLayout, type DashboardTab } from '../layouts/DashboardLayout';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { PasswordStrengthMeter } from '../components/ui/PasswordStrengthMeter';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import { parseApiError } from '../utils/errors';
import { formatDate, formatDateTime, getInitials } from '../utils/formatters';
import { validateFullName, validatePassword } from '../utils/validation';
import type { SecuritySummary, UserProfile } from '../types/auth';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, security: ctxSecurity, logout, setUser, refreshSession } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [security, setSecurity] = useState<SecuritySummary | null>(ctxSecurity);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [location, setLocation] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [bio, setBio] = useState('');
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({});
  const [profileStatus, setProfileStatus] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordStatus, setPasswordStatus] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Session revocation state
  const [isRevokingSessions, setIsRevokingSessions] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<{
    variant: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    setProfileLoadError(null);
    try {
      const response = await authService.getProfile();
      const loaded = response.data.profile;
      setProfile(loaded);
      setSecurity(response.data.security);
      setFullName(loaded.full_name || '');
      setOrganization(loaded.organization || '');
      setRoleTitle(loaded.role_title || '');
      setLocation(loaded.location || '');
      setTimezone(loaded.timezone || 'UTC');
      setBio(loaded.bio || '');
    } catch (error) {
      const parsed = parseApiError(error, 'Could not load your account profile.');
      setProfileLoadError(parsed.message);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', {
        replace: true,
        state: { loggedOutMessage: 'You have been securely signed out.' },
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleProfileSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSavingProfile) return;
    setProfileStatus(null);

    const nameErr = validateFullName(fullName);
    if (nameErr) {
      setProfileFieldErrors({ full_name: nameErr });
      return;
    }

    setProfileFieldErrors({});
    setIsSavingProfile(true);
    try {
      const response = await authService.updateProfile({
        full_name: fullName.trim(),
        organization: organization.trim(),
        role_title: roleTitle.trim(),
        location: location.trim(),
        timezone: timezone.trim() || 'UTC',
        bio: bio.trim(),
      });
      const updated = response.data.profile;
      setProfile(updated);
      setUser({
        id: updated.id,
        full_name: updated.full_name,
        email: updated.email,
        is_email_verified: updated.is_email_verified,
        email_verified_at: updated.email_verified_at,
        date_joined: updated.date_joined,
        last_login: updated.last_login,
        password_updated_at: updated.password_updated_at,
      });
      setProfileStatus({
        variant: 'success',
        message: response.message || 'Your profile changes have been saved.',
      });
    } catch (error) {
      const parsed = parseApiError(error, 'Unable to update profile.');
      setProfileFieldErrors(parsed.fieldErrors);
      setProfileStatus({ variant: 'error', message: parsed.message });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (isChangingPassword) return;
    setPasswordStatus(null);

    const nextErrors: Record<string, string> = {};
    if (!currentPassword) {
      nextErrors.current_password = 'Enter your current password.';
    }
    const pwdErr = validatePassword(newPassword);
    if (!newPassword) {
      nextErrors.new_password = 'Enter a new password.';
    } else if (pwdErr) {
      nextErrors.new_password = pwdErr;
    }
    if (!confirmPassword) {
      nextErrors.confirm_password = 'Confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setPasswordErrors({});
    setIsChangingPassword(true);
    try {
      const response = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus({
        variant: 'success',
        message: response.message || 'Password updated successfully.',
      });
      await refreshSession();
      await loadProfile();
    } catch (error) {
      const parsed = parseApiError(error, 'Could not update your password.');
      setPasswordErrors(parsed.fieldErrors);
      setPasswordStatus({ variant: 'error', message: parsed.message });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    if (isRevokingSessions) return;
    setSessionStatus(null);
    setIsRevokingSessions(true);
    try {
      const response = await authService.revokeOtherSessions();
      setSecurity((prev) => ({
        active_sessions: response.data.active_sessions,
        session_cookie_httponly: prev?.session_cookie_httponly ?? true,
        csrf_protected: prev?.csrf_protected ?? true,
        session_backend: prev?.session_backend,
        otp_protection: prev?.otp_protection,
      }));
      setSessionStatus({
        variant: response.data.revoked_sessions > 0 ? 'success' : 'info',
        message: response.message || 'Session check complete.',
      });
    } catch (error) {
      const parsed = parseApiError(error, 'Could not revoke other sessions.');
      setSessionStatus({ variant: 'error', message: parsed.message });
    } finally {
      setIsRevokingSessions(false);
    }
  };

  if (!user) return null;

  const firstName = user.full_name.trim().split(/\s+/)[0] || user.full_name;
  const activeSessionsCount = security?.active_sessions ?? ctxSecurity?.active_sessions ?? 1;

  return (
    <DashboardLayout
      user={user}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={() => void handleLogout()}
      isLoggingOut={isLoggingOut}
    >
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-900">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-ink-600">
              Manage your Northstar identity, profile details, and account security settings.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {activeTab !== 'profile' && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<UserIcon className="h-4 w-4" />}
                onClick={() => setActiveTab('profile')}
              >
                Edit profile
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              isLoading={isLoggingOut}
              onClick={() => void handleLogout()}
            >
              Sign out
            </Button>
          </div>
        </div>

        {profileLoadError && (
          <Alert variant="error" title="Profile load issue">
            {profileLoadError}
          </Alert>
        )}

        {loadingProfile && !profile ? (
          <Card className="p-12 flex flex-col items-center justify-center gap-3 text-ink-600">
            <Spinner className="h-6 w-6 text-brand-700" />
            <p className="text-sm font-medium">Loading your account details…</p>
          </Card>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Summary KPI cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-ink-500">
                      <span className="text-xs font-medium uppercase tracking-[0.05em]">
                        Verification
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    </div>
                    <p className="text-lg font-semibold text-ink-900">
                      {user.is_email_verified ? 'Verified' : 'Pending'}
                    </p>
                    <p className="text-xs text-ink-500">
                      {user.email_verified_at
                        ? `Verified ${formatDate(user.email_verified_at)}`
                        : 'Email OTP check'}
                    </p>
                  </Card>

                  <Card className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-ink-500">
                      <span className="text-xs font-medium uppercase tracking-[0.05em]">
                        Member Since
                      </span>
                      <Calendar className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    </div>
                    <p className="text-lg font-semibold text-ink-900">
                      {formatDate(user.date_joined)}
                    </p>
                    <p className="text-xs text-ink-500">Account creation date</p>
                  </Card>

                  <Card className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-ink-500">
                      <span className="text-xs font-medium uppercase tracking-[0.05em]">
                        Last Sign-In
                      </span>
                      <Clock className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    </div>
                    <p className="text-base font-semibold text-ink-900 leading-tight">
                      {formatDateTime(user.last_login)}
                    </p>
                    <p className="text-xs text-ink-500">Current authenticated session</p>
                  </Card>

                  <Card className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-ink-500">
                      <span className="text-xs font-medium uppercase tracking-[0.05em]">
                        Active Sessions
                      </span>
                      <MonitorSmartphone className="h-4 w-4 text-brand-700" aria-hidden="true" />
                    </div>
                    <p className="text-lg font-semibold text-ink-900">{activeSessionsCount}</p>
                    <p className="text-xs text-ink-500">Server-side tracked sessions</p>
                  </Card>
                </div>

                {/* Account summary + Security summary */}
                <div className="grid gap-6 lg:grid-cols-12">
                  <Card className="lg:col-span-7 p-6 space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">
                          {getInitials(user.full_name)}
                        </div>
                        <div>
                          <h2 className="text-base font-semibold text-ink-900">
                            {user.full_name}
                          </h2>
                          <p className="text-sm text-ink-500 inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{user.email}</span>
                          </p>
                        </div>
                      </div>
                      <Badge variant="success">Verified</Badge>
                    </div>

                    <dl className="grid gap-4 sm:grid-cols-2 text-sm">
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.04em] text-ink-500">
                          Organization
                        </dt>
                        <dd className="mt-1 font-medium text-ink-900">
                          {profile?.organization || 'Not specified'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.04em] text-ink-500">
                          Role / Title
                        </dt>
                        <dd className="mt-1 font-medium text-ink-900">
                          {profile?.role_title || 'Not specified'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.04em] text-ink-500">
                          Location
                        </dt>
                        <dd className="mt-1 font-medium text-ink-900">
                          {profile?.location || 'Not specified'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-[0.04em] text-ink-500">
                          Timezone
                        </dt>
                        <dd className="mt-1 font-medium text-ink-900">
                          {profile?.timezone || 'UTC'}
                        </dd>
                      </div>
                    </dl>

                    {profile?.bio && (
                      <div className="border-t border-slate-100 pt-4">
                        <p className="text-xs font-medium uppercase tracking-[0.04em] text-ink-500 mb-1.5">
                          About
                        </p>
                        <p className="text-sm text-ink-700 leading-relaxed">{profile.bio}</p>
                      </div>
                    )}

                    <div className="pt-1">
                      <Button variant="secondary" size="sm" onClick={() => setActiveTab('profile')}>
                        Update profile details
                      </Button>
                    </div>
                  </Card>

                  <Card className="lg:col-span-5 p-6 space-y-5">
                    <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-base font-semibold text-ink-900">Account Security</h2>
                        <p className="text-xs text-ink-500">Live session &amp; credential controls</p>
                      </div>
                    </div>

                    <ul className="space-y-3 text-sm">
                      <li className="flex items-center justify-between">
                        <span className="text-ink-600">Session cookie</span>
                        <Badge variant="brand">HttpOnly · SameSite</Badge>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-ink-600">CSRF protection</span>
                        <Badge variant="success">Enabled</Badge>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-ink-600">Password updated</span>
                        <span className="text-xs font-medium text-ink-900">
                          {formatDate(user.password_updated_at)}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-ink-600">Account ID</span>
                        <span className="font-mono text-[11px] text-ink-700 bg-slate-100 px-2 py-0.5 rounded">
                          {user.id.slice(0, 8)}…
                        </span>
                      </li>
                    </ul>

                    <div className="pt-1 flex flex-col gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        leftIcon={<KeyRound className="h-4 w-4" />}
                        onClick={() => setActiveTab('security')}
                      >
                        Manage password &amp; sessions
                      </Button>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <Card className="p-6 sm:p-8 max-w-3xl">
                <div className="border-b border-slate-100 pb-5 mb-6">
                  <h2 className="text-lg font-semibold text-ink-900">Profile Information</h2>
                  <p className="mt-1 text-sm text-ink-600">
                    Updates are strictly scoped to your authenticated account ({user.email}).
                  </p>
                </div>

                <form onSubmit={handleProfileSubmit} className="space-y-5" noValidate>
                  {profileStatus && (
                    <Alert variant={profileStatus.variant}>{profileStatus.message}</Alert>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input
                      label="Full name"
                      name="full_name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (profileFieldErrors.full_name) {
                          setProfileFieldErrors((prev) => ({ ...prev, full_name: '' }));
                        }
                      }}
                      error={profileFieldErrors.full_name}
                      required
                    />
                    <Input
                      label="Email address"
                      name="email"
                      value={user.email}
                      disabled
                      hint="Verified account email cannot be modified here."
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input
                      label="Organization"
                      name="organization"
                      placeholder="e.g., Northstar Labs"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      error={profileFieldErrors.organization}
                    />
                    <Input
                      label="Role / Title"
                      name="role_title"
                      placeholder="e.g., Software Engineer"
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      error={profileFieldErrors.role_title}
                    />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input
                      label="Location"
                      name="location"
                      placeholder="e.g., Bengaluru, India"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      error={profileFieldErrors.location}
                    />
                    <Input
                      label="Timezone"
                      name="timezone"
                      placeholder="e.g., Asia/Kolkata"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      error={profileFieldErrors.timezone}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-bio"
                      className="block text-sm font-medium text-ink-800"
                    >
                      Bio
                    </label>
                    <textarea
                      id="profile-bio"
                      name="bio"
                      rows={4}
                      maxLength={500}
                      placeholder="Add a brief summary about your role or team."
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 hover:border-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none"
                    />
                    <p className="text-xs text-ink-500 text-right">{bio.length} / 500</p>
                  </div>

                  <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                    <Button
                      type="submit"
                      isLoading={isSavingProfile}
                      loadingText="Saving changes…"
                      leftIcon={<Save className="h-4 w-4" />}
                    >
                      Save changes
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {activeTab === 'security' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7 p-6 sm:p-8">
                  <div className="border-b border-slate-100 pb-4 mb-5">
                    <h2 className="text-lg font-semibold text-ink-900">Change Password</h2>
                    <p className="mt-1 text-sm text-ink-600">
                      Updating your password keeps this session signed in and revokes all other sessions.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
                    {passwordStatus && (
                      <Alert variant={passwordStatus.variant}>{passwordStatus.message}</Alert>
                    )}

                    <PasswordInput
                      label="Current password"
                      name="current_password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (passwordErrors.current_password) {
                          setPasswordErrors((prev) => ({ ...prev, current_password: '' }));
                        }
                      }}
                      error={passwordErrors.current_password}
                      required
                    />

                    <PasswordInput
                      label="New password"
                      name="new_password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordErrors.new_password) {
                          setPasswordErrors((prev) => ({ ...prev, new_password: '' }));
                        }
                      }}
                      error={passwordErrors.new_password}
                      required
                    />

                    <PasswordStrengthMeter password={newPassword} />

                    <PasswordInput
                      label="Confirm new password"
                      name="confirm_password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordErrors.confirm_password) {
                          setPasswordErrors((prev) => ({ ...prev, confirm_password: '' }));
                        }
                      }}
                      error={passwordErrors.confirm_password}
                      required
                    />

                    <div className="pt-2">
                      <Button
                        type="submit"
                        isLoading={isChangingPassword}
                        loadingText="Updating password…"
                      >
                        Update password
                      </Button>
                    </div>
                  </form>
                </Card>

                <Card className="lg:col-span-5 p-6 space-y-5 h-fit">
                  <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-lg font-semibold text-ink-900">Active Sessions</h2>
                    <p className="mt-1 text-sm text-ink-600">
                      Sessions are persisted in PostgreSQL and cached in Redis using HttpOnly cookies.
                    </p>
                  </div>

                  {sessionStatus && (
                    <Alert variant={sessionStatus.variant}>{sessionStatus.message}</Alert>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink-900">Active sessions</span>
                      <Badge variant="brand">{activeSessionsCount}</Badge>
                    </div>
                    <p className="text-xs text-ink-500">
                      Last verified login: {formatDateTime(user.last_login)}
                    </p>
                    <p className="text-xs text-ink-500">
                      Protection: {security?.otp_protection || 'HMAC-SHA256 OTP + CSRF'}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <Button
                      variant="secondary"
                      fullWidth
                      isLoading={isRevokingSessions}
                      loadingText="Signing out others…"
                      onClick={() => void handleRevokeOtherSessions()}
                    >
                      Sign out all other sessions
                    </Button>
                    <Button
                      variant="danger"
                      fullWidth
                      isLoading={isLoggingOut}
                      loadingText="Signing out…"
                      onClick={() => void handleLogout()}
                    >
                      Sign out current session
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
