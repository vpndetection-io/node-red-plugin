# [<img src="https://s3.vpndetection.io/vpndetection-public/brand/mark.svg" alt="VPNDetection" height="28"/>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) VPNDetection Node-RED Node

[![npm](https://img.shields.io/npm/v/@vpndetection/node-red-vpndetection)](https://www.npmjs.com/package/@vpndetection/node-red-vpndetection)
[![license](https://img.shields.io/github/license/vpndetection-io/node-red-plugin)](LICENSE)

When a flow of yours answers a web page, it can find out what the person asking hides behind: a VPN, Tor, a proxy or a privacy relay. This is the official [VPNDetection](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) node for [Node-RED](https://nodered.org). An IP address goes in, the answer comes out, and a **switch** node does the rest.

![A flow that opens a gate, refuses Tor, and asks somebody on a VPN for a PIN](https://raw.githubusercontent.com/vpndetection-io/node-red-plugin/main/assets/flow.png)

## Getting Started

Open the menu, then **Manage palette** > **Install**, and search for `@vpndetection/node-red-vpndetection`. From a terminal it's this, in your Node-RED folder (usually `~/.node-red`), and a restart:

```bash
npm install @vpndetection/node-red-vpndetection
```

[Sign up](https://app.vpndetection.io/auth/signup?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) for a key. It's free, without a card, and enough for VPNs, Tor and privacy relays. Then drag an **ip lookup** node into a flow, open it, and add the key under **Key**.

You need Node-RED 4 or newer, on Node.js 22 or newer.

## Open the gate, or ask for a PIN

A sailing club has a page that opens the boathouse gate. A member who stands there with a phone doesn't come through Tor, so Tor is refused. A VPN is another matter, since some people have theirs on all day, so they get asked for the PIN on the keypad. That's the flow in the picture, and it's in the package: **Import** > **Examples**.

Its **switch** node decides with this expression:

```text
visitor.is_bogon ? 'ask' : visitor.is_relay ? 'open' : visitor.is_tor ? 'refuse' : visitor.is_vpn ? 'ask' : visitor.is_vpn = false ? 'open' : 'ask'
```

The relay comes before the rest because a lot of iPhones have iCloud Private Relay on, and those addresses can count as a VPN's or a server's too. The last `'ask'` is for an answer without the flag, which means that nobody checked. If no answer comes at all, the lookup sends nothing on, and the **catch** node asks for the PIN as well.

If nginx, a CDN or another proxy is in front of Node-RED, tell Node-RED about it before you rely on the gate. Until you do, `msg.req.ip` is the proxy's address, and the gate judges the proxy instead of the member. For a proxy on the same machine or your own network, put `httpServerOptions: { 'trust proxy': 'loopback, uniquelocal' }` in `settings.js`. If yours is elsewhere, as a CDN is, [name its addresses](https://docs.vpndetection.io/get-started/visitor-address?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) there.

You'd notice a proxy on your own network, because a private address says nothing about the visitor and everybody is asked for the PIN. You wouldn't notice one with a public address. It looks like any clean visitor, so the gate opens for everybody, Tor included.

## Nodes

| Node | What goes in | What comes out |
| --- | --- | --- |
| **ip lookup** | an address, or on a paid plan a list of them | with a free key, whether it's a VPN, Tor or a privacy relay, with the country and the network. [A paid plan](https://vpndetection.io/pricing?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) adds servers, the city and the VPN's name, and some add proxies |

It reads `msg.payload` and puts the answer there. If a later node still needs what was in it, set **Answer in** to something like `msg.visitor`:

```json
{
  "payload": "45.83.91.1",
  "visitor": {
    "ip": "45.83.91.1",
    "is_vpn": true,
    "is_tor": false,
    "is_relay": false,
    "location": { "country": "SE", "country_name": "Sweden" },
    "asn": { "asn": 9009, "name": "M247 Europe SRL" }
  }
}
```

There's more in it than that, and [the reference](https://docs.vpndetection.io/api?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin) has every field.

A list goes out as one request and comes back in the same order. An address that got no answer has an `error` in its place.

## Examples

**Import** > **Examples** has these:

- **Look up an address** has a VPN, an iPhone on Private Relay and a Tor node behind three buttons.
- **Open a gate by what the visitor comes through** is the one above.
- **Look up a list of addresses** asks about last night's sign-ups in one go, on a paid plan.

## When no answer comes

A lookup gets five seconds and one more try. If that fails too, or your [quota](https://docs.vpndetection.io/api/rate-limits?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin#past-your-quota) is used up, a **catch** node gets the error. Have one wherever somebody is waiting for a page, or they wait for nothing.

After three different lookups in a row without an answer nothing is asked for half a minute, so an outage doesn't hold everybody up. The same address over and over counts once, since it may be the only one the API can't answer. If the API says to wait, nothing is asked until then, for a minute at most.

Nodes with the same key keep an address's answer for an hour, so a visitor who comes back within it costs no lookup. At most ten lookups run at once, no more than five of them lists, and the rest wait in line.

## Where your key goes, and what else does

Node-RED keeps the key with your flow's credentials and leaves it out of what you export. If you don't want it on disk at all, write `${VPNDETECTION_API_KEY}` in the field and give Node-RED that environment variable.

The node sends the address and your key to `https://api.vpndetection.io`, and nothing else from the message.

## Working on the node

`bash scripts/e2e.sh` packs it, installs it in two releases of Node-RED in Docker, and runs the examples.

## Other Libraries

There are official VPNDetection client libraries available for many languages including PHP, Python, Go, Java, and Ruby. See our GitHub at https://github.com/vpndetection-io for more.

## About VPNDetection

VPN Detection API: Accurate anonymity detection identifying VPNs, residential proxies, hosting servers, Tor nodes, CDNs, relays and more.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.vpndetection.io/vpndetection-public/brand/logo-dark.svg"><img src="https://s3.vpndetection.io/vpndetection-public/brand/logo.svg" alt="VPNDetection" height="40"/></picture>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=node-red-plugin)

## License

This project is licensed under the [MIT License](LICENSE).
