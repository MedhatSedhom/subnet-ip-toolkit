import { useEffect, useState } from 'react';
import { lookup } from '../lib/lookup';
import { attempt, ErrorMessage, ResultGrid } from './ResultGrid';

const STORAGE_KEY = 'subnet-ip-toolkit.networks';
const DEFAULT_NETWORKS = `# Your own networks, one per line (saved only in this browser)
10.0.0.0/8      # head office
10.20.0.0/16    # branch
192.168.50.0/24 # lab
fd00:1234::/32`;

export function IpLookup() {
  const [input, setInput] = useState('10.20.30.40');
  const [networks, setNetworks] = useState(() => localStorage.getItem(STORAGE_KEY) ?? DEFAULT_NETWORKS);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, networks);
  }, [networks]);

  const { value: result, error } = attempt(() => lookup(input, networks.split('\n')));

  return (
    <section aria-labelledby="lookup-title">
      <h2 id="lookup-title">IP lookup (offline)</h2>
      <p className="lead">
        Tells you what kind of address it is (private, public, CGNAT, documentation, multicast…) using the IANA
        special-purpose ranges built into the app, and which of your own networks it belongs to.{' '}
        <strong>Nothing is sent to any server.</strong>
      </p>
      <label className="field">
        IPv4 or IPv6 address
        <input value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off" />
      </label>
      <ErrorMessage error={error} />
      <div className="columns">
        <div>
          {result && (
            <>
              <div className={`scope scope-${result.scope.toLowerCase()}`}>
                <strong>{result.scope}</strong> · {result.label}
                {result.rfc && <span className="muted"> · {result.rfc}</span>}
              </div>
              <ResultGrid
                rows={[
                  { label: 'Version', value: `IPv${result.version}` },
                  { label: 'Routable on the internet', value: result.globallyRoutable ? 'Yes' : 'No' },
                  ...result.formats.map((f) => ({ label: f.name, value: f.value, mono: true })),
                  { label: 'PTR record name', value: result.ptr, mono: true },
                  {
                    label: 'In your networks',
                    value: result.matches.length ? result.matches.join(', ') : 'none',
                    mono: result.matches.length > 0,
                  },
                ]}
              />
            </>
          )}
        </div>
        <label className="field">
          Your networks
          <textarea rows={9} value={networks} onChange={(e) => setNetworks(e.target.value)} spellCheck={false} />
        </label>
      </div>
    </section>
  );
}
