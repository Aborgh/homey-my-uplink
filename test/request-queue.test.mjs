import assert from 'node:assert/strict';
import test from 'node:test';
import RequestQueueHelper from '../lib/helpers/request-queue.mjs';

function fakeDevice(failures) {
    const device = {
        deviceId: 'pump',
        sent: 0,
        oAuth2Client: {
            setParameterValues: async () => {
                device.sent++;
                const status = failures.shift();
                if (status) throw Object.assign(new Error(`${status} Error`), { status });
            },
        },
        fetchAndSetDataPoints: async () => {},
        log() {},
        error() {},
    };
    return device;
}

function queueFor(device) {
    const queue = new RequestQueueHelper(device);
    queue.processingDelay = 0;
    queue.retryDelay = 0;
    return queue;
}

test('retries a write once after a 504', async () => {
    const device = fakeDevice([504]);
    await queueFor(device).queueParameterUpdate(47011, 2);
    assert.equal(device.sent, 2);
});

test('does not retry client errors', async () => {
    const device = fakeDevice([400]);
    await assert.rejects(queueFor(device).queueParameterUpdate(47011, 2), /400/);
    assert.equal(device.sent, 1);
});
