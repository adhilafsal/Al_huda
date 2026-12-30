import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardList,
  Compass,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Settings,
  Shield,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getHomeRouteForRole, ROLE_LABELS } from '../../utils/rbac';
import { Badge } from '../ui';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}

const SIDEBAR_STORAGE_KEY = 'rqt_v1_sidebar_collapsed';

const studentNavLinks: NavItem[] = [
  { to: '/student', label: 'Journey', end: true, icon: Compass },
  { to: '/student/read-quran', label: 'Read Quran', icon: BookOpen },
  { to: '/student/log', label: 'Log Recitation', icon: PenLine },
  { to: '/student/profile', label: 'Profile', icon: User },
];

const adminNavLinks: NavItem[] = [
  { to: '/admin', label: 'Dashboard', end: true, icon: LayoutDashboard },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/groups', label: 'Groups', icon: FolderKanban },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/records', label: 'Records', icon: ClipboardList },
  { to: '/admin/competition', label: 'Competition', icon: Trophy },
];

const superAdminExtraLinks: NavItem[] = [{ to: '/admin/system', label: 'System', icon: Settings }];

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isAdminSpace = user?.role === 'admin' || user?.role === 'super_admin';
  const navLinks: NavItem[] = isAdminSpace
    ? user?.role === 'super_admin'
      ? [...adminNavLinks, ...superAdminExtraLinks]
      : adminNavLinks
    : studentNavLinks;

  const homeRoute = user ? getHomeRouteForRole(user.role) : '/login';

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close drawer & menu on Escape
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    setDrawerOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const roleBadgeVariant =
    user?.role === 'super_admin' ? 'violet' : user?.role === 'admin' ? 'gold' : 'emerald';

  const renderNavItems = (isCollapsed: boolean, onItemClick?: () => void) => (
    <ul className="space-y-1">
      {navLinks.map((link) => {
        const Icon = link.icon;
        return (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end={link.end}
              title={isCollapsed ? link.label : undefined}
              onClick={onItemClick}
              className={({ isActive }) =>
                [
                  'group relative flex items-center rounded-[11px] text-[13.5px] font-medium transition-all duration-150',
                  isCollapsed ? 'justify-center h-11 w-11 mx-auto' : 'gap-3 px-3.5 py-2.5 min-h-[42px]',
                  isActive
                    ? 'bg-primary-soft text-primary font-semibold shadow-[inset_0_0_0_1px_rgba(14,74,56,0.12)]'
                    : 'text-ink-secondary hover:bg-surface-hover hover:text-ink',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  {/* Gold active accent rail */}
                  {isActive && !isCollapsed && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gold"
                    />
                  )}
                  <Icon
                    className={[
                      'w-[18px] h-[18px] shrink-0 transition-transform duration-150',
                      isActive ? 'text-primary' : 'text-ink-muted group-hover:text-ink group-hover:scale-105',
                    ].join(' ')}
                    strokeWidth={isActive ? 2.2 : 1.9}
                  />
                  {!isCollapsed && <span className="truncate">{link.label}</span>}
                  {/* Floating tooltip pill when desktop sidebar is collapsed */}
                  {isCollapsed && (
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute left-[calc(100%+10px)] z-50 px-2.5 py-1.5 rounded-[8px] bg-[#0e3b2e] text-white text-xs font-medium whitespace-nowrap shadow-lg"
                    >
                      {link.label}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex overflow-x-clip">
      {/* Desktop Collapsible Sidebar (lg+) */}
      <aside
        aria-label="Primary sidebar navigation"
        className={[
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-surface border-r border-border z-30',
          'transition-[width] duration-200 ease-out',
          collapsed ? 'w-[76px]' : 'w-[248px]',
        ].join(' ')}
      >
        {/* Sidebar Brand Header */}
        <div
          className={[
            'h-16 flex items-center border-b border-border/80 shrink-0',
            collapsed ? 'justify-center px-2' : 'justify-between px-4',
          ].join(' ')}
        >
          <Link
            to={homeRoute}
            title="Tharteel — Quran Completion Campaign"
            className="flex items-center gap-2.5 min-w-0 group"
          >
            <img
              src="/images/tharteel-logo.jpg"
              alt="Tharteel — Quran Completion Campaign"
              className="w-9 h-9 rounded-[10px] object-cover border border-gold-border bg-[#fbf8f2] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
            />
            {!collapsed && (
              <div className="leading-tight min-w-0">
                <div className="text-[15px] font-bold tracking-[-0.02em] text-primary truncate">
                  Tharteel
                </div>
                <div className="text-[10px] font-medium text-ink-muted truncate">
                  {isAdminSpace ? 'Campaign Admin' : 'Quran Campaign'}
                </div>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              aria-expanded={!collapsed}
              title="Collapse sidebar"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-primary hover:bg-primary-soft transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {!collapsed && (
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted/85">
              {isAdminSpace ? 'Administration' : 'Menu'}
            </div>
          )}
          {renderNavItems(collapsed)}
        </nav>

        {/* Bottom Collapse Toggle (when collapsed) & User Summary */}
        <div className="border-t border-border/80 p-3 space-y-2 shrink-0">
          {collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              aria-expanded={!collapsed}
              title="Expand sidebar"
              className="w-11 h-9 mx-auto rounded-[9px] flex items-center justify-center text-ink-muted hover:text-primary hover:bg-primary-soft transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {user && !collapsed && (
            <div className="flex items-center gap-2.5 rounded-[12px] bg-surface-inset border border-border/70 px-3 py-2.5">
              <span className="w-8 h-8 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {user.avatarInitials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-ink truncate">{user.fullName}</div>
                <div className="text-[10.5px] text-ink-muted truncate">{ROLE_LABELS[user.role]}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                title="Sign out"
                className="w-7 h-7 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-accent-danger hover:bg-accent-danger-soft transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {user && collapsed && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="w-11 h-10 mx-auto rounded-[10px] flex items-center justify-center text-ink-muted hover:text-accent-danger hover:bg-accent-danger-soft transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Navigation Drawer (< lg) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-[#0e2a21]/45 backdrop-blur-[2px] animate-backdrop-enter"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] h-full bg-surface border-r border-border flex flex-col shadow-2xl animate-drawer-enter">
            <div className="h-16 px-4 flex items-center justify-between border-b border-border/80 shrink-0">
              <Link
                to={homeRoute}
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5 min-w-0"
              >
                <img
                  src="/images/tharteel-logo.jpg"
                  alt="Tharteel — Quran Completion Campaign"
                  className="w-9 h-9 rounded-[10px] object-cover border border-gold-border bg-[#fbf8f2] shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="text-[15px] font-bold tracking-[-0.02em] text-primary truncate">
                    Tharteel
                  </div>
                  <div className="text-[10px] font-medium text-ink-muted truncate">
                    Quran Completion Campaign
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Mobile navigation">
              <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-muted/85">
                {isAdminSpace ? 'Administration' : 'Menu'}
              </div>
              {renderNavItems(false, () => setDrawerOpen(false))}
            </nav>

            <div className="border-t border-border/80 p-3 space-y-2 shrink-0">
              {user && (
                <div className="flex items-center gap-2.5 rounded-[12px] bg-surface-inset border border-border/70 px-3 py-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {user.avatarInitials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-ink truncate">{user.fullName}</div>
                    <div className="text-[10.5px] text-ink-muted truncate">
                      @{user.username} · {ROLE_LABELS[user.role]}
                    </div>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full min-h-[42px] px-3.5 rounded-[10px] text-sm font-medium text-accent-danger hover:bg-accent-danger-soft flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Right Column: Top Utility Bar + Main Content + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-canvas/90 backdrop-blur-md border-b border-border/80">
          <div className="max-w-[1280px] mx-auto h-full px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-surface border border-border text-ink-secondary hover:text-primary hover:border-primary/40 transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <Link to={homeRoute} className="flex lg:hidden items-center gap-2 min-w-0">
                <img
                  src="/images/tharteel-logo.jpg"
                  alt="Tharteel"
                  className="w-8 h-8 rounded-[9px] object-cover border border-gold-border bg-[#fbf8f2] shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="text-sm font-bold text-primary truncate">Tharteel</div>
                  <div className="text-[10px] text-ink-muted hidden sm:block truncate">
                    Quran Completion Campaign
                  </div>
                </div>
              </Link>

              <div className="hidden lg:flex items-center gap-2 text-xs text-ink-muted min-w-0">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                <span className="font-medium text-ink-secondary truncate">
                  {isAdminSpace
                    ? 'Darul Hasanath · Campaign Administration'
                    : 'Tharteel · Quran Completion Campaign'}
                </span>
              </div>
            </div>

            {user && (
              <div className="relative shrink-0" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 min-h-[38px] rounded-full bg-surface border border-border shadow-[0_1px_2px_rgba(14,42,33,0.04)] hover:border-border-strong transition-all duration-150 cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-primary-soft text-primary text-[11px] font-bold flex items-center justify-center">
                    {user.avatarInitials}
                  </span>
                  <span className="text-xs font-semibold text-ink hidden sm:inline max-w-[120px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-[14px] bg-surface border border-border dropdown-shadow p-1.5 z-40 animate-dropdown-enter"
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

                    {(user.role === 'student' || user.role === 'super_admin') && (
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
                    )}

                    {user.role === 'super_admin' && (
                      <>
                        <Link
                          to="/student"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Student View</span>
                        </Link>
                        <Link
                          to="/admin/system/settings"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-[9px] text-xs font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5" />
                          <span>System Settings</span>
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
          </div>
        </header>

        <main className="flex-1 max-w-[1280px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 lg:py-8 min-w-0">
          <div key={location.pathname} className="animate-page-enter">
            {children}
          </div>
        </main>

        <footer className="border-t border-border/80 py-4 sm:py-5 px-3.5 sm:px-6 lg:px-8">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px] sm:text-xs text-ink-muted">
            <span className="font-medium text-ink-secondary">
              Tharteel — Quran Completion Campaign
            </span>
            <span>Darul Hasanath · Local Development Preview</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
