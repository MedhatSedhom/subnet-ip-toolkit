import { compressIpv6, describeIpv6, expandIpv6, ipv6Type, parseIpv6 } from './ipv6';

describe('IPv6 parsing', () => {
  it.each([
    ['2001:db8::1', '2001:db8::1'],
    ['2001:0DB8:0000:0000:0000:0000:0000:0001', '2001:db8::1'],
    ['::', '::'],
    ['::1', '::1'],
    ['fe80::1%eth0', 'fe80::1'],
    ['[2001:db8::5]', '2001:db8::5'],
    ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
    ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'],
    ['::ffff:192.0.2.128', '::ffff:c000:280'],
    ['64:ff9b::198.51.100.7', '64:ff9b::c633:6407'],
  ])('%s compresses to %s', (input, expected) => {
    expect(compressIpv6(parseIpv6(input))).toBe(expected);
  });

  it.each(['2001:db8:::1', '1:2:3:4:5:6:7:8:9', '12345::', 'g::1', '1::2::3', '', '1:2:3:4:5:6:7'])(
    'rejects %s',
    (bad) => {
      expect(() => parseIpv6(bad)).toThrow();
    },
  );

  it('expands to the full form', () => {
    expect(expandIpv6(parseIpv6('2001:db8::1'))).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
  });
});

describe('IPv6 types', () => {
  it.each([
    ['::', 'Unspecified'],
    ['::1', 'Loopback'],
    ['fe80::abcd', 'Link-local'],
    ['fd12:3456::1', 'Unique local (private)'],
    ['ff02::1', 'Multicast'],
    ['2001:db8::1', 'Documentation'],
    ['2606:4700::1111', 'Global unicast'],
    ['::ffff:10.0.0.1', 'IPv4-mapped'],
  ])('%s is %s', (addr, type) => {
    expect(ipv6Type(parseIpv6(addr))).toBe(type);
  });
});

describe('describeIpv6', () => {
  it('describes a /64 LAN', () => {
    const info = describeIpv6('2001:db8:abcd:12::99/64');
    expect(info.network).toBe('2001:db8:abcd:12::');
    expect(info.firstAddress).toBe('2001:db8:abcd:12::');
    expect(info.lastAddress).toBe('2001:db8:abcd:12:ffff:ffff:ffff:ffff');
    expect(info.totalAddresses).toBe('18446744073709551616');
    expect(info.totalPower).toBe('2^64');
    expect(info.subnets64).toBe('1');
    expect(info.reverseZone).toBe('2.1.0.0.d.c.b.a.8.b.d.0.1.0.0.2.ip6.arpa');
  });

  it('counts /64 subnets in a /48 site', () => {
    expect(describeIpv6('2001:db8:1::/48').subnets64).toBe('65536');
  });

  it('treats a bare address as /128', () => {
    const info = describeIpv6('fe80::1');
    expect(info.prefix).toBe(128);
    expect(info.totalAddresses).toBe('1');
    expect(info.subnets64).toBeNull();
  });

  it('rejects bad prefixes', () => {
    expect(() => describeIpv6('2001:db8::/129')).toThrow();
    expect(() => describeIpv6('2001:db8::/abc')).toThrow();
  });
});
