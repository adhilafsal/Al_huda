import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  RedirectIfAuthenticated,
  RequireRole,
  RoleHomeRedirect,
} from './components/auth';
import { AppShell } from './components/layout';
import { AppDataProvider } from './context/AppDataContext';
import { AuthProvider } from './context/AuthContext';
import { RecitationProvider } from './context/RecitationContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminRecordsPage } from './pages/AdminRecordsPage';
import { AdminSystemPage } from './pages/AdminSystemPage';
import { AdminAnalyticsPage, StudentAnalyticsPage } from './modules/progress';
import { AdminCompetitionPage } from './modules/competition';
import { AdminGroupsPage } from './modules/groups';
import { AdminBulkImportPage, AdminStudentsPage } from './modules/students';
import { BookmarksPage } from './pages/BookmarksPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { QuranReaderPage } from './modules/quran';
import { NotFoundPage } from './pages/NotFoundPage';
import { RecitationLogPage } from './pages/RecitationLogPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { StudentRecordsPage } from './pages/StudentRecordsPage';
import { SurahsPage } from './pages/SurahsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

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
                    <DashboardPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/read-quran"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <QuranReaderPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/log"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <RecitationLogPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/records"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <StudentRecordsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/surahs"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <SurahsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/bookmarks"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <BookmarksPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/analytics"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <StudentAnalyticsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/student/profile"
              element={
                <RequireRole allowedRoles={['student', 'super_admin']}>
                  <AppShell>
                    <StudentProfilePage />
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
                    <AdminDashboardPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/students"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminStudentsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/students/import"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminBulkImportPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/groups"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminGroupsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminAnalyticsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/competition"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminCompetitionPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/records"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <AdminRecordsPage />
                  </AppShell>
                </RequireRole>
              }
            />
            <Route
              path="/admin/records/edit"
              element={
                <RequireRole allowedRoles={['admin', 'super_admin']}>
                  <AppShell>
                    <RecitationLogPage />
                  </AppShell>
                </RequireRole>
              }
            />

            {/* Super Admin ONLY route */}
            <Route
              path="/admin/system"
              element={
                <RequireRole allowedRoles={['super_admin']}>
                  <AppShell>
                    <AdminSystemPage />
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
