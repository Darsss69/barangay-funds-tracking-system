import { Construction } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { usePage } from '@/lib/page';

/** Temporary page for screens that are built in a later phase. */
export default function Placeholder({ title, description, phase, crumbs }) {
  usePage(title, crumbs);
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState
          icon={Construction}
          title="This screen is being built"
          description={`It will be added in Phase ${phase} of the redesign. The navigation, sign-in, and layout around it are ready to test.`}
        />
      </Card>
    </>
  );
}
