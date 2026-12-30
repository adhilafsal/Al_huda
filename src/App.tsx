import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  RedirectIfAuthenticated,
  RequireRole,
  RoleHomeRedirect,
} from './components/auth';
import { AppShell } from './components/layout';
import { LoadingScreen } from './components/ui';
import { AppDataProvider } from './context/AppDataContext';
import { AuthProvider } from './context/AuthContext';
import { RecitationProvider } from './context/RecitationContext';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

// Route-based code splitting (Phase 6.9 performance optimization)
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const QuranReaderPage = lazy(() =>
  import('./modules/quran').then((m) => ({ default: m.QuranReaderPage })),
);
const RecitationLogPage = lazy(() =>
  import('./pages/RecitationLogPage').then((m) => ({ default: m.RecitationLogPage })),
);
const StudentRecordsPage = lazy(() =>
  import('./pages/StudentRecordsPage').then((m) => ({ default: m.StudentRecordsPage })),
);
const SurahsPage = lazy(() =>
  import('./pages/SurahsPage').then((m) => ({ default: m.SurahsPage })),
);
const BookmarksPage = lazy(() =>
  import('./pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage })),
);
const StudentAnalyticsPage = lazy(() =>
  import('./modules/progress').then((m) => ({ default: m.StudentAnalyticsPage })),
);
const StudentProfilePage = lazy(() =>
  import('./pages/StudentProfilePage').then((m) => ({ default: m.StudentProfilePage })),
);

const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminStudentsPage = lazy(() =>
  import('./modules/students').then((m) => ({ default: m.AdminStudentsPage })),
);
const AdminBulkImportPage = lazy(() =>
  import('./modules/students').then((m) => ({ default: m.AdminBulkImportPage })),
);
const AdminGroupsPage = lazy(() =>
  import('./modules/groups').then((m) => ({ default: m.AdminGroupsPage })),
);
const AdminAnalyticsPage = lazy(() =>
  import('./modules/progress').then((m) => ({ default: m.AdminAnalyticsPage })),
);
const AdminPosterGeneratorPage = lazy(() =>
  import('./modules/poster').then((m) => ({ default: m.AdminPosterGeneratorPage })),
);
const AdminAssistantPage = lazy(() =>
  import('./modules/assistant').then((m) => ({ default: m.AdminAssistantPage })),
);
const AdminCompetitionPage = lazy(() =>
  import('./modules/competition').then((m) => ({ default: m.AdminCompetitionPage })),
);
const AdminRecordsPage = lazy(() =>
  import('./pages/AdminRecordsPage').then((m) => ({ default: m.AdminRecordsPage })),
);
const AdminSystemPage = lazy(() =>
  import('./pages/AdminSystemPage').then((m) => ({ default: m.AdminSystemPage })),
);
const SystemSettingsPage = lazy(() =>
  import('./modules/system').then((m) => ({ default: m.SystemSettingsPage })),
);

function RouteFallback() {
  return <LoadingScreen label="Loading page…" />;
}

function LazyPage({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppDataProvider>
          <RecitationProvider>
            <Routes>
              {/* Public authentication routes */}
              <Route
                path="/login"
                element={
                  <RedirectIfAuthenticated>
                    <LoginPage />
                  </RedirectIfAuthenticated>
                }
              />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* Smart root redirect */}
              <Route path="/" element={<RoleHomeRedirect />} />

              {/* Student routes (Students + Super Admins) */}
              <Route
                path="/student"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <DashboardPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/read-quran"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <QuranReaderPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/log"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <RecitationLogPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/records"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <StudentRecordsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/surahs"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <SurahsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/bookmarks"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <BookmarksPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/analytics"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <StudentAnalyticsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/student/profile"
                element={
                  <RequireRole allowedRoles={['student', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <StudentProfilePage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />

              {/* Admin routes (Admins + Super Admins) */}
              <Route
                path="/admin"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminDashboardPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/students"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminStudentsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/students/import"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminBulkImportPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/groups"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminGroupsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminAnalyticsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/poster"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminPosterGeneratorPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/assistant"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminAssistantPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/competition"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminCompetitionPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/records"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminRecordsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/records/edit"
                element={
                  <RequireRole allowedRoles={['admin', 'super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <RecitationLogPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />

              {/* Super Admin ONLY routes */}
              <Route
                path="/admin/system"
                element={
                  <RequireRole allowedRoles={['super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <AdminSystemPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />
              <Route
                path="/admin/system/settings"
                element={
                  <RequireRole allowedRoles={['super_admin']}>
                    <AppShell>
                      <LazyPage>
                        <SystemSettingsPage />
                      </LazyPage>
                    </AppShell>
                  </RequireRole>
                }
              />

              {/* Legacy Phase 1 redirects preserved safely behind role checks */}
              <Route path="/log" element={<Navigate to="/student/log" replace />} />
              <Route path="/surahs" element={<Navigate to="/student/surahs" replace />} />
              <Route path="/bookmarks" element={<Navigate to="/student/bookmarks" replace />} />
              <Route path="/analytics" element={<Navigate to="/student/analytics" replace />} />
              <Route path="/competition" element={<Navigate to="/admin/competition" replace />} />

              {/* Fallback */}
              <Route
                path="*"
                element={
                  <AppShell>
                    <NotFoundPage />
                  </AppShell>
                }
              />
            </Routes>
          </RecitationProvider>
        </AppDataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
