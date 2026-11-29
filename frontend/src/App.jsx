import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import { RequireRole } from '@/components/require-role';
import { rolesFor } from '@/lib/nav';
import NotFound from '@/pages/NotFound';
import SignIn from '@/pages/SignIn';

// Each page is downloaded only when it is first opened (keeps the first load small).
const Approvals = lazy(() => import('@/pages/Approvals'));
const Archive = lazy(() => import('@/pages/Archive'));
const AuditLog = lazy(() => import('@/pages/AuditLog'));
const AuditReview = lazy(() => import('@/pages/cash-advances/AuditReview'));
const CashAdvanceDetail = lazy(() => import('@/pages/cash-advances/CashAdvanceDetail'));
const CashAdvancesList = lazy(() => import('@/pages/cash-advances/CashAdvancesList'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const ReturnChange = lazy(() => import('@/pages/cash-advances/ReturnChange'));
const Funds = lazy(() => import('@/pages/Funds'));
const ProjectDetail = lazy(() => import('@/pages/projects/ProjectDetail'));
const ProjectsList = lazy(() => import('@/pages/projects/ProjectsList'));
const ReportsHome = lazy(() => import('@/pages/reports/ReportsHome'));
const Transactions = lazy(() => import('@/pages/Transactions'));
const Users = lazy(() => import('@/pages/Users'));
const report = (name) => lazy(() => import('@/pages/reports/ReportPages').then((m) => ({ default: m[name] })));
const DailyReport = report('DailyReport');
const MonthlyReport = report('MonthlyReport');
const YearEndReport = report('YearEndReport');
const ProjectReport = report('ProjectReport');
const CustodianReport = report('CustodianReport');

/** Guard a page with the same roles as its sidebar item. */
const guard = (path, element) => <RequireRole roles={rolesFor(path)}>{element}</RequireRole>;


export default function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignIn />} />

      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />

        <Route path="projects">
          <Route index element={<ProjectsList />} />
          <Route path=":id" element={<ProjectDetail />} />
        </Route>
        <Route path="cash-advances">
          <Route index element={<CashAdvancesList />} />
          <Route path=":id" element={<CashAdvanceDetail />} />
          <Route path=":id/return" element={<ReturnChange />} />
          <Route path=":id/audit" element={<AuditReview />} />
        </Route>
        <Route path="liquidations" element={<CashAdvancesList liquidations />} />
        <Route path="approvals" element={guard('/approvals', <Approvals />)} />

        <Route path="transactions" element={<Transactions />} />
        <Route path="collections" element={guard('/collections', <Transactions collectionsOnly />)} />
        <Route path="reports">
          <Route index element={guard('/reports', <ReportsHome />)} />
          <Route path="daily" element={guard('/reports', <DailyReport />)} />
          <Route path="monthly" element={guard('/reports', <MonthlyReport />)} />
          <Route path="year-end" element={guard('/reports', <YearEndReport />)} />
          <Route path="project/:id" element={guard('/reports', <ProjectReport />)} />
          <Route path="custodians" element={guard('/reports', <CustodianReport />)} />
        </Route>
        <Route path="archive">
          <Route index element={guard('/archive', <Archive />)} />
          <Route path=":id" element={guard('/archive', <ProjectDetail inArchive />)} />
        </Route>

        <Route path="funds" element={guard('/funds', <Funds />)} />
        <Route path="users" element={guard('/users', <Users />)} />
        <Route path="audit-log" element={guard('/audit-log', <AuditLog />)} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
