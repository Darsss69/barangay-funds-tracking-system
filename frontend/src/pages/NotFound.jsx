import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/empty-state';
import { usePage } from '@/lib/page';

export default function NotFound() {
  usePage('Page not found');
  return (
    <Card>
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        description="The address may be mistyped, or the record may no longer exist."
        action={<Button asChild><Link to="/">Go to the dashboard</Link></Button>}
      />
    </Card>
  );
}
