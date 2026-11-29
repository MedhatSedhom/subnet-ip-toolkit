import { useState } from 'react';
import { parseCidr } from '../lib/ipv4';
import { planVlsm, type VlsmPlan } from '../lib/vlsm';
import { attempt, ErrorMessage } from './ResultGrid';

interface RowState {
  id: number;
  name: string;
  hosts: string;
}

const START: RowState[] = [
  { id: 1, name: 'Staff LAN', hosts: '100' },
  { id: 2, name: 'Guest Wi-Fi', hosts: '50' },
  { id: 3, name: 'Servers', hosts: '20' },
  { id: 4, name: 'Printers', hosts: '10' },
  { id: 5, name: 'Router link', hosts: '2' },
];

export function toCsv(plan: VlsmPlan): string {
  const header = 'Name,Hosts needed,Subnet,Mask,First host,Last host,Broadcast,Usable hosts';
  const lines = plan.allocations.map((a) =>
    [a.name.replace(/[",\n]/g, ' '), a.requestedHosts, a.cidr, a.mask, a.firstHost, a.lastHost, a.broadcast ?? '', a.usableHosts].join(','),
  );
  return [header, ...lines].join('\n');
}

export function VlsmPlanner() {
  const [base, setBase] = useState('192.168.0.0/23');
  const [rows, setRows] = useState<RowState[]>(START);
  const [nextId, setNextId] = useState(START.length + 1);

  const { value: plan, error } = attempt(() => {
    const requests = rows.map((r, i) => {
      const hosts = Number(r.hosts);
      const name = r.name.trim() || `Subnet ${i + 1}`;
      if (!Number.isInteger(hosts) || hosts < 1) throw new Error(`"${name}": hosts must be a whole number of at least 1`);
      return { name, hosts };
    });
    return planVlsm(parseCidr(base), requests);
  });

  const update = (id: number, field: 'name' | 'hosts', value: string) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  const download = () => {
    if (!plan) return;
    const url = URL.createObjectURL(new Blob([toCsv(plan)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vlsm-plan.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="vlsm-title">
      <h2 id="vlsm-title">VLSM / CIDR planner</h2>
      <p className="lead">
        List the subnets you need and how many hosts each one has. The planner gives each one the smallest block that
        fits, biggest first, so nothing overlaps and little space is wasted.
      </p>
      <label className="field">
        Address block to split
        <input value={base} onChange={(e) => setBase(e.target.value)} spellCheck={false} />
      </label>

      <table className="edit-table">
        <thead>
          <tr>
            <th>Subnet name</th>
            <th>Hosts needed</th>
            <th aria-label="Remove" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>
                <input aria-label={`Name ${i + 1}`} value={r.name} onChange={(e) => update(r.id, 'name', e.target.value)} />
              </td>
              <td>
                <input
                  aria-label={`Hosts ${i + 1}`}
                  value={r.hosts}
                  inputMode="numeric"
                  onChange={(e) => update(r.id, 'hosts', e.target.value)}
                />
              </td>
              <td>
                <button
                  type="button"
                  className="link danger"
                  onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                  disabled={rows.length === 1}
                  aria-label={`Remove ${r.name || `row ${i + 1}`}`}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        onClick={() => {
          setRows((rs) => [...rs, { id: nextId, name: '', hosts: '' }]);
          setNextId((n) => n + 1);
        }}
      >
        + Add subnet
      </button>

      <ErrorMessage error={error} />

      {plan && (
        <>
          <div className="plan-head">
            <h3>Plan for {plan.base}</h3>
            <button type="button" onClick={download}>
              Download CSV
            </button>
          </div>
          <UsageBar plan={plan} />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="num">Needed</th>
                  <th>Subnet</th>
                  <th>Mask</th>
                  <th>Host range</th>
                  <th>Broadcast</th>
                  <th className="num">Usable</th>
                </tr>
              </thead>
              <tbody>
                {plan.allocations.map((a) => (
                  <tr key={a.cidr}>
                    <td>{a.name}</td>
                    <td className="num">{a.requestedHosts}</td>
                    <td className="mono">{a.cidr}</td>
                    <td className="mono">{a.mask}</td>
                    <td className="mono">
                      {a.firstHost} – {a.lastHost}
                    </td>
                    <td className="mono">{a.broadcast ?? '—'}</td>
                    <td className="num">{a.usableHosts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">
            Free blocks left: {plan.free.length ? <span className="mono">{plan.free.join(', ')}</span> : 'none'}
          </p>
        </>
      )}
    </section>
  );
}

function UsageBar({ plan }: { plan: VlsmPlan }) {
  const percent = (plan.usedAddresses / plan.totalAddresses) * 100;
  return (
    <div className="usage">
      <div className="usage-bar" role="meter" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} aria-label="Address space used">
        <div className="usage-fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="muted small">
        {plan.usedAddresses.toLocaleString('en-US')} of {plan.totalAddresses.toLocaleString('en-US')} addresses allocated (
        {percent.toFixed(1)}%)
      </span>
    </div>
  );
}
