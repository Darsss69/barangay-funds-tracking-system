import {
  Archive, ArrowLeftRight, BarChart3, ClipboardCheck, FolderKanban, HandCoins, History,
  LayoutDashboard, Landmark, ReceiptText, Users, Wallet,
} from 'lucide-react';

/**
 * Sidebar navigation. `roles` lists who may see the item (and open the page).
 * The backend enforces the same rules; hiding items only keeps the screen tidy.
 */
const ALL = ['admin', 'punong_barangay', 'treasurer', 'custodian', 'auditor'];
const STAFF = ['admin', 'punong_barangay', 'treasurer', 'auditor'];

export const NAV = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard, roles: ALL }],
  },
  {
    label: 'Workflow',
    items: [
      { label: 'Projects', to: '/projects', icon: FolderKanban, roles: ALL },
      { label: 'Cash Advances', to: '/cash-advances', icon: HandCoins, roles: ALL },
      { label: 'Liquidations', to: '/liquidations', icon: ReceiptText, roles: ALL },
      { label: 'Approvals', to: '/approvals', icon: ClipboardCheck, roles: STAFF, badge: 'approvals' },
    ],
  },
  {
    label: 'Records',
    items: [
      { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight, roles: ALL },
      { label: 'Collections', to: '/collections', icon: Wallet, roles: STAFF },
      { label: 'Reports', to: '/reports', icon: BarChart3, roles: STAFF },
      { label: 'Archive', to: '/archive', icon: Archive, roles: STAFF },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Funds', to: '/funds', icon: Landmark, roles: STAFF },
      { label: 'Users', to: '/users', icon: Users, roles: ['admin'] },
      { label: 'Audit Log', to: '/audit-log', icon: History, roles: ['admin', 'punong_barangay', 'auditor'] },
    ],
  },
];

/** Groups with only the items this role may use (empty groups removed). */
export function navFor(role) {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length);
}

/** Roles allowed for a top-level path, e.g. rolesFor('/users') */
export function rolesFor(path) {
  for (const g of NAV) for (const i of g.items) if (i.to === path) return i.roles;
  return ALL;
}
