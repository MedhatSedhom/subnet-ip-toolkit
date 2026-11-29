/**
 * IPv4 helpers. Addresses are kept as unsigned 32-bit numbers (0 .. 2^32-1).
 * All bit operations end with `>>> 0` so JavaScript keeps them unsigned.
 */

export class IpError extends Error {}

export interface Cidr {
  /** Network address as a number (host bits cleared). */
  network: number;
  prefix: number;
}

const OCTET = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export function parseIpv4(text: string): number {
  const parts = text.trim().split('.');
  if (parts.length !== 4 || parts.some((p) => !OCTET.test(p))) {
    throw new IpError(`"${text.trim()}" is not a valid IPv4 address`);
  }
  return parts.reduce((acc, p) => ((acc << 8) | Number(p)) >>> 0, 0);
}

export function formatIpv4(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join('.');
}

export function isValidIpv4(text: string): boolean {
  try {
    parseIpv4(text);
    return true;
  } catch {
    return false;
  }
}

/** Mask with `prefix` leading ones. prefixToMask(24) = 255.255.255.0 */
export function prefixToMask(prefix: number): number {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new IpError(`Prefix must be between 0 and 32, got ${prefix}`);
  }
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

/** Converts a dotted mask to a prefix length, rejecting masks with gaps such as 255.0.255.0. */
export function maskToPrefix(mask: number): number {
  const inverted = ~mask >>> 0;
  // A valid mask inverted is 2^n - 1, so adding one gives a power of two.
  if ((inverted & (inverted + 1)) !== 0) {
    throw new IpError(`${formatIpv4(mask)} is not a valid subnet mask`);
  }
  return 32 - Math.log2(inverted + 1);
}

/** Number of addresses in a block of this prefix. */
export function blockSize(prefix: number): number {
  return 2 ** (32 - prefix);
}

/**
 * Accepts "10.1.2.3/24", "10.1.2.3 255.255.255.0", "10.1.2.3/255.255.255.0" or a bare address (/32).
 * Returns the address as typed plus its prefix.
 */
export function parseIpWithPrefix(text: string): { ip: number; prefix: number } {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) throw new IpError('Enter an IPv4 address, for example 192.168.1.10/24');
  const [addr, rest, extra] = cleaned.split(/[/ ]/);
  if (extra !== undefined) throw new IpError(`Could not read "${text.trim()}"`);
  const ip = parseIpv4(addr);
  if (rest === undefined || rest === '') return { ip, prefix: 32 };
  if (/^\d{1,2}$/.test(rest)) {
    const prefix = Number(rest);
    prefixToMask(prefix);
    return { ip, prefix };
  }
  return { ip, prefix: maskToPrefix(parseIpv4(rest)) };
}

export function parseCidr(text: string): Cidr {
  const { ip, prefix } = parseIpWithPrefix(text);
  return { network: (ip & prefixToMask(prefix)) >>> 0, prefix };
}

export function formatCidr(cidr: Cidr): string {
  return `${formatIpv4(cidr.network)}/${cidr.prefix}`;
}

export function lastAddress(cidr: Cidr): number {
  return (cidr.network + blockSize(cidr.prefix) - 1) >>> 0;
}

export function contains(cidr: Cidr, ip: number): boolean {
  return ((ip & prefixToMask(cidr.prefix)) >>> 0) === cidr.network;
}

export function overlaps(a: Cidr, b: Cidr): boolean {
  return a.network <= lastAddress(b) && b.network <= lastAddress(a);
}

export function toBinary(value: number, prefix?: number): string {
  const bits = value.toString(2).padStart(32, '0');
  const octets = [0, 8, 16, 24].map((i) => bits.slice(i, i + 8)).join('.');
  if (prefix === undefined) return octets;
  // Mark the network/host boundary with a space, counting the dots already in the string.
  const index = prefix + Math.floor(Math.min(prefix, 31) / 8);
  return `${octets.slice(0, index)} ${octets.slice(index)}`.trim();
}

