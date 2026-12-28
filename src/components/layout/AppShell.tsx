import { BookOpen, ChevronDown, LogOut, Menu, Settings, Shield, User, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getHomeRouteForRole, ROLE_LABELS } from '../../utils/rbac';
import { Badge } from '../ui';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const studentNavLinks: NavItem[] = [
  { to: '/student', label: 'Journey', end: true },
  { to: '/student/read-quran', label: 'Read Quran' },
  { to: '/student/log', label: 'Log Recitation' },
  { to: '/student/profile', label: 'Profile' },
];

const adminNavLinks: NavItem[] = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/students', label: 'Students' },
  { to: '/admin/groups', label: 'Groups' },
  { to: '/admin/analytics', label: 'Analytics' },
  { to: '/admin/records', label: 'Records' },
  { to: '/admin/competition', label: 'Competition' },
];

const superAdminExtraLinks: NavItem[] = [{ to: '/admin/system', label: 'System' }];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isAdminSpace = user?.role === 'admin' || user?.role === 'super_admin';
  const navLinks: NavItem[] = isAdminSpace
    ? user?.role === 'super_admin'
      ? [...adminNavLinks, ...superAdminExtraLinks]
      : adminNavLinks
    : studentNavLinks;

  const homeRoute = user ? getHomeRouteForRole(user.role) : '/login';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const roleBadgeVariant =
    user?.role === 'super_admin' ? 'violet' : user?.role === 'admin' ? 'blue' : 'emerald';

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-md border-b border-border/80">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          <Link to={homeRoute} className="flex items-center gap-2.5 group shrink-0">
            <span className="w-8.5 h-8.5 rounded-[10px] bg-primary text-white flex items-center justify-center primary-shadow transition-transform duration-150 group-hover:scale-[1.03]">
              <BookOpen className="w-4.5 h-4.5" strokeWidth={2.2} />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-[-0.015em] text-ink">
                Ramadan Quran Tracker
              </div>
              <div className="text-[10px] font-medium text-ink-muted hidden sm:block">
                {isAdminSpace ? 'Darul Hasanath · Administration' : 'Darul Hasanath'}
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  [
                    'px-3.5 py-1.5 rounded-[9px] text-[13px] font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-surface text-primary border border-border shadow-[0_1px_2px_rgba(38,31,28,0.04)]'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-hover',
                  ].join(' ')
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            {user && (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-surface border border-border shadow-[0_1px_2px_rgba(38,31,28,0.03)] hover:border-border-strong transition-colors cursor-pointer"
                >
                  <span className="w-6.5 h-6.5 rounded-full bg-primary-soft text-primary text-[11px] font-bold flex items-center justify-center">
                    {user.avatarInitials}
                  </span>
                  <span className="text-xs font-medium text-ink hidden sm:inline">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-[14px] bg-surface border border-border card-shadow p-1.5 z-40"
                  >
                    <div className="px-3 py-2.5 border-b border-border/70 mb-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink truncate">
                          {user.fullName}
                        </span>
                        <Badge variant={roleBadgeVariant}>{ROLE_LABELS[user.role]}</Badge>
                      </div>
                      <p className="text-[11px] text-ink-muted mt-0.5 truncate">@{user.username}</p>
                    </div>

                    {user.role === 'student' || user.role === 'super_admin' ? (
                      <>
                        <Link
                          to="/student/records"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>My Records</span>
                        </Link>
                        <Link
                          to="/student/profile"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>Profile Settings</span>
                        </Link>
                      </>
                    ) : null}

                    {user.role === 'super_admin' && (
                      <>
                        <Link
                          to="/student"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Student View</span>
                        </Link>
                        <Link
                          to="/admin/system"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5" />
                          <span>System Configuration</span>
                        </Link>
                      </>
                    )}

                    {isAdminSpace && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Admin Dashboard</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-accent-danger hover:bg-accent-danger-soft transition-colors cursor-pointer mt-0.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-surface border border-border text-ink-secondary hover:text-ink cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-border bg-surface px-4 py-3 flex flex-col gap-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [
                    'px-3.5 py-2.5 rounded-[10px] text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:bg-surface-hover hover:text-ink',
                  ].join(' ')
                }
              >
                {link.label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-1 px-3.5 py-2.5 rounded-[10px] text-sm font-medium text-left text-accent-danger hover:bg-accent-danger-soft flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-[1040px] w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {children}
      </main>

      <footer className="border-t border-border/70 py-5 px-4 sm:px-6">
        <div className="max-w-[1040px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Ramadan Quran Tracker — Phase 2 Auth & Role-Based Access</span>
          <span>Simulated dev auth active • Replace with Supabase Auth for production</span>
        </div>
      </footer>
    </div>
  );
}
