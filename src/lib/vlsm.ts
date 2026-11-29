import { blockSize, formatCidr, formatIpv4, IpError, lastAddress, prefixForHosts, type Cidr } from './ipv4';

export interface SubnetRequest {
  name: string;
  hosts: number;
}

export interface Allocation {
  name: string;
  requestedHosts: number;
  cidr: string;
  prefix: number;
  mask: string;
  network: string;
  firstHost: string;
  lastHost: string;
  broadcast: string | null;
  usableHosts: number;
  /** Usable addresses not needed by the request. */
  spare: number;
}

export interface VlsmPlan {
  base: string;
  allocations: Allocation[];
  usedAddresses: number;
  totalAddresses: number;
  /** Free blocks left in the base network, as CIDR strings. */
  free: string[];
}

/**
 * Variable Length Subnet Masking: give each request the smallest block that fits, placing the
 * biggest requests first so every block stays aligned and no space is wasted between them.
 */
export function planVlsm(base: Cidr, requests: SubnetRequest[]): VlsmPlan {
  if (requests.length === 0) throw new IpError('Add at least one subnet');
  const sized = requests
    .map((r, index) => ({ ...r, index, prefix: prefixForHosts(r.hosts) }))
    .sort((a, b) => a.prefix - b.prefix || a.index - b.index);

  const end = lastAddress(base) + 1;
  let cursor = base.network;
  const allocations: Allocation[] = [];

  for (const r of sized) {
    if (r.prefix < base.prefix) {
      throw new IpError(`"${r.name}" needs a /${r.prefix}, which is bigger than ${formatCidr(base)}`);
    }
    const size = blockSize(r.prefix);
    // Largest-first means the cursor is always aligned already, but keep it safe for equal sizes.
    const start = Math.ceil(cursor / size) * size;
    if (start + size > end) {
      throw new IpError(
        `Not enough space: "${r.name}" (${r.hosts} hosts) does not fit in ${formatCidr(base)}. Try a bigger network.`,
      );
    }
    const cidr: Cidr = { network: start >>> 0, prefix: r.prefix };
    const last = lastAddress(cidr);
    const hasBroadcast = r.prefix <= 30;
    const usable = hasBroadcast ? size - 2 : size;
    allocations.push({
      name: r.name,
      requestedHosts: r.hosts,
      cidr: formatCidr(cidr),
      prefix: r.prefix,
      mask: formatIpv4(r.prefix === 0 ? 0 : (0xffffffff << (32 - r.prefix)) >>> 0),
      network: formatIpv4(cidr.network),
      firstHost: formatIpv4(hasBroadcast ? cidr.network + 1 : cidr.network),
      lastHost: formatIpv4(hasBroadcast ? last - 1 : last),
      broadcast: hasBroadcast ? formatIpv4(last) : null,
      usableHosts: usable,
      spare: usable - r.hosts,
    });
    cursor = start + size;
  }

  const used = allocations.reduce((sum, a) => sum + blockSize(a.prefix), 0);
  return {
    base: formatCidr(base),
    allocations,
    usedAddresses: used,
    totalAddresses: blockSize(base.prefix),
    free: rangeToCidrs(cursor, end - 1).map(formatCidr),
  };
}

/** Smallest list of CIDR blocks that exactly covers the inclusive range [start, end]. */
export function rangeToCidrs(start: number, end: number): Cidr[] {
  const result: Cidr[] = [];
  let current = start;
  while (current <= end) {
    // Largest block aligned at `current`...
    let prefix = current === 0 ? 0 : 32 - Math.min(32, trailingZeros(current));
    // ...that does not run past `end`.
    while (current + blockSize(prefix) - 1 > end) prefix++;
    result.push({ network: current >>> 0, prefix });
    current += blockSize(prefix);
  }
  return result;
}

function trailingZeros(value: number): number {
  let count = 0;
  while (count < 32 && (value & (2 ** count)) === 0) count++;
  return count;
}
