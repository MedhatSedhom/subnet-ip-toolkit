import { parseNetworkList, summarize } from './summarize';

describe('summarize', () => {
  it('merges four adjacent /24 into one /22', () => {
    const result = summarize(parseNetworkList('172.16.0.0/24\n172.16.1.0/24\n172.16.2.0/24\n172.16.3.0/24'));
    expect(result.aggregated).toEqual(['172.16.0.0/22']);
    expect(result.supernet).toBe('172.16.0.0/22');
    expect(result.extraAddresses).toBe(0);
  });

  it('keeps gaps out of the exact aggregate but reports them for the supernet', () => {
    const result = summarize(parseNetworkList('10.1.0.0/24, 10.1.1.0/24, 10.1.3.0/24'));
    expect(result.aggregated).toEqual(['10.1.0.0/23', '10.1.3.0/24']);
    expect(result.supernet).toBe('10.1.0.0/22');
    expect(result.extraAddresses).toBe(256);
  });

  it('drops networks already covered by a bigger one', () => {
    const result = summarize(parseNetworkList('10.0.0.0/16\n10.0.5.0/24 # inside\n10.0.200.7'));
    expect(result.aggregated).toEqual(['10.0.0.0/16']);
    expect(result.inputCount).toBe(3);
  });

  it('points at the bad line', () => {
    expect(() => parseNetworkList('10.0.0.0/24\n10.0.0.300/24')).toThrow(/Line "10.0.0.300\/24"/);
  });
});
