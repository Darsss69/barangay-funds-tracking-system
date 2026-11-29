import { createContext, useContext, useEffect, useState } from 'react';

/**
 * Lets each page tell the top bar its title and breadcrumbs:
 *   usePage('Barangay Hall Repair 2026', [{ label: 'Projects', to: '/projects' }])
 */
const PageContext = createContext({ meta: { title: '', crumbs: [] }, setMeta: () => {} });

export function PageProvider({ children }) {
  const [meta, setMeta] = useState({ title: '', crumbs: [] });
  return <PageContext.Provider value={{ meta, setMeta }}>{children}</PageContext.Provider>;
}

export function usePage(title, crumbs = []) {
  const { setMeta } = useContext(PageContext);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    setMeta({ title, crumbs: JSON.parse(key) });
    document.title = title ? `${title} · Barangay Funds` : 'Barangay Funds Tracking System';
  }, [title, key, setMeta]);
}

export function usePageMeta() {
  return useContext(PageContext).meta;
}
