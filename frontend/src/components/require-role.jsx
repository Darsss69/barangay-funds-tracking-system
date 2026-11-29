import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/empty-state';
import { useAuth } from '@/lib/auth';
import { usePage } from '@/lib/page';

/** Shows the page only to the listed roles (the API enforces the same rule). */
export function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) return <Forbidden />;
  return children;
}

export function Forbidden() {
  usePage('Not allowed');
  return (
    <Card>
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="Your role does not include this screen. If you think this is a mistake, ask the administrator."
        action={<Button asChild><Link to="/">Go to the dashboard</Link></Button>}
      />
    </Card>
  );
}
