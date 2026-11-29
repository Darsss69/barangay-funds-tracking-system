import { Suspense, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { AppSidebar } from '@/components/app-sidebar';
import { TopBar } from '@/components/top-bar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PageProvider } from '@/lib/page';

/** Signed-in shell: sidebar on the left, top bar, page content. */
export default function AppLayout() {
  const { user, ready } = useAuth();
  const location = useLocation();
  const [badges, setBadges] = useState({});

  // Refresh the "Approvals" count whenever the user moves to another page.
  useEffect(() => {
    if (!user || user.role === 'custodian') return;
    api.get('/approvals').then((r) => setBadges({ approvals: r.total })).catch(() => {});
  }, [user, location.pathname]);

  if (!ready) return <FullPageLoader />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location }} />;

  return (
    <PageProvider>
      {/* Start collapsed to icons on narrower laptop screens */}
      <SidebarProvider defaultOpen={window.innerWidth >= 1200}>
        <AppSidebar badges={badges} />
        <SidebarInset className="min-w-0">
          <TopBar />
          <div className="app-content mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-6 lg:px-8">
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </PageProvider>
  );
}

export function FullPageLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
      <span className="mr-2 size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      Loading…
    </div>
  );
}

function PageLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