export type Ipv4Class = 'A' | 'B' | 'C' | 'D (multicast)' | 'E (reserved)';

export function addressClass(ip: number): Ipv4Class {
  const first = ip >>> 24;
  if (first < 128) return 'A';
  if (first < 192) return 'B';
  if (first < 224) return 'C';
  if (first < 240) return 'D (multicast)';
  return 'E (reserved)';
}

export interface SubnetInfo {
  input: string;
  address: string;
  prefix: number;
  cidr: string;
  mask: string;
  wildcard: string;
  network: string;
  broadcast: string | null;
  firstHost: string;
  lastHost: string;
  totalAddresses: number;
  usableHosts: number;
  addressClass: Ipv4Class;
  binaryAddress: string;
  binaryMask: string;
  hexAddress: string;
  integerAddress: number;
  reverseZone: string;
}

/**
 * Full subnet details. /31 (RFC 3021 point-to-point links) has two usable hosts and no broadcast,
 * /32 is a single host.
 */
export function describeSubnet(text: string): SubnetInfo {
  const { ip, prefix } = parseIpWithPrefix(text);
  const mask = prefixToMask(prefix);
  const network = (ip & mask) >>> 0;
  const cidr: Cidr = { network, prefix };
  const last = lastAddress(cidr);
  const total = blockSize(prefix);

  let firstHost = network;
  let lastHost = last;
  let usable = total;
  let broadcast: string | null = formatIpv4(last);
  if (prefix <= 30) {
    firstHost = network + 1;
    lastHost = last - 1;
    usable = total - 2;
  } else {
    broadcast = null;
  }

  return {
    input: text.trim(),
    address: formatIpv4(ip),
    prefix,
    cidr: formatCidr(cidr),
    mask: formatIpv4(mask),
    wildcard: formatIpv4(~mask >>> 0),
    network: formatIpv4(network),
    broadcast,
    firstHost: formatIpv4(firstHost),
    lastHost: formatIpv4(lastHost),
    totalAddresses: total,
    usableHosts: usable,
    addressClass: addressClass(ip),
    binaryAddress: toBinary(ip, prefix),
    binaryMask: toBinary(mask, prefix),
    hexAddress: '0x' + ip.toString(16).toUpperCase().padStart(8, '0'),
    integerAddress: ip,
    reverseZone: reverseZone(network, prefix),
  };
}

/** in-addr.arpa zone for the subnet, using whole octets (classless zones need RFC 2317 delegation). */
export function reverseZone(network: number, prefix: number): string {
  const octets = formatIpv4(network).split('.');
  const keep = Math.max(1, Math.floor(prefix / 8));
  return `${octets.slice(0, Math.min(keep, 3)).reverse().join('.')}.in-addr.arpa`;
}

/** Splits a network into equal subnets of `newPrefix`. Limited to `limit` results. */
export function splitNetwork(cidr: Cidr, newPrefix: number, limit = 1024): { subnets: Cidr[]; total: number } {
  if (newPrefix < cidr.prefix || newPrefix > 32) {
    throw new IpError(`New prefix must be between /${cidr.prefix} and /32`);
  }
  const total = 2 ** (newPrefix - cidr.prefix);
  const size = blockSize(newPrefix);
  const subnets: Cidr[] = [];
  for (let i = 0; i < Math.min(total, limit); i++) {
    subnets.push({ network: (cidr.network + i * size) >>> 0, prefix: newPrefix });
  }
  return { subnets, total };
}

/** Smallest prefix whose block holds `hosts` usable addresses (network and broadcast excluded). */
export function prefixForHosts(hosts: number): number {
  if (!Number.isInteger(hosts) || hosts < 1) throw new IpError('Host count must be a whole number of at least 1');
  if (hosts === 1) return 32;
  if (hosts === 2) return 31;
  for (let prefix = 30; prefix >= 0; prefix--) {
    if (blockSize(prefix) - 2 >= hosts) return prefix;
  }
  throw new IpError(`${hosts} hosts do not fit in IPv4`);
}
