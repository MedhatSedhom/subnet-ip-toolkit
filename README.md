# Subnet & IP Toolkit

[![CI](https://github.com/MedhatSedhom/subnet-ip-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/MedhatSedhom/subnet-ip-toolkit/actions/workflows/ci.yml)
[![Deploy](https://github.com/MedhatSedhom/subnet-ip-toolkit/actions/workflows/deploy.yml/badge.svg)](https://github.com/MedhatSedhom/subnet-ip-toolkit/actions/workflows/deploy.yml)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Vite](https://img.shields.io/badge/Vite-8-646CFF)
![Tests](https://img.shields.io/badge/tests-77%20passing-success)
![License: MIT](https://img.shields.io/badge/License-MIT-blue)

### ▶ Live demo: **https://medhatsedhom.github.io/subnet-ip-toolkit/**

**In one sentence:** a network engineer's toolbox in the browser: IPv4 subnet calculator, VLSM/CIDR planner,
route summarization, IPv6 calculator and an offline IP lookup, written in React + TypeScript with no backend.

All the IP math is written from scratch in TypeScript (no IP libraries) and covered by unit tests.
Nothing you type leaves your browser: no tracking and no external API calls.

| Subnet calculator | VLSM planner |
|---|---|
| ![Subnet calculator](docs/subnet.png) | ![VLSM planner](docs/vlsm.png) |
| **Route summarization** | **IP lookup** |
| ![Route summarization](docs/summarize.png) | ![IP lookup](docs/lookup.png) |

## Tools

| Tool | What it does |
|---|---|
| **IPv4 subnet calculator** | Accepts `10.1.2.3/26`, `10.1.2.3 255.255.255.192` or a bare address. Shows network, mask, wildcard mask (for ACLs/OSPF), first/last host, broadcast, host count, class, hex/integer forms, reverse DNS zone and a binary view that marks the network/host boundary. Splits the network into equal smaller subnets. Handles `/31` point-to-point links (RFC 3021) and `/32`. |
| **VLSM / CIDR planner** | You list subnets and host counts (e.g. Staff 100, Guests 50, WAN link 2). It allocates the smallest block for each, biggest first so blocks stay aligned, shows a usage bar and the free blocks left, and exports the plan to CSV. Tells you clearly when the plan does not fit. |
| **Route summarization** | Paste networks, get (1) the exact aggregate that merges adjacent and overlapping routes without adding addresses and (2) the single summary route, with a warning showing how many extra addresses it would cover. |
| **IPv6 calculator** | Parses every valid IPv6 form (`::`, zone IDs, embedded IPv4 like `::ffff:192.0.2.1`), prints RFC 5952 compressed and full forms, prefix range, address count (BigInt), number of `/64` LANs, address type and `ip6.arpa` zone. |
| **IP lookup (offline)** | Classifies an IPv4/IPv6 address using the IANA special-purpose ranges (RFC 1918 private, RFC 6598 CGNAT, loopback, link-local, documentation, multicast…), shows other formats and the PTR record name, and checks which of **your own** networks contain it. Your list is saved only in your browser (localStorage). |

## Tech stack

- **React 19** with function components and hooks
- **TypeScript** in strict mode; IPv4 math on unsigned 32-bit numbers, IPv6 math on **BigInt**
- **Vite 8** for dev server and build
- **Vitest + React Testing Library** for 77 unit and UI tests
- **GitHub Actions**: CI (type check, tests, build) and automatic deploy to **GitHub Pages**
- Optional **Docker** image (nginx) for self-hosting

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React components<br/>(one per tool, tabs via URL hash)"] --> LIB
        subgraph LIB["src/lib · pure TypeScript, no UI code"]
            V4["ipv4.ts<br/>parse, masks, subnet info, split"]
            V6["ipv6.ts<br/>parse, compress, ranges"]
            VLSM["vlsm.ts<br/>allocation + free space"]
            SUM["summarize.ts<br/>route aggregation"]
            LOOK["lookup.ts<br/>IANA special ranges"]
        end
        UI --> LS[("localStorage<br/>your networks")]
    end
    GH["GitHub Actions"] -- "test + build + deploy" --> PAGES["GitHub Pages"]
```

The calculation code in `src/lib` has no React in it, so it is easy to test and could be reused in a CLI or a backend.

## Skills shown

- **Networking:** IPv4/IPv6 addressing, subnetting, CIDR, VLSM design, route summarization/supernetting,
  wildcard masks, special-purpose ranges (RFC 1918, 6598, 5737, 3849, 4193), reverse DNS zones, `/31` links.
- **Frontend engineering:** React + TypeScript, typed pure functions separated from UI, accessible forms
  (labels, `role="alert"` errors, keyboard focus), responsive layout, CSV export, URL-based navigation.
- **Algorithms:** bit manipulation, BigInt math, aligned block allocation, range-to-CIDR conversion, interval merging.
- **Quality and delivery:** 77 tests, strict type checking, CI pipeline, continuous deployment to GitHub Pages.

## Run it locally

Needs Node 22.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # run the tests
npm run build      # production build in dist/
```

With Docker:

```bash
docker build -t subnet-ip-toolkit .
docker run -p 8080:80 subnet-ip-toolkit   # http://localhost:8080
```

## Examples to try

- `172.16.5.4/30` in the calculator: a classic router-to-router link
- `10.10.0.0/24` … `10.10.3.0/24` in Route summary: becomes `10.10.0.0/22`
- `100.72.1.1` in IP lookup: carrier-grade NAT (RFC 6598), not a public address
- `2001:db8:1::/48` in IPv6: 65,536 `/64` subnets

## License

MIT, see [LICENSE](LICENSE).
