import { contains, formatIpv4, IpError, isValidIpv4, parseCidr, parseIpv4, toBinary } from './ipv4';
import { compressIpv6, expandIpv6, ipv6Type, isIpv6, parseIpv6 } from './ipv6';

/** Special-purpose IPv4 ranges from the IANA registry (RFC 6890 and friends). Built in, no network calls. */
const IPV4_RANGES: { cidr: string; label: string; scope: Scope; rfc: string }[] = [
  { cidr: '0.0.0.0/8', label: '"This network"', scope: 'Reserved', rfc: 'RFC 791' },
  { cidr: '10.0.0.0/8', label: 'Private network', scope: 'Private', rfc: 'RFC 1918' },
  { cidr: '100.64.0.0/10', label: 'Carrier-grade NAT (shared address space)', scope: 'Private', rfc: 'RFC 6598' },
  { cidr: '127.0.0.0/8', label: 'Loopback', scope: 'Host', rfc: 'RFC 1122' },
  { cidr: '169.254.0.0/16', label: 'Link-local (APIPA)', scope: 'Link', rfc: 'RFC 3927' },
  { cidr: '172.16.0.0/12', label: 'Private network', scope: 'Private', rfc: 'RFC 1918' },
  { cidr: '192.0.0.0/24', label: 'IETF protocol assignments', scope: 'Reserved', rfc: 'RFC 6890' },
  { cidr: '192.0.2.0/24', label: 'Documentation (TEST-NET-1)', scope: 'Documentation', rfc: 'RFC 5737' },
  { cidr: '192.88.99.0/24', label: '6to4 relay anycast (deprecated)', scope: 'Reserved', rfc: 'RFC 7526' },
  { cidr: '192.168.0.0/16', label: 'Private network', scope: 'Private', rfc: 'RFC 1918' },
  { cidr: '198.18.0.0/15', label: 'Benchmark testing', scope: 'Reserved', rfc: 'RFC 2544' },
  { cidr: '198.51.100.0/24', label: 'Documentation (TEST-NET-2)', scope: 'Documentation', rfc: 'RFC 5737' },
  { cidr: '203.0.113.0/24', label: 'Documentation (TEST-NET-3)', scope: 'Documentation', rfc: 'RFC 5737' },
  { cidr: '224.0.0.0/4', label: 'Multicast', scope: 'Multicast', rfc: 'RFC 5771' },
  { cidr: '240.0.0.0/4', label: 'Reserved for future use', scope: 'Reserved', rfc: 'RFC 1112' },
  { cidr: '255.255.255.255/32', label: 'Limited broadcast', scope: 'Link', rfc: 'RFC 919' },
];

export type Scope = 'Public' | 'Private' | 'Host' | 'Link' | 'Documentation' | 'Multicast' | 'Reserved';

export interface LookupResult {
  version: 4 | 6;
  normalized: string;
  scope: Scope;
  label: string;
  rfc: string | null;
  /** True when the address can be routed on the public internet. */
  globallyRoutable: boolean;
  formats: { name: string; value: string }[];
  ptr: string;
  /** Networks from the user's list that contain this address. */
  matches: string[];
}

export function lookup(text: string, ownNetworks: string[] = []): LookupResult {
  const input = text.trim();
  if (!input) throw new IpError('Enter an IPv4 or IPv6 address');
  if (isValidIpv4(input)) return lookupV4(parseIpv4(input), ownNetworks);
  if (isIpv6(input)) return lookupV6(parseIpv6(input), ownNetworks);
  throw new IpError(`"${input}" is not a valid IPv4 or IPv6 address`);
}

function lookupV4(ip: number, ownNetworks: string[]): LookupResult {
  // Ranges are sorted from wide to narrow where they nest, so pick the most specific match.
  const hits = IPV4_RANGES.filter((r) => contains(parseCidr(r.cidr), ip)).sort(
    (a, b) => parseCidr(b.cidr).prefix - parseCidr(a.cidr).prefix,
  );
  const hit = hits[0];
  const scope: Scope = hit?.scope ?? 'Public';
  return {
    version: 4,
    normalized: formatIpv4(ip),
    scope,
    label: hit ? `${hit.label} (${hit.cidr})` : 'Public address',
    rfc: hit?.rfc ?? null,
    globallyRoutable: !hit,
    formats: [
      { name: 'Dotted decimal', value: formatIpv4(ip) },
      { name: 'Binary', value: toBinary(ip) },
      { name: 'Hexadecimal', value: '0x' + ip.toString(16).toUpperCase().padStart(8, '0') },
      { name: 'Integer', value: String(ip) },
      { name: 'IPv4-mapped IPv6', value: `::ffff:${formatIpv4(ip)}` },
    ],
    ptr: `${formatIpv4(ip).split('.').reverse().join('.')}.in-addr.arpa`,
    matches: matchNetworks(ownNetworks, (cidr) => {
      if (cidr.includes(':')) return false;
      return contains(parseCidr(cidr), ip);
    }),
  };
}

function lookupV6(value: bigint, ownNetworks: string[]): LookupResult {
  const type = ipv6Type(value);
  const scopeByType: Record<string, Scope> = {
    Unspecified: 'Reserved',
    Loopback: 'Host',
    'IPv4-mapped': 'Reserved',
    Documentation: 'Documentation',
    'Unique local (private)': 'Private',
    'Link-local': 'Link',
    Multicast: 'Multicast',
    'Global unicast': 'Public',
    Reserved: 'Reserved',
  };
  const rfcByType: Record<string, string> = {
    Loopback: 'RFC 4291',
    'IPv4-mapped': 'RFC 4291',
    Documentation: 'RFC 3849',
    'Unique local (private)': 'RFC 4193',
    'Link-local': 'RFC 4291',
    Multicast: 'RFC 4291',
    'Global unicast': 'RFC 4291',
  };
  const expanded = expandIpv6(value);
  return {
    version: 6,
    normalized: compressIpv6(value),
    scope: scopeByType[type],
    label: type,
    rfc: rfcByType[type] ?? null,
    globallyRoutable: type === 'Global unicast',
    formats: [
      { name: 'Compressed', value: compressIpv6(value) },
      { name: 'Expanded', value: expanded },
      { name: 'Integer', value: value.toString() },
    ],
    ptr: `${expanded.replace(/:/g, '').split('').reverse().join('.')}.ip6.arpa`,
    matches: matchNetworks(ownNetworks, (cidr) => {
      if (!cidr.includes(':')) return false;
      const [addr, p] = cidr.split('/');
      const prefix = p === undefined ? 128 : Number(p);
      const mask = prefix === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n);
      return (parseIpv6(addr) & mask) === (value & mask);
    }),
  };
}

function matchNetworks(list: string[], test: (cidr: string) => boolean): string[] {
  return list
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean)
    .filter((cidr) => {
      try {
        return test(cidr);
      } catch {
        return false;
      }
    });
}
