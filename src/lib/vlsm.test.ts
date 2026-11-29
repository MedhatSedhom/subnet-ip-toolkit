import { formatCidr, parseCidr, parseIpv4 } from './ipv4';
import { planVlsm, rangeToCidrs } from './vlsm';

describe('planVlsm', () => {
  it('places the largest subnets first and lists the free space', () => {
    const plan = planVlsm(parseCidr('192.168.1.0/24'), [
      { name: 'Guests', hosts: 20 },
      { name: 'Staff', hosts: 100 },
      { name: 'Servers', hosts: 10 },
      { name: 'WAN link', hosts: 2 },
    ]);
    expect(plan.allocations.map((a) => [a.name, a.cidr])).toEqual([
      ['Staff', '192.168.1.0/25'],
      ['Guests', '192.168.1.128/27'],
      ['Servers', '192.168.1.160/28'],
      ['WAN link', '192.168.1.176/31'],
    ]);
    expect(plan.allocations[0].usableHosts).toBe(126);
    expect(plan.allocations[0].spare).toBe(26);
    expect(plan.allocations[3].broadcast).toBeNull();
    expect(plan.usedAddresses).toBe(128 + 32 + 16 + 2);
    expect(plan.free).toEqual(['192.168.1.178/31', '192.168.1.180/30', '192.168.1.184/29', '192.168.1.192/26']);
  });

  it('keeps request order for equal sizes', () => {
    const plan = planVlsm(parseCidr('10.0.0.0/24'), [
      { name: 'A', hosts: 50 },
      { name: 'B', hosts: 50 },
    ]);
    expect(plan.allocations.map((a) => a.cidr)).toEqual(['10.0.0.0/26', '10.0.0.64/26']);
  });

  it('explains when the plan does not fit', () => {
    expect(() =>
      planVlsm(parseCidr('10.0.0.0/26'), [
        { name: 'A', hosts: 30 },
        { name: 'B', hosts: 30 },
        { name: 'C', hosts: 30 },
      ]),
    ).toThrow(/Not enough space: "C"/);
    expect(() => planVlsm(parseCidr('10.0.0.0/28'), [{ name: 'Big', hosts: 100 }])).toThrow(/bigger than/);
  });
});

describe('rangeToCidrs', () => {
  it('covers an unaligned range with the fewest blocks', () => {
    const blocks = rangeToCidrs(parseIpv4('10.0.0.5'), parseIpv4('10.0.0.20')).map(formatCidr);
    expect(blocks).toEqual(['10.0.0.5/32', '10.0.0.6/31', '10.0.0.8/29', '10.0.0.16/30', '10.0.0.20/32']);
  });

  it('handles the whole address space', () => {
    expect(rangeToCidrs(0, 4294967295).map(formatCidr)).toEqual(['0.0.0.0/0']);
  });
});
