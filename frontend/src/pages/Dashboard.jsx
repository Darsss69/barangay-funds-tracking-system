import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Banknote, HandCoins, ReceiptText, Undo2 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ActivityTimeline } from '@/components/activity-timeline';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { LoadError } from '@/components/table-states';
import { UsageBar } from '@/components/usage-bar';
import { WaitingBanner } from '@/components/waiting-banner';
import { useAuth } from '@/lib/auth';
import { initials, peso } from '@/lib/format';
import { useApi } from '@/lib/hooks';
import { usePage } from '@/lib/page';
import { cn } from '@/lib/utils';

const chartConfig = { expense: { label: 'Spent', color: 'var(--chart-1)' } };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const compact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 });

/** Role-aware home page. */
export default function Dashboard() {
  usePage('Dashboard');
  const { user, year, hasRole } = useAuth();
  const { data: d, error, reload } = useApi('/dashboard', { year });
  const isCustodian = hasRole('custodian');
  const k = d?.kpis;
  const firstName = user.name.replace(/^Hon\.\s*/, '').split(' ')[0];

  const chartData = (d?.monthly ?? []).map((m) => ({ month: MONTHS[Number(m.month.slice(5)) - 1], expense: Number(m.expense) }));
  const hasSpending = chartData.some((m) => m.expense > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${firstName}`}
        description={isCustodian
          ? `Your cash advances for FY ${year}: what you received, what you have liquidated, and what is still due.`
          : `Barangay funds for FY ${year} at a glance.`}
      />
      <LoadError error={error} onRetry={reload} />

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isCustodian ? (
          <>
            <StatCard label="My cash advances" value={k?.appropriation} loading={!d} icon={HandCoins} hint="Approved amounts" />
            <StatCard label="Received" value={k?.released} loading={!d} icon={Banknote} hint="Cash released to you" />
            <StatCard label="Liquidated" value={k?.liquidated} loading={!d} icon={ReceiptText} hint="Expenses with receipts" />
            <StatCard label="Still to account for" value={k?.outstanding} loading={!d} icon={Undo2} hint="Spend with receipts, or return" tone={Number(k?.outstanding) > 0 ? undefined : 'success'} />
          </>
        ) : (
          <>
            <StatCard label="Total appropriation" value={k?.appropriation} loading={!d} icon={Banknote} hint={`All funds, FY ${year}`} />
            <StatCard label="Released" value={k?.released} loading={!d} icon={HandCoins} hint={`${peso(k?.outstanding ?? 0)} still with custodians`} />
            <StatCard label="Liquidated" value={k?.liquidated} loading={!d} icon={ReceiptText} hint={`${peso(k?.spent_this_month ?? 0)} spent this month`} />
            <StatCard label="To be returned" value={k?.to_be_returned} loading={!d} icon={Undo2} hint={`${peso(k?.returned ?? 0)} returned so far`} />
          </>
        )}
      </div>

      {d && <WaitingBanner messages={d.waiting.messages} />}
      {k?.overdue_count > 0 && (
        <div className="flex items-center gap-2 text-sm text-danger">
          <AlertTriangle className="size-4" />
          {k.overdue_count} cash advance{k.overdue_count > 1 ? 's are' : ' is'} past the liquidation due date.
          <Link to="/cash-advances" className="font-medium underline">See cash advances</Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Monthly spending */}
        <Card className="gap-2 px-5 py-5">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-semibold">Spent per month</h2>
              <p className="text-sm text-muted-foreground">Expenses with receipts, FY {year}</p>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-primary"><Link to="/transactions?type=expense">Details <ArrowRight /></Link></Button>
          </div>
          {!d ? <Skeleton className="h-64 w-full" /> : hasSpending ? (
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} strokeDasharray="0" stroke="var(--border)" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => (v ? `₱${compact.format(v)}` : '0')} />
                <ChartTooltip
                  cursor={{ fill: 'var(--muted)' }}
                  content={<ChartTooltipContent formatter={(v) => <span className="tabular font-medium">{peso(v)}</span>} />}
                />
                <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          ) : (
            <EmptyState title="No spending recorded yet" description="Expenses appear here month by month once custodians liquidate their cash advances." />
          )}
        </Card>

        {/* Room left */}
        <Card className="gap-4 px-5 py-5">
          <div>
            <h2 className="font-semibold">{isCustodian ? 'My projects' : 'Budget left by fund'}</h2>
            <p className="text-sm text-muted-foreground">{isCustodian ? 'Projects you hold cash advances for' : 'Committed to projects vs. appropriation'}</p>
          </div>
          {!d ? <Skeleton className="h-56 w-full" /> : (
            <ul className="space-y-4">
              {(isCustodian ? d.projects : d.funds).map((x) => (
                <li key={x.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    {isCustodian
                      ? <Link to={`/projects/${x.id}`} className="truncate font-medium hover:text-primary">{x.name}</Link>
                      : <span className="truncate"><span className="font-medium">{x.code}</span> <span className="text-muted-foreground">{x.name}</span></span>}
                    <span className="tabular shrink-0 text-muted-foreground">
                      <span className="font-medium text-foreground">{peso(isCustodian ? x.remaining : x.available)}</span> left
                    </span>
                  </div>
                  <UsageBar
                    label={false}
                    used={isCustodian ? x.spent : x.committed}
                    limit={isCustodian ? x.budget : x.appropriation}
                  />
                </li>
              ))}
              {!(isCustodian ? d.projects : d.funds).length && <li className="text-sm text-muted-foreground">Nothing to show for FY {year}.</li>}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Custodians: used / limit */}
        {!isCustodian && (
          <Card className="gap-0 py-0">
            <CardHeader className="flex flex-row items-center justify-between border-b py-4">
              <div>
                <CardTitle className="text-base">Custodians holding cash</CardTitle>
                <p className="text-sm text-muted-foreground">Open cash advances: spent vs. received</p>
              </div>
              <Button variant="ghost" size="sm" asChild className="text-primary"><Link to="/cash-advances">All <ArrowRight /></Link></Button>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Custodian</TableHead>
                  <TableHead className="w-[40%]">Used / limit</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!d ? (
                  <TableRow><TableCell colSpan={3}><Skeleton className="h-16 w-full" /></TableCell></TableRow>
                ) : d.custodians.length ? d.custodians.map((c) => (
                  <TableRow key={c.id} className="h-14">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8"><AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials(c.name)}</AvatarFallback></Avatar>
                        <div className="leading-tight">
                          <p className="font-medium">{c.name}</p>
                          <p className={cn('text-xs', c.overdue ? 'text-danger' : 'text-muted-foreground')}>
                            {c.cash_advances} open{c.overdue ? ` · ${c.overdue} overdue` : ''}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><UsageBar used={c.spent} limit={c.released} /></TableCell>
                    <TableCell className="text-right"><Money value={c.balance} strong /></TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">No custodian is holding cash right now.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Recent activity */}
        <Card className={cn('gap-4 px-5 py-5', isCustodian && 'xl:col-span-2')}>
          <h2 className="font-semibold">Recent activity</h2>
          {!d ? <Skeleton className="h-56 w-full" /> : <ActivityTimeline logs={d.recent.data ?? d.recent} compact />}
        </Card>
      </div>

    </div>
  );
}
