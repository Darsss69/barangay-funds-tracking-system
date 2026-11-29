import { Route, Routes } from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import { RequireRole } from '@/components/require-role';
import { rolesFor } from '@/lib/nav';
import Approvals from '@/pages/Approvals';
import AuditReview from '@/pages/cash-advances/AuditReview';
import CashAdvanceDetail from '@/pages/cash-advances/CashAdvanceDetail';
import CashAdvancesList from '@/pages/cash-advances/CashAdvancesList';
import Dashboard from '@/pages/Dashboard';
import ReturnChange from '@/pages/cash-advances/ReturnChange';
import Funds from '@/pages/Funds';
import NotFound from '@/pages/NotFound';
import Placeholder from '@/pages/Placeholder';
import ProjectDetail from '@/pages/projects/ProjectDetail';
import ProjectsList from '@/pages/projects/ProjectsList';
import { CustodianReport, DailyReport, MonthlyReport, ProjectReport, YearEndReport } from '@/pages/reports/ReportPages';
import ReportsHome from '@/pages/reports/ReportsHome';
import SignIn from '@/pages/SignIn';
import Transactions from '@/pages/Transactions';
import Users from '@/pages/Users';

/** Guard a page with the same roles as its sidebar item. */
const guard = (path, element) => <RequireRole roles={rolesFor(path)}>{element}</RequireRole>;

const soon = (title, phase, description, crumbs) => (
  <Placeholder title={title} phase={phase} description={description} crumbs={crumbs} />
);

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
        <Route path="archive/*" element={guard('/archive', soon('Archive', 5, 'Closed projects, read-only.'))} />

        <Route path="funds" element={guard('/funds', <Funds />)} />
        <Route path="users" element={guard('/users', <Users />)} />
        <Route path="audit-log" element={guard('/audit-log', soon('Audit Log', 5, 'Everything that happened, by whom and when.'))} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
