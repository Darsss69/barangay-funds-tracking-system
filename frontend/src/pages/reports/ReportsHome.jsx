import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarRange, ChevronRight, FileBarChart, FolderKanban, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader } from '@/components/page-header';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';

const REPORTS = [
  { to: '/reports/daily', icon: CalendarDays, title: 'Daily cash report', text: 'Everything recorded on one day: collections, releases, expenses, and returns.' },
  { to: '/reports/monthly', icon: CalendarRange, title: 'Monthly report', text: 'Totals per day and per fund for a month, with every transaction listed.' },
  { to: '/reports/year-end', icon: FileBarChart, title: 'Year-end report', text: 'Each fund for the fiscal year: appropriation, committed, spent, returned, and what is left.' },
  { to: '/reports/custodians', icon: UserCheck, title: 'Custodian accountability', text: 'Cash still held by each custodian. Overdue liquidations are shown in red.' },
];

export default function ReportsHome() {
  usePage('Reports');
  const navigate = useNavigate();
  const open = useApi('/projects');
  const archived = useApi('/projects', { archived: 1 });
  const [projectId, setProjectId] = useState('');
  const projects = useMemo(
    () => [...(open.data?.data ?? []), ...(archived.data?.data ?? [])].filter((p) => !['draft', 'rejected', 'for_approval'].includes(p.status)),
    [open.data, archived.data],
  );

  return (
    <>
      <PageHeader title="Reports" description="Every report can be printed (with signature lines) or exported to CSV for Excel." />
      <div className="grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => (
          <Link key={r.to} to={r.to} className="group">
            <Card className="h-full flex-row items-start gap-4 px-5 py-5 transition-colors group-hover:border-primary/50">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary"><r.icon className="size-5" /></span>
              <div className="flex-1">
                <h2 className="font-semibold group-hover:text-primary">{r.title}</h2>
                <p className="text-sm text-muted-foreground">{r.text}</p>
              </div>
              <ChevronRight className="size-5 self-center text-muted-foreground" />
            </Card>
          </Link>
        ))}
        <Card className="flex-row items-start gap-4 px-5 py-5 md:col-span-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent text-primary"><FolderKanban className="size-5" /></span>
          <div className="flex-1">
            <h2 className="font-semibold">Project liquidation report</h2>
            <p className="mb-3 text-sm text-muted-foreground">The full record of one project: every cash advance, expense with its receipt number, and return of change. This is the final report when a project is closed.</p>
            <div className="flex flex-wrap gap-2">
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="w-96 max-w-full" aria-label="Project"><SelectValue placeholder="Choose a project" /></SelectTrigger>
                <SelectContent>
                  {projects.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.code} · {p.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button disabled={!projectId} onClick={() => navigate(`/reports/project/${projectId}`)}>Open report</Button>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
