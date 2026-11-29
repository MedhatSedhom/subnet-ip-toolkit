import {
  describeSubnet,
  formatIpv4,
  maskToPrefix,
  overlaps,
  parseCidr,
  parseIpv4,
  parseIpWithPrefix,
  prefixForHosts,
  prefixToMask,
  splitNetwork,
  formatCidr,
  toBinary,
} from './ipv4';

describe('parse and format', () => {
  it('round-trips addresses, including the top of the range', () => {
    for (const ip of ['0.0.0.0', '10.1.2.3', '192.168.255.1', '255.255.255.255']) {
      expect(formatIpv4(parseIpv4(ip))).toBe(ip);
    }
    expect(parseIpv4('255.255.255.255')).toBe(4294967295);
  });

  it.each(['256.1.1.1', '1.2.3', '1.2.3.4.5', '01.2.3.4', 'a.b.c.d', '', '1..2.3'])('rejects %s', (bad) => {
    expect(() => parseIpv4(bad)).toThrow();
  });

  it('accepts slash, dotted mask and space forms', () => {
    expect(parseIpWithPrefix('10.0.0.1/8').prefix).toBe(8);
    expect(parseIpWithPrefix('10.0.0.1 255.255.0.0').prefix).toBe(16);
    expect(parseIpWithPrefix('10.0.0.1/255.255.255.192').prefix).toBe(26);
    expect(parseIpWithPrefix('10.0.0.1').prefix).toBe(32);
  });
});

describe('masks', () => {
  it('converts prefixes to masks and back', () => {
    expect(formatIpv4(prefixToMask(0))).toBe('0.0.0.0');
    expect(formatIpv4(prefixToMask(20))).toBe('255.255.240.0');
    expect(formatIpv4(prefixToMask(32))).toBe('255.255.255.255');
    for (let p = 0; p <= 32; p++) expect(maskToPrefix(prefixToMask(p))).toBe(p);
  });

  it('rejects masks with gaps and bad prefixes', () => {
    expect(() => maskToPrefix(parseIpv4('255.0.255.0'))).toThrow(/not a valid subnet mask/);
    expect(() => prefixToMask(33)).toThrow();
  });
});

describe('describeSubnet', () => {
  it('works out a /26', () => {
    const s = describeSubnet('192.168.10.77/26');
    expect(s.network).toBe('192.168.10.64');
    expect(s.broadcast).toBe('192.168.10.127');
    expect(s.firstHost).toBe('192.168.10.65');
    expect(s.lastHost).toBe('192.168.10.126');
    expect(s.usableHosts).toBe(62);
    expect(s.mask).toBe('255.255.255.192');
    expect(s.wildcard).toBe('0.0.0.63');
    expect(s.addressClass).toBe('C');
    expect(s.reverseZone).toBe('10.168.192.in-addr.arpa');
  });

  it('handles /31 point-to-point links and /32 hosts', () => {
    const p2p = describeSubnet('10.0.0.0/31');
    expect(p2p.usableHosts).toBe(2);
    expect(p2p.broadcast).toBeNull();
    expect(p2p.firstHost).toBe('10.0.0.0');
    expect(p2p.lastHost).toBe('10.0.0.1');
    const host = describeSubnet('10.0.0.9/32');
    expect(host.usableHosts).toBe(1);
    expect(host.firstHost).toBe('10.0.0.9');
  });

  it('handles /0', () => {
    const all = describeSubnet('8.8.8.8/0');
    expect(all.network).toBe('0.0.0.0');
    expect(all.broadcast).toBe('255.255.255.255');
    expect(all.totalAddresses).toBe(4294967296);
  });

  it('marks the network/host boundary in binary', () => {
    expect(toBinary(parseIpv4('192.168.1.1'), 24)).toBe('11000000.10101000.00000001. 00000001');
    expect(toBinary(parseIpv4('10.0.0.0'), 12)).toBe('00001010.0000 0000.00000000.00000000');
  });
});

describe('splitting and sizing', () => {
  it('splits a /24 into four /26', () => {
    const { subnets, total } = splitNetwork(parseCidr('10.10.0.0/24'), 26);
    expect(total).toBe(4);
    expect(subnets.map(formatCidr)).toEqual(['10.10.0.0/26', '10.10.0.64/26', '10.10.0.128/26', '10.10.0.192/26']);
  });

  it('caps very large splits', () => {
    const { subnets, total } = splitNetwork(parseCidr('10.0.0.0/8'), 30, 100);
    expect(total).toBe(4194304);
    expect(subnets).toHaveLength(100);
  });

  it('finds the smallest prefix for a host count', () => {
    expect(prefixForHosts(1)).toBe(32);
    expect(prefixForHosts(2)).toBe(31);
    expect(prefixForHosts(3)).toBe(29);
    expect(prefixForHosts(62)).toBe(26);
    expect(prefixForHosts(63)).toBe(25);
    expect(prefixForHosts(500)).toBe(23);
  });

  it('detects overlap', () => {
    expect(overlaps(parseCidr('10.0.0.0/16'), parseCidr('10.0.5.0/24'))).toBe(true);
    expect(overlaps(parseCidr('10.0.0.0/24'), parseCidr('10.0.1.0/24'))).toBe(false);
  });
});
