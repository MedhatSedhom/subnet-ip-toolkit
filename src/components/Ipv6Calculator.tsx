import { useState } from 'react';
import { describeIpv6 } from '../lib/ipv6';
import { attempt, ErrorMessage, ResultGrid } from './ResultGrid';

const EXAMPLES = ['2001:db8:abcd:12::99/64', '2001:db8:1::/48', 'fe80::1ff:fe23:4567:890a', 'fd12:3456:789a::/56'];

export function Ipv6Calculator() {
  const [input, setInput] = useState('2001:db8:abcd:12::99/64');
  const { value: info, error } = attempt(() => describeIpv6(input));
  return (
    <section aria-labelledby="ipv6-title">
      <h2 id="ipv6-title">IPv6 calculator</h2>
      <p className="lead">Expands and compresses addresses (RFC 5952) and works out the prefix range.</p>
      <label className="field">
        IPv6 address and prefix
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
        <ResultGrid
          rows={[
            { label: 'Compressed', value: info.address, mono: true },
            { label: 'Expanded', value: info.expanded, mono: true },
            { label: 'Type', value: info.type },
            { label: 'Network', value: info.cidr, mono: true },
            { label: 'First address', value: info.firstAddress, mono: true },
            { label: 'Last address', value: info.lastAddress, mono: true },
            { label: 'Addresses', value: `${info.totalPower} = ${BigInt(info.totalAddresses).toLocaleString('en-US')}` },
            { label: '/64 subnets inside', value: info.subnets64 === null ? null : BigInt(info.subnets64).toLocaleString('en-US') },
            { label: 'Reverse DNS zone', value: info.reverseZone, mono: true },
          ]}
        />
      )}
    </section>
  );
}
