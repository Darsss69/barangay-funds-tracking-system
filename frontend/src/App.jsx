import { Route, Routes } from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import { RequireRole } from '@/components/require-role';
import { rolesFor } from '@/lib/nav';
import NotFound from '@/pages/NotFound';
import Placeholder from '@/pages/Placeholder';
import SignIn from '@/pages/SignIn';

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
        <Route index element={soon('Dashboard', 5, 'Totals, what is waiting for you, and recent activity.')} />

        <Route path="projects">
          <Route index element={soon('Projects', 4, 'Barangay projects and their budgets.')} />
          <Route path=":id" element={soon('Project', 4, null, [{ label: 'Projects', to: '/projects' }])} />
        </Route>
        <Route path="cash-advances">
          <Route index element={soon('Cash Advances', 4, 'Money assigned to accountable custodians.')} />
          <Route path=":id" element={soon('Cash advance', 4, null, [{ label: 'Cash Advances', to: '/cash-advances' }])} />
        </Route>
        <Route path="liquidations" element={soon('Liquidations', 4, 'Expenses and receipts recorded against cash advances.')} />
        <Route path="approvals" element={guard('/approvals', soon('Approvals', 4, 'Items waiting for your decision.'))} />

        <Route path="transactions" element={soon('Transactions', 4, 'Every release, expense, return, and collection.')} />
        <Route path="collections" element={guard('/collections', soon('Collections', 4, 'Income such as clearance fees.'))} />
        <Route path="reports/*" element={guard('/reports', soon('Reports', 5, 'Daily, monthly, and year-end reports.'))} />
        <Route path="archive/*" element={guard('/archive', soon('Archive', 5, 'Closed projects, read-only.'))} />

        <Route path="funds" element={guard('/funds', soon('Funds', 4, 'Annual appropriations by source.'))} />
        <Route path="users" element={guard('/users', soon('Users', 4, 'Accounts and roles.'))} />
        <Route path="audit-log" element={guard('/audit-log', soon('Audit Log', 5, 'Everything that happened, by whom and when.'))} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
