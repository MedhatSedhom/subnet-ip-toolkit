import { useState } from 'react';
import { describeSubnet, formatCidr, formatIpv4, lastAddress, parseCidr, splitNetwork } from '../lib/ipv4';
import { attempt, ErrorMessage, ResultGrid } from './ResultGrid';

const EXAMPLES = ['192.168.10.77/26', '10.0.0.1 255.255.240.0', '172.16.5.4/30', '10.1.1.0/31'];

export function SubnetCalculator() {
  const [input, setInput] = useState('192.168.10.77/26');
  const [splitPrefix, setSplitPrefix] = useState<number | null>(null);
  const { value: info, error } = attempt(() => describeSubnet(input));

  const split =
    info && splitPrefix !== null && splitPrefix >= info.prefix
      ? attempt(() => splitNetwork(parseCidr(info.cidr), splitPrefix, 256))
      : null;

  return (
    <section aria-labelledby="subnet-title">
      <h2 id="subnet-title">IPv4 subnet calculator</h2>
      <p className="lead">
        Type an address with a prefix (<code>/24</code>) or a mask (<code>255.255.255.0</code>).
      </p>
      <label className="field">
        Address and prefix
        <input value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} autoComplete="off" />
      </label>
      <div className="examples">
        Try:{' '}
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="link" onClick={() => setInput(ex)}>
            {ex}
          </button>
        ))}
      </div>
      <ErrorMessage error={error} />

      {info && (
        <>
          <div className="columns">
            <ResultGrid
              rows={[
                { label: 'Network', value: info.cidr, mono: true },
                { label: 'Subnet mask', value: info.mask, mono: true },
                { label: 'Wildcard mask', value: info.wildcard, mono: true, hint: 'Used in Cisco ACLs and OSPF' },
                { label: 'First usable host', value: info.firstHost, mono: true },
                { label: 'Last usable host', value: info.lastHost, mono: true },
                { label: 'Broadcast', value: info.broadcast ?? 'none (/31 or /32)', mono: true },
              ]}
            />
            <ResultGrid
              rows={[
                { label: 'Usable hosts', value: info.usableHosts.toLocaleString('en-US') },
                { label: 'Total addresses', value: info.totalAddresses.toLocaleString('en-US') },
                { label: 'Class', value: info.addressClass },
                { label: 'Hex', value: info.hexAddress, mono: true },
                { label: 'Integer', value: info.integerAddress, mono: true },
                { label: 'Reverse DNS zone', value: info.reverseZone, mono: true },
              ]}
            />
          </div>

          <h3>Binary</h3>
          <div className="binary" aria-label="Binary view">
            <div>
              <span className="muted">Address</span>
              <code>{info.binaryAddress}</code>
            </div>
            <div>
              <span className="muted">Mask</span>
              <code>{info.binaryMask}</code>
            </div>
            <p className="muted small">The space marks where the network bits end and the host bits start.</p>
          </div>

          <h3>Split this network</h3>
          <label className="field inline">
            Into subnets of
            <select
              value={splitPrefix ?? ''}
              onChange={(e) => setSplitPrefix(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">choose a size</option>
              {Array.from({ length: Math.min(32, info.prefix + 12) - info.prefix }, (_, i) => info.prefix + i + 1).map(
                (p) => (
                  <option key={p} value={p}>
                    /{p} ({(2 ** (p - info.prefix)).toLocaleString('en-US')} subnets)
                  </option>
                ),
              )}
            </select>
          </label>
          <ErrorMessage error={split?.error ?? null} />
          {split?.value && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Subnet</th>
                    <th>Range</th>
                  </tr>
                </thead>
                <tbody>
                  {split.value.subnets.map((s, i) => (
                    <tr key={s.network}>
                      <td>{i + 1}</td>
                      <td className="mono">{formatCidr(s)}</td>
                      <td className="mono">
                        {formatIpv4(s.network)} – {formatIpv4(lastAddress(s))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {split.value.total > split.value.subnets.length && (
                <p className="muted small">
                  Showing the first {split.value.subnets.length} of {split.value.total.toLocaleString('en-US')}.
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
