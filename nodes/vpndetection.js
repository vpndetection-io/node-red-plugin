'use strict';

const { version } = require('../package.json');

// How many lookups one key makes at once. A Split node can send a thousand messages in the same moment.
const AT_ONCE = 10;
// A flow can be holding a visitor's page meanwhile, so a lookup gets this long, twice at most. A list takes longer.
const TIMEOUT_MS = 5_000;
const BATCH_TIMEOUT_MS = 30_000;
// However it goes, a lookup whose turn has come ends by then.
const LIMIT_MS = 12_000;
const BATCH_LIMIT_MS = 65_000;
const REST_AFTER = 3;
const REST_MS = 30_000;

module.exports = (RED) => {
    /** An API key, and the client that every lookup node with that key shares, its answers included. */
    function Service(config) {
        RED.nodes.createNode(this, config);
        const apiKey = (this.credentials?.apiKey ?? '').trim();
        const inTurn = gate(AT_ONCE);
        let client;
        /** Runs one lookup of a node's, `look` getting the client. */
        this.look = async (node, limitMs, look) => {
            if (apiKey === '') {
                throw new Error('no API key: set one in the node\'s VPNDetection key');
            }
            client ??= clientOf(apiKey, config.baseUrl);
            const shared = await client;
            return inTurn(() => within(limitMs, look(shared)), node);
        };
        /** Takes a node's own lookups out of the line. */
        this.leave = (node, err) => inTurn.leave(node, err);
        // A redeploy stops the lookups still in line, which would spend the quota for no one.
        this.on('close', () => inTurn.stop(new Error('the flow was stopped before this lookup')));
    }
    RED.nodes.registerType('vpndetection-config', Service, { credentials: { apiKey: { type: 'password' } } });

    register('vpndetection-ip', async (client, asked) => {
        if (!Array.isArray(asked)) {
            return (await client.lookup(textOf(asked))).raw;
        }
        const ips = asked.map((ip) => {
            try {
                return textOf(ip);
            } catch (err) {
                return err;
            }
        });
        const known = ips.filter((ip) => !(ip instanceof Error));
        const answers = await client.lookupBatch(known, { timeoutMs: BATCH_TIMEOUT_MS });
        const found = ips.map((ip) => (ip instanceof Error ? ip : answers.get(ip)));
        // One bad address leaves the rest their answers. Where the API answered none, that's the node's own failure, though
        // the SDK knows a private address by itself.
        const answered = found.filter((answer) => answer instanceof Error || !answer.isBogon);
        if (answered.length > 0 && answered.every((answer) => answer instanceof Error)
            && (answered.length === found.length || known.some((ip) => answers.get(ip) instanceof Error))) {
            throw known.map((ip) => answers.get(ip)).find((answer) => answer instanceof Error) ?? answered[0];
        }
        return found.map((answer, i) =>
            (answer instanceof Error ? { ip: asked[i], error: answer.message } : answer.raw));
    });

    function register(type, look) {
        RED.nodes.registerType(type, function Lookup(config) {
            RED.nodes.createNode(this, config);
            const service = RED.nodes.getNode(config.service);
            let pending = 0;
            let closed = false;
            this.on('close', () => {
                closed = true;
                service?.leave(this, new Error('the flow was stopped before this lookup'));
            });
            // After a redeploy the status is the new node's.
            const say = (status) => closed || this.status(status);
            this.on('input', async (msg, send, done) => {
                pending++;
                say({ fill: 'blue', shape: 'ring', text: 'looking up' });
                try {
                    if (!service) {
                        throw new Error('no VPNDetection key: choose or add one in the node');
                    }
                    const asked = await valueOf(this, config, msg);
                    const answer = await service.look(this, Array.isArray(asked) ? BATCH_LIMIT_MS : LIMIT_MS,
                        (client) => look(client, asked));
                    // A copy, since the client keeps the answer and a later node may change the message.
                    const target = config.target || 'payload';
                    if (RED.util.setMessageProperty(msg, target, RED.util.cloneMessage(answer), true) === false) {
                        throw new Error(`msg.${target} can't take the answer: something on the way to it is no object`);
                    }
                    pending--;
                    say(pending > 0 ? { fill: 'blue', shape: 'ring', text: 'looking up' } : {});
                    send(msg);
                    done();
                } catch (err) {
                    pending--;
                    say({ fill: 'red', shape: 'ring', text: err.message.slice(0, 60) });
                    done(err);
                }
            });
        });
    }

    function valueOf(node, config, msg) {
        return new Promise((resolve, reject) => {
            RED.util.evaluateNodeProperty(config.property || 'payload', config.propertyType || 'msg', node, msg,
                (err, value) => (err ? reject(err) : resolve(value)));
        });
    }
};

async function clientOf(apiKey, baseUrl) {
    // The SDK is an ES module, which Node-RED's own loader can't require in every release of Node.js it runs on.
    const { VPNDetection } = await import('vpndetection');
    const send = restingFetch();
    return new VPNDetection({
        apiKey: apiKey,
        ...(baseUrl ? { baseUrl: baseUrl } : {}),
        timeoutMs: TIMEOUT_MS,
        retries: 1,
        fetch: (input, init) => {
            const request = new Request(input, init);
            const sdk = request.headers.get('user-agent');
            request.headers.set('user-agent', `vpndetection-node-red/${version}${sdk === null ? '' : ` ${sdk}`}`);
            return send(request);
        },
    });
}

function textOf(value) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text === '') {
        throw new Error('the message holds no IP address where the node looks for one');
    }
    return text;
}

/** Lets `limit` tasks run at once, and the rest wait in line, until the node that sent them, or the key's own, closes. */
function gate(limit) {
    const waiting = [];
    let running = 0;
    let over = null;
    const inTurn = async (task, owner) => {
        if (over !== null) {
            throw over;
        }
        if (running < limit) {
            running++;
        } else {
            await new Promise((resolve, reject) => waiting.push({ owner: owner, go: resolve, leave: reject }));
        }
        try {
            return await task();
        } finally {
            const next = waiting.shift();
            if (next === undefined) {
                running--;
            } else {
                next.go();
            }
        }
    };
    inTurn.leave = (owner, err) => {
        const left = waiting.filter((one) => one.owner === owner);
        const others = waiting.filter((one) => one.owner !== owner);
        waiting.splice(0, waiting.length, ...others);
        left.forEach((one) => one.leave(err));
    };
    inTurn.stop = (err) => {
        over = err;
        waiting.splice(0).forEach((one) => one.leave(err));
    };
    return inTurn;
}

/** The SDK waits as long as the API's `Retry-After` says, or as a list that asked for the same address does. */
async function within(ms, answer) {
    let timer;
    const late = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no answer within ${ms / 1000} seconds`)), ms);
    });
    try {
        return await Promise.race([answer, late]);
    } finally {
        clearTimeout(timer);
    }
}

/** A fetch that rests for half a minute after three requests in a row failed, so an outage isn't waited out by each visitor. */
function restingFetch() {
    let failures = 0;
    let rested = 0;
    const failed = () => {
        failures++;
        if (failures >= REST_AFTER) {
            failures = 0;
            rested = Date.now() + REST_MS;
        }
    };
    return async (request) => {
        if (Date.now() < rested) {
            throw new Error('the last lookups got no answer, so none is made for half a minute');
        }
        let res;
        try {
            res = await fetch(request);
        } catch (err) {
            failed();
            throw err;
        }
        if (res.status >= 500) {
            failed();
        } else {
            failures = 0;
        }
        return res;
    };
}
