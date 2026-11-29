import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { GlobalSearch } from '@/components/global-search';
import { UserMenu } from '@/components/user-menu';
import { useAuth } from '@/lib/auth';
import { usePageMeta } from '@/lib/page';

/** Top bar: collapse button, breadcrumbs, search, fiscal year, user menu. */
export function TopBar() {
  const { meta, year, setYear } = useAuth();
  const { title, crumbs } = usePageMeta();

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-white px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />

      <Breadcrumb className="min-w-0 flex-1">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map((c) => (
            <Fragment key={c.label}>
              <BreadcrumbItem className="hidden lg:inline-flex">
                <BreadcrumbLink asChild><Link to={c.to}>{c.label}</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden lg:block" />
            </Fragment>
          ))}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate font-medium">{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="hidden sm:block">
        <GlobalSearch />
      </div>

      <Select value={year ? String(year) : undefined} onValueChange={(v) => setYear(Number(v))}>
        <SelectTrigger className="h-9 w-[132px] bg-white" aria-label="Fiscal year">
          <CalendarDays className="text-muted-foreground" />
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent align="end">
          {(meta?.fiscal_years ?? []).map((y) => (
            <SelectItem key={y} value={String(y)}>FY {y}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Separator orientation="vertical" className="data-[orientation=vertical]:h-5" />
      <UserMenu />
    </header>
  );
}
