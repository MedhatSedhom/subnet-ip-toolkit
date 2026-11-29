import { blockSize, formatCidr, IpError, lastAddress, parseCidr, prefixToMask, type Cidr } from './ipv4';
import { rangeToCidrs } from './vlsm';

export interface SummaryResult {
  /** Exact aggregate: merges overlapping and adjacent networks without adding extra addresses. */
  aggregated: string[];
  /** One route that covers everything (may include addresses that were not in the input). */
  supernet: string;
  /** Addresses inside the supernet that were not in the input. */
  extraAddresses: number;
  inputCount: number;
}

/** Parses one network per line (blank lines and # comments ignored). */
export function parseNetworkList(text: string): Cidr[] {
  const lines = text
    .split(/[\n,]/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean);
  if (lines.length === 0) throw new IpError('Enter at least one network, one per line');
  return lines.map((line) => {
    try {
      return parseCidr(line.includes('/') || line.includes(' ') ? line : `${line}/32`);
    } catch (e) {
      throw new IpError(`Line "${line}": ${(e as Error).message}`);
    }
  });
}

/** Route summarization, the way a network engineer would do it before advertising routes. */
export function summarize(networks: Cidr[]): SummaryResult {
  if (networks.length === 0) throw new IpError('Enter at least one network');

  // 1. Exact aggregation: merge into ranges, then split ranges back into CIDR blocks.
  const ranges = networks
    .map((n) => [n.network, lastAddress(n)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  const aggregated = merged.flatMap(([s, e]) => rangeToCidrs(s, e)).map(formatCidr);

  // 2. Single supernet: longest prefix shared by the lowest and highest address.
  const low = merged[0][0];
  const high = merged[merged.length - 1][1];
  let prefix = 32;
  while (prefix > 0 && ((low & prefixToMask(prefix)) >>> 0) !== ((high & prefixToMask(prefix)) >>> 0)) prefix--;
  const supernet: Cidr = { network: (low & prefixToMask(prefix)) >>> 0, prefix };
  const covered = merged.reduce((sum, [s, e]) => sum + (e - s + 1), 0);

  return {
    aggregated,
    supernet: formatCidr(supernet),
    extraAddresses: blockSize(prefix) - covered,
    inputCount: networks.length,
  };
}
