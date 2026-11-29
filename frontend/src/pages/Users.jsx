import { useEffect, useState } from 'react';
import { Loader2, MoreHorizontal, Pencil, Plus, Search, UserCheck, UserX, Users as UsersIcon } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { ErrorSummary } from '@/components/error-summary';
import { FormField } from '@/components/form-field';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { LoadError, TableMessage, TableSkeleton } from '@/components/table-states';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { initials } from '@/lib/format';
import { act, useApi, useForm } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { cn } from '@/lib/utils';

const ALL = 'all';

/** Admin manages accounts. There is no public sign-up; users are deactivated, never deleted. */
export default function Users() {
  usePage('Users');
  const { user: me, meta, refreshMeta } = useAuth();
  const [role, setRole] = useState(ALL);
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useApi('/users', { role: role === ALL ? undefined : role, q: q || undefined });
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const rows = data?.data;

  return (
    <>
      <PageHeader
        title="Users"
        description="Accounts and roles. Deactivated users cannot sign in, but their history is kept."
        actions={<Button onClick={() => setEditing({})}><Plus /> Add user</Button>}
      />
      <LoadError error={error} onRetry={reload} />
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap gap-2 border-b p-3">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className="pl-8" aria-label="Search users" />
          </div>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger className="w-48" aria-label="Role"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All roles</SelectItem>
              {Object.entries(meta?.roles ?? {}).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Position</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !rows ? <TableSkeleton cols={6} /> : !rows?.length ? (
              <TableMessage cols={6}><EmptyState icon={UsersIcon} title="No users match" description="Try another role or search." /></TableMessage>
            ) : rows.map((u) => (
              <TableRow key={u.id} className={cn('h-14', !u.is_active && 'text-muted-foreground')}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-8"><AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials(u.name)}</AvatarFallback></Avatar>
                    <span className="font-medium">{u.name}{u.id === me.id && <span className="font-normal text-muted-foreground"> (you)</span>}</span>
                  </div>
                </TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.role_label}</TableCell>
                <TableCell className="text-muted-foreground">{u.position_title}</TableCell>
                <TableCell><StatusBadge tone={u.is_active ? 'success' : 'neutral'} label={u.is_active ? 'Active' : 'Deactivated'} /></TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${u.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setEditing(u)}><Pencil /> Edit</DropdownMenuItem>
                      {u.id !== me.id && (
                        <DropdownMenuItem variant={u.is_active ? 'destructive' : 'default'} onSelect={() => setToggling(u)}>
                          {u.is_active ? <><UserX /> Deactivate</> : <><UserCheck /> Activate</>}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <UserDialog user={editing} roles={meta?.roles ?? {}} self={editing?.id === me.id} onOpenChange={(v) => !v && setEditing(null)} onSaved={() => { reload(); refreshMeta(); }} />
      <ConfirmDialog
        open={!!toggling}
        onOpenChange={(v) => !v && setToggling(null)}
        title={toggling?.is_active ? `Deactivate ${toggling?.name}?` : `Activate ${toggling?.name}?`}
        description={toggling?.is_active ? 'They are signed out immediately and cannot sign in. Their records and history stay.' : 'They will be able to sign in again.'}
        confirmLabel={toggling?.is_active ? 'Deactivate' : 'Activate'}
        destructive={toggling?.is_active}
        onConfirm={async () => {
          const u = toggling;
          await act(() => api.put(`/users/${u.id}`, { name: u.name, email: u.email, role: u.role, position_title: u.position_title, is_active: !u.is_active }), u.is_active ? 'User deactivated' : 'User activated');
          reload();
          refreshMeta();
        }}
      />
    </>
  );
}

function UserDialog({ user, roles, self, onOpenChange, onSaved }) {
  const f = useForm({});
  const isNew = user && !user.id;
  useEffect(() => {
    if (user) f.reset({ name: user.name ?? '', email: user.email ?? '', role: user.role ?? 'custodian', position_title: user.position_title ?? '', password: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function save(e) {
    e.preventDefault();
    const res = await f.submit((v) => (isNew ? api.post('/users', v) : api.put(`/users/${user.id}`, v)), { success: isNew ? 'User added' : 'User updated' });
    if (res) { onOpenChange(false); onSaved(); }
  }

  return (
    <Dialog open={!!user} onOpenChange={(v) => !f.busy && onOpenChange(v)}>
      <DialogContent>
        <form onSubmit={save} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{isNew ? 'Add user' : `Edit ${user?.name}`}</DialogTitle>
            <DialogDescription>{isNew ? 'Give the person their email and password. They also need access to that email for the sign-in code.' : 'Leave the password empty to keep the current one.'}</DialogDescription>
          </DialogHeader>
          <ErrorSummary errors={f.errors} shown={['name', 'email', 'role', 'position_title', 'password']} />
          <FormField label="Full name" htmlFor="u-name" required error={f.errors.name}>
            <Input id="u-name" value={f.values.name ?? ''} onChange={f.set('name')} aria-invalid={!!f.errors.name} />
          </FormField>
          <FormField label="Email" htmlFor="u-email" required error={f.errors.email}>
            <Input id="u-email" type="email" value={f.values.email ?? ''} onChange={f.set('email')} aria-invalid={!!f.errors.email} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Role" htmlFor="u-role" required error={f.errors.role} hint={self ? 'You cannot change your own role.' : undefined}>
              <Select value={f.values.role ?? ''} onValueChange={f.set('role')} disabled={self}>
                <SelectTrigger id="u-role" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(roles).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
            <FormField label="Position title" htmlFor="u-pos" error={f.errors.position_title}>
              <Input id="u-pos" value={f.values.position_title ?? ''} onChange={f.set('position_title')} placeholder="e.g. Barangay Kagawad" />
            </FormField>
          </div>
          <FormField label={isNew ? 'Password' : 'New password'} htmlFor="u-pw" required={isNew} error={f.errors.password} hint="At least 8 characters with letters and numbers.">
            <Input id="u-pw" type="password" autoComplete="new-password" value={f.values.password ?? ''} onChange={f.set('password')} aria-invalid={!!f.errors.password} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={f.busy}>Cancel</Button>
            <Button type="submit" disabled={f.busy}>{f.busy && <Loader2 className="animate-spin" />} {isNew ? 'Add user' : 'Save changes'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
