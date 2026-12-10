import assert from 'node:assert/strict';
import test from 'node:test';
import Alarms from '../lib/helpers/alarms.mjs';

// Minimal stand-in for a Homey device. `alarms` is what myUplink reports as active.
function fakeDevice() {
    const device = {
        deviceId: 'pump',
        alarms: [],
        triggered: [],
        store: { systemId: 'system' },
        oAuth2Client: { getActiveAlarms: async () => ({ notifications: device.alarms }) },
        homey: {
            flow: {
                getDeviceTriggerCard: () => ({ trigger: async (_device, tokens) => { device.triggered.push(tokens.alarm_number); } }),
            },
        },
        getStoreValue: (key) => device.store[key],
        setStoreValue: async (key, value) => { device.store[key] = value; },
        log() {},
        error() {},
    };
    return device;
}

test('triggers once per new alarm, not for alarms active at the first check', async () => {
    const device = fakeDevice();
    const alarms = new Alarms(device);
    assert.equal(alarms.isActive(), null);

    device.alarms = [{ id: 'a', alarmNumber: 1, deviceId: 'pump' }];
    await alarms.check();
    assert.deepEqual(device.triggered, []);
    assert.equal(alarms.isActive(), true);

    device.alarms.push(
        { id: 'b', alarmNumber: 2, deviceId: 'pump' },
        { id: 'c', alarmNumber: 3, deviceId: 'other-pump' },
    );
    await alarms.check();
    await alarms.check();
    assert.deepEqual(device.triggered, [2]);

    device.alarms = [];
    await alarms.check();
    assert.equal(alarms.isActive(), false);

    device.alarms = [{ id: 'a', alarmNumber: 1, deviceId: 'pump' }];
    await alarms.check();
    assert.deepEqual(device.triggered, [2, 1]);
});
