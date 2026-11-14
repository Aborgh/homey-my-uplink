import assert from 'node:assert/strict';
import test from 'node:test';
import FireplaceMode from '../lib/helpers/fireplace-mode.mjs';

const CAPABILITY = 'state_button.fireplace_mode';

// Minimal stand-in for a Homey device. `mode` is the heat pump's ventilation mode (3830).
function fakeDevice({ mode = 0, store = {} } = {}) {
    const device = {
        mode, writes: [], timers: [], capabilities: new Set(), values: {}, listeners: {}, store: { ...store },
        settings: { fireplace_mode_enabled: true, fireplace_mode_minutes: 20 },
        deviceId: 'device',
        homey: {
            setTimeout: (fn, ms) => { const timer = { fn, ms }; device.timers.push(timer); return timer; },
            clearTimeout: (timer) => { timer.cleared = true; },
            __: (key) => key,
        },
        oAuth2Client: { getDataPoints: async () => [{ parameterId: '3830', value: device.mode }] },
        getSetting: (key) => device.settings[key],
        hasCapability: (capability) => device.capabilities.has(capability),
        addCapability: async (capability) => device.capabilities.add(capability),
        removeCapability: async (capability) => device.capabilities.delete(capability),
        setCapabilityValue: async (capability, value) => { device.values[capability] = value; },
        registerCapabilityListener: (capability, fn) => { device.listeners[capability] = fn; },
        getStoreValue: (key) => device.store[key],
        setStoreValue: async (key, value) => { device.store[key] = value; },
        unsetStoreValue: async (key) => { delete device.store[key]; },
        setParameterValue: async (id, value) => { device.writes.push([id, value]); device.mode = value; },
        log() {},
        error() {},
    };
    return device;
}

async function runTimer(device) {
    const timer = device.timers.filter(timer => !timer.cleared).at(-1);
    timer.cleared = true;
    await timer.fn();
    return timer;
}

test('fireplace mode lowers the fan and restores the previous mode after the timer', async () => {
    const device = fakeDevice({ mode: 3 });
    await new FireplaceMode(device).init();

    await device.listeners[CAPABILITY](true);
    assert.deepEqual(device.writes, [[3830, 1]]);

    const timer = await runTimer(device);
    assert.equal(timer.ms, 20 * 60 * 1000);
    assert.deepEqual(device.writes.at(-1), [3830, 3]);
    assert.equal(device.values[CAPABILITY], false);
});

test('pressing fireplace mode twice keeps the original mode', async () => {
    const device = fakeDevice({ mode: 0 });
    await new FireplaceMode(device).init();

    await device.listeners[CAPABILITY](true);
    await device.listeners[CAPABILITY](true);
    await device.listeners[CAPABILITY](false);
    assert.deepEqual(device.writes.at(-1), [3830, 0]);
});

test('fireplace mode resumes after an app restart', async () => {
    const device = fakeDevice({ mode: 1, store: { fireplaceMode: { previousMode: 2, endsAt: Date.now() - 1000 } } });
    await new FireplaceMode(device).init();

    await runTimer(device);
    assert.deepEqual(device.writes, [[3830, 2]]);
});

test('a failed restore is retried', async () => {
    const device = fakeDevice({ mode: 4 });
    await new FireplaceMode(device).init();
    await device.listeners[CAPABILITY](true);

    device.setParameterValue = async () => { throw new Error('API down'); };
    await runTimer(device);
    assert.equal(device.timers.at(-1).ms, 60 * 1000);
    assert.ok(device.store.fireplaceMode);
});

test('turning the setting off restores the fan and hides the button', async () => {
    const device = fakeDevice({ mode: 0 });
    const fireplaceMode = new FireplaceMode(device);
    await fireplaceMode.init();
    await device.listeners[CAPABILITY](true);

    await fireplaceMode.applySetting(false);
    assert.deepEqual(device.writes.at(-1), [3830, 0]);
    assert.ok(!device.capabilities.has(CAPABILITY));
});
