# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 1.0.5 - 2026-12-30

### Fixes

- Run five lists at once at most. Ten on an API that hangs held up every other lookup of the key for a minute ([`5700c50`](https://github.com/vpndetection-io/node-red-plugin/commit/5700c50fb8473138025aefe6b054c777ebfab45f))
- Ask once more for a list that needs only one address from the API, and rest after three such lists without an answer. It took the outage for that address's own error ([`5700c50`](https://github.com/vpndetection-io/node-red-plugin/commit/5700c50fb8473138025aefe6b054c777ebfab45f))
- README: say that the same address asked about again and again never starts the rest ([`5700c50`](https://github.com/vpndetection-io/node-red-plugin/commit/5700c50fb8473138025aefe6b054c777ebfab45f))

## 1.0.4 - 2026-12-29

### Fixes

- Take vpndetection 6.5.1, which refuses a base URL that has an `@` past its host ([`dfa1b34`](https://github.com/vpndetection-io/node-red-plugin/commit/dfa1b343da95dc7027934161dd2d584857f38c4b))

## 1.0.3 - 2026-12-28

### Fixes

- Ask a list's second try for the addresses that got no answer alone. A list of more than 10,000 asked for all of them again ([`ec63717`](https://github.com/vpndetection-io/node-red-plugin/commit/ec637172c96e37f51038193164e4351ad2277fd3))
- Rest as long as the API last said, where it asked for a longer wait while the nodes were resting already ([`ec63717`](https://github.com/vpndetection-io/node-red-plugin/commit/ec637172c96e37f51038193164e4351ad2277fd3))
- Take vpndetection 6.5.0, whose answer says how a residential or mobile proxy address matched ([`ec63717`](https://github.com/vpndetection-io/node-red-plugin/commit/ec637172c96e37f51038193164e4351ad2277fd3))

## 1.0.2 - 2026-12-27

### Fixes

- Take vpndetection 6.4.2, which refuses an API address that carries a login, since it can't be sent ([`ee6eff0`](https://github.com/vpndetection-io/node-red-plugin/commit/ee6eff06abe5bdd579dcd9f67ebeb6d37be3da0a))

## 1.0.1 - 2026-12-27

### Fixes

- Fail a lookup in seconds when the API says to wait, and rest until it's back ([`b681931`](https://github.com/vpndetection-io/node-red-plugin/commit/b6819313a03a207f7e6d9742079d2723a87f5704))
- Hold no list of addresses either when the API says to wait, and count a list that got no answer ([`189b7ef`](https://github.com/vpndetection-io/node-red-plugin/commit/189b7ef0078f8111fe1100c18fdf04148c859299))
- Say in the example that opens a gate that it judges a proxy it wasn't told about, and may open for everybody ([`76696b8`](https://github.com/vpndetection-io/node-red-plugin/commit/76696b8eb7b9c83ef7009917ad6c1c4b86678efb))

## 1.0.0 - 2026-12-27

### Features

- Look up the IP address in a message and learn whether it's a VPN, Tor, a proxy or a privacy relay, with an example that opens a gate from a web page ([`42395ce`](https://github.com/vpndetection-io/node-red-plugin/commit/42395cebad7c249d57e888c1ad7f37f57e8259c2))
