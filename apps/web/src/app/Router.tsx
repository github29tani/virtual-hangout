import { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../components/layout/Toast.tsx';
import { ErrorBoundary } from '../components/layout/ErrorBoundary.tsx';
import { Skeleton } from '../components/layout/Skeleton.tsx';
import { TopNav } from '../components/navigation/TopNav.tsx';
import { useAuthStore } from '../stores/authStore.ts';

// Pages
import { Landing } from '../pages/Landing.tsx';
import { Login } from '../pages/Login.tsx';
import { Register } from '../pages/Register.tsx';
import { ForgotPassword } from '../pages/ForgotPassword.tsx';
import { ResetPassword } from '../pages/ResetPassword.tsx';
import { Dashboard } from '../pages/Dashboard.tsx';
import { NotFound } from '../pages/NotFound.tsx';
import { Privacy } from '../pages/Privacy.tsx';
import { Terms } from '../pages/Terms.tsx';
import { CommunityGuidelines } from '../pages/CommunityGuidelines.tsx';
import { Features } from '../pages/Features.tsx';
import { About } from '../pages/About.tsx';
import { Discover } from '../pages/Discover.tsx';
import { CreateRoom } from '../pages/CreateRoom.tsx';
import RoomPage from '../pages/RoomPage.tsx';
import { RoomSettings } from '../pages/RoomSettings.tsx';
import { JoinRoom } from '../pages/JoinRoom.tsx';
import { Rooms } from '../pages/Rooms.tsx';
import { Profile } from '../pages/Profile.tsx';
import { ProfileEdit } from '../pages/ProfileEdit.tsx';
import { Friends } from '../pages/Friends.tsx';
import { Messages } from '../pages/Messages.tsx';
import { Notifications } from '../pages/Notifications.tsx';
import { Settings } from '../pages/Settings.tsx';
import { Admin } from '../pages/Admin.tsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60, retry: 1 } },
});

function PageLoader() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-16 space-y-4">
      <Skeleton className="h-8 w-48 mb-6" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-4/6" />
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, hydrated } = useAuthStore();
  const location = useLocation();
  if (!hydrated) return <PageLoader />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
}

function HydrationGate({ children }: { children: React.ReactNode }) {
  const { hydrate, hydrated, user } = useAuthStore();
  useEffect(() => {
    if (!hydrated) void hydrate();
  }, [hydrate, hydrated]);
  useEffect(() => {
    const theme = user?.settings?.theme ?? 'dark';
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [user?.settings?.theme, hydrated]);
  return <>{children}</>;
}

export function AppRouter() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <HydrationGate>
            <ErrorBoundary>
              <TopNav />
              <main>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    {/* Public */}
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/features" element={<Features />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/community-guidelines" element={<CommunityGuidelines />} />
                    <Route path="/discover" element={<Discover />} />

                    {/* Invite / join by code */}
                    <Route path="/join/:code" element={<JoinRoom />} />

                    {/* Auth-required */}
                    <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />

                    {/* Rooms */}
                    <Route path="/rooms/create" element={<RequireAuth><CreateRoom /></RequireAuth>} />
                    <Route path="/rooms/:roomId/settings" element={<RequireAuth><RoomSettings /></RequireAuth>} />
                    <Route path="/rooms/:roomId" element={<RequireAuth><RoomPage /></RequireAuth>} />

                    {/* Social & account */}
                    <Route path="/profile/:username" element={<Profile />} />
                    <Route path="/profile/edit" element={<RequireAuth><ProfileEdit /></RequireAuth>} />
                    <Route path="/friends" element={<RequireAuth><Friends /></RequireAuth>} />
                    <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
                    <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
                    <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
                    <Route path="/rooms" element={<RequireAuth><Rooms /></RequireAuth>} />
                    <Route path="/admin/*" element={<RequireAuth><Admin /></RequireAuth>} />

                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
            </ErrorBoundary>
          </HydrationGate>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
