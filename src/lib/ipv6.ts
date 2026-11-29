import { IpError, parseIpv4 } from './ipv4';

/** IPv6 helpers. Addresses are 128-bit BigInts. */

const MAX = (1n << 128n) - 1n;

export function parseIpv6(text: string): bigint {
  let s = text.trim().toLowerCase();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  const zone = s.indexOf('%');
  if (zone !== -1) s = s.slice(0, zone);
  const bad = () => new IpError(`"${text.trim()}" is not a valid IPv6 address`);
  if (!s || !/^[0-9a-f:.]+$/.test(s)) throw bad();

  // Embedded IPv4 at the end, e.g. ::ffff:192.0.2.1
  let tailGroups: number[] = [];
  const lastColon = s.lastIndexOf(':');
  if (s.includes('.')) {
    const v4 = s.slice(lastColon + 1);
    let n: number;
    try {
      n = parseIpv4(v4);
    } catch {
      throw bad();
    }
    tailGroups = [n >>> 16, n & 0xffff];
    s = s.slice(0, lastColon + 1);
    if (!s.endsWith('::')) s = s.slice(0, -1);
  }

  const doubleColon = s.split('::');
  if (doubleColon.length > 2) throw bad();
  const parseGroups = (part: string) => (part === '' ? [] : part.split(':'));
  const head = parseGroups(doubleColon[0]);
  const tail = doubleColon.length === 2 ? parseGroups(doubleColon[1]) : [];
  const groups = [...head, ...tail];
  if (groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) throw bad();

  const needed = 8 - tailGroups.length;
  let values: number[];
  if (doubleColon.length === 2) {
    const missing = needed - groups.length;
    if (missing < 1) throw bad();
    values = [...head.map(hex), ...Array(missing).fill(0), ...tail.map(hex)];
  } else {
    if (groups.length !== needed) throw bad();
    values = groups.map(hex);
  }
  values = [...values, ...tailGroups];
  return values.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n);
}

function hex(group: string): number {
  return parseInt(group, 16);
}

export function groups(value: bigint): number[] {
  return Array.from({ length: 8 }, (_, i) => Number((value >> BigInt((7 - i) * 16)) & 0xffffn));
}

/** Full form: 2001:0db8:0000:0000:0000:0000:0000:0001 */
export function expandIpv6(value: bigint): string {
  return groups(value)
    .map((g) => g.toString(16).padStart(4, '0'))
    .join(':');
}

/** RFC 5952 short form: lower case, no leading zeros, longest run of 2+ zero groups as "::". */
export function compressIpv6(value: bigint): string {
  const g = groups(value);
  let bestStart = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > bestLen) {
      bestStart = i;
      bestLen = j - i;
    }
    i = j;
  }
  const text = g.map((x) => x.toString(16));
  if (bestLen < 2) return text.join(':');
  const left = text.slice(0, bestStart).join(':');
  const right = text.slice(bestStart + bestLen).join(':');
  return `${left}::${right}`;
}

export function prefixMask(prefix: number): bigint {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
    throw new IpError(`IPv6 prefix must be between 0 and 128, got ${prefix}`);
  }
  return prefix === 0 ? 0n : (MAX << BigInt(128 - prefix)) & MAX;
}

export type Ipv6Type =
  | 'Unspecified'
  | 'Loopback'
  | 'IPv4-mapped'
  | 'Documentation'
  | 'Unique local (private)'
  | 'Link-local'
  | 'Multicast'
  | 'Global unicast'
  | 'Reserved';

export function ipv6Type(value: bigint): Ipv6Type {
  if (value === 0n) return 'Unspecified';
  if (value === 1n) return 'Loopback';
  if (value >> 32n === 0xffffn) return 'IPv4-mapped';
  if (value >> 96n === 0x20010db8n) return 'Documentation';
  const top = Number(value >> 112n);
  if ((top & 0xfe00) === 0xfc00) return 'Unique local (private)';
  if ((top & 0xffc0) === 0xfe80) return 'Link-local';
  if ((top & 0xff00) === 0xff00) return 'Multicast';
  if ((top & 0xe000) === 0x2000) return 'Global unicast';
  return 'Reserved';
}

export interface Ipv6Info {
  address: string;
  expanded: string;
  prefix: number;
  network: string;
  cidr: string;
  firstAddress: string;
  lastAddress: string;
  /** Exact count as a string, it can be far bigger than Number.MAX_SAFE_INTEGER. */
  totalAddresses: string;
  /** "2^64" style, easier to read for big blocks. */
  totalPower: string;
  /** How many /64 LAN subnets fit, when the prefix is /64 or shorter. */
  subnets64: string | null;
  type: Ipv6Type;
  reverseZone: string;
}

export function describeIpv6(text: string): Ipv6Info {
  const trimmed = text.trim();
  if (!trimmed) throw new IpError('Enter an IPv6 address, for example 2001:db8:abcd:12::1/64');
  const [addr, prefixText, extra] = trimmed.split('/');
  if (extra !== undefined) throw new IpError(`Could not read "${trimmed}"`);
  if (prefixText !== undefined && !/^\d{1,3}$/.test(prefixText)) {
    throw new IpError('Prefix must be a number between 0 and 128');
  }
  const prefix = prefixText === undefined ? 128 : Number(prefixText);
  const value = parseIpv6(addr);
  const mask = prefixMask(prefix);
  const network = value & mask;
  const last = network | (~mask & MAX);
  const hostBits = 128 - prefix;
  return {
    address: compressIpv6(value),
    expanded: expandIpv6(value),
    prefix,
    network: compressIpv6(network),
    cidr: `${compressIpv6(network)}/${prefix}`,
    firstAddress: compressIpv6(network),
    lastAddress: compressIpv6(last),
    totalAddresses: (1n << BigInt(hostBits)).toString(),
    totalPower: `2^${hostBits}`,
    subnets64: prefix <= 64 ? (1n << BigInt(64 - prefix)).toString() : null,
    type: ipv6Type(value),
    reverseZone: reverseZone6(network, prefix),
  };
}

/** ip6.arpa zone: one hex digit per label, only whole nibbles of the prefix. */
export function reverseZone6(network: bigint, prefix: number): string {
  const nibbles = expandIpv6(network).replace(/:/g, '').split('');
  const keep = Math.floor(prefix / 4);
  const labels = nibbles.slice(0, keep).reverse();
  return labels.length ? `${labels.join('.')}.ip6.arpa` : 'ip6.arpa';
}

export function isIpv6(text: string): boolean {
  try {
    parseIpv6(text);
    return true;
  } catch {
    return false;
  }
}
