import { lookup } from './lookup';

describe('lookup', () => {
  it.each([
    ['10.20.30.40', 'Private', 'RFC 1918'],
    ['172.31.255.1', 'Private', 'RFC 1918'],
    ['172.32.0.1', 'Public', null],
    ['100.72.1.1', 'Private', 'RFC 6598'],
    ['127.0.0.1', 'Host', 'RFC 1122'],
    ['169.254.10.10', 'Link', 'RFC 3927'],
    ['198.51.100.23', 'Documentation', 'RFC 5737'],
    ['239.1.1.1', 'Multicast', 'RFC 5771'],
    ['255.255.255.255', 'Link', 'RFC 919'],
  ])('%s is %s (%s)', (ip, scope, rfc) => {
    const result = lookup(ip);
    expect(result.scope).toBe(scope);
    expect(result.rfc).toBe(rfc);
    expect(result.globallyRoutable).toBe(scope === 'Public');
  });

  it('gives other formats and the PTR name', () => {
    const result = lookup('192.0.2.10');
    expect(result.ptr).toBe('10.2.0.192.in-addr.arpa');
    expect(result.formats.find((f) => f.name === 'Integer')?.value).toBe('3221225994');
    expect(result.formats.find((f) => f.name === 'Hexadecimal')?.value).toBe('0xC000020A');
  });

  it('handles IPv6', () => {
    const result = lookup('fd00::1');
    expect(result.version).toBe(6);
    expect(result.scope).toBe('Private');
    expect(result.ptr).toMatch(/^1\.0\.0\.0\..*\.d\.f\.ip6\.arpa$/);
  });

  it('finds which of your own networks contain the address', () => {
    const own = ['10.0.0.0/8 # head office', '10.20.0.0/16', '192.168.0.0/16', 'fd00::/8', 'not a network'];
    expect(lookup('10.20.30.40', own).matches).toEqual(['10.0.0.0/8', '10.20.0.0/16']);
    expect(lookup('fd00::1', own).matches).toEqual(['fd00::/8']);
  });

  it('rejects text that is not an address', () => {
    expect(() => lookup('example.com')).toThrow(/not a valid/);
  });
});
