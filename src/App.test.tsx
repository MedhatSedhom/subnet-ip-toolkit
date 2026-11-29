import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { toCsv } from './components/VlsmPlanner';
import { planVlsm } from './lib/vlsm';
import { parseCidr } from './lib/ipv4';

beforeEach(() => {
  window.location.hash = '';
  localStorage.clear();
});

it('calculates a subnet as you type', async () => {
  render(<App />);
  const input = screen.getByLabelText('Address and prefix');
  await userEvent.clear(input);
  await userEvent.type(input, '10.0.0.130/25');
  expect(screen.getByText('10.0.0.128/25')).toBeInTheDocument();
  expect(screen.getByText('10.0.0.255')).toBeInTheDocument();
  expect(screen.getByText('126')).toBeInTheDocument();
});

it('shows a clear error for a bad address', async () => {
  render(<App />);
  const input = screen.getByLabelText('Address and prefix');
  await userEvent.clear(input);
  await userEvent.type(input, '300.1.1.1/24');
  expect(screen.getByRole('alert')).toHaveTextContent('"300.1.1.1" is not a valid IPv4 address');
});

it('splits a network into smaller subnets', async () => {
  render(<App />);
  const input = screen.getByLabelText('Address and prefix');
  await userEvent.clear(input);
  await userEvent.type(input, '192.168.1.0/24');
  await userEvent.selectOptions(screen.getByLabelText('Into subnets of'), '26');
  const table = screen.getByRole('table');
  expect(within(table).getAllByRole('row')).toHaveLength(5);
  expect(within(table).getByText('192.168.1.192/26')).toBeInTheDocument();
});

it('switches tools with the tabs and plans VLSM subnets', async () => {
  render(<App />);
  await userEvent.click(screen.getByRole('link', { name: 'VLSM planner' }));
  expect(await screen.findByRole('heading', { name: 'VLSM / CIDR planner' })).toBeInTheDocument();
  expect(screen.getByText('192.168.0.0/25')).toBeInTheDocument();
  expect(screen.getByText('Staff LAN')).toBeInTheDocument();

  await userEvent.clear(screen.getByLabelText('Hosts 1'));
  await userEvent.type(screen.getByLabelText('Hosts 1'), '5000');
  expect(screen.getByRole('alert')).toHaveTextContent('bigger than 192.168.0.0/23');
});

it('looks up an address against your own networks without any network call', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  window.location.hash = '#lookup';
  render(<App />);
  expect(screen.getByText('Private')).toBeInTheDocument();
  expect(screen.getByText('10.0.0.0/8, 10.20.0.0/16')).toBeInTheDocument();
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('exports the plan as CSV', () => {
  const plan = planVlsm(parseCidr('10.0.0.0/24'), [{ name: 'Office, floor 2', hosts: 30 }]);
  expect(toCsv(plan).split('\n')).toEqual([
    'Name,Hosts needed,Subnet,Mask,First host,Last host,Broadcast,Usable hosts',
    'Office  floor 2,30,10.0.0.0/27,255.255.255.224,10.0.0.1,10.0.0.30,10.0.0.31,30',
  ]);
});
