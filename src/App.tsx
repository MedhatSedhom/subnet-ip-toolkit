import { useEffect, useState } from 'react';
import { IpLookup } from './components/IpLookup';
import { Ipv6Calculator } from './components/Ipv6Calculator';
import { RouteSummarizer } from './components/RouteSummarizer';
import { SubnetCalculator } from './components/SubnetCalculator';
import { VlsmPlanner } from './components/VlsmPlanner';

export const TOOLS = [
  { id: 'subnet', label: 'Subnet calculator', render: () => <SubnetCalculator /> },
  { id: 'vlsm', label: 'VLSM planner', render: () => <VlsmPlanner /> },
  { id: 'summarize', label: 'Route summary', render: () => <RouteSummarizer /> },
  { id: 'ipv6', label: 'IPv6', render: () => <Ipv6Calculator /> },
  { id: 'lookup', label: 'IP lookup', render: () => <IpLookup /> },
] as const;

type ToolId = (typeof TOOLS)[number]['id'];

function toolFromHash(): ToolId {
  const id = window.location.hash.replace('#', '');
  return (TOOLS.find((t) => t.id === id)?.id ?? 'subnet') as ToolId;
}

export default function App() {
  const [tool, setTool] = useState<ToolId>(toolFromHash);

  useEffect(() => {
    const onHash = () => setTool(toolFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const current = TOOLS.find((t) => t.id === tool)!;

  return (
    <div className="page">
      <header>
        <h1>Subnet &amp; IP Toolkit</h1>
        <p className="muted">Subnetting, VLSM, route summarization, IPv6 and address lookup. Runs fully in your browser.</p>
      </header>
      <nav className="tabs" aria-label="Tools">
        {TOOLS.map((t) => (
          <a key={t.id} href={`#${t.id}`} className={t.id === tool ? 'active' : undefined} aria-current={t.id === tool ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      <main className="card">{current.render()}</main>
      <footer className="muted small">
        Open source (MIT) · No tracking, no external API calls ·{' '}
        <a href="https://github.com/MedhatSedhom/subnet-ip-toolkit">Source on GitHub</a>
      </footer>
    </div>
  );
}
