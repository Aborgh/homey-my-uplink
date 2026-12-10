/**
 * Active myUplink alarms for one device.
 * Fires the "alarm-activated" trigger once per new alarm.
 * Known alarm IDs live in the device store, so an app restart doesn't re-trigger old alarms.
 */
export default class Alarms {
    constructor(device) {
        this.device = device;
        this.active = null;
    }

    async check() {
        const { device } = this;
        const systemId = device.getStoreValue('systemId');
        if (!systemId) return;

        const response = await device.oAuth2Client.getActiveAlarms(systemId);
        this.active = (response.notifications ?? []).filter(alarm => !alarm.deviceId || alarm.deviceId === device.deviceId);

        const known = device.getStoreValue('alarmIds');
        const ids = this.active.map(alarm => alarm.id);
        await device.setStoreValue('alarmIds', ids);

        // First check after install: remember what's already active without triggering.
        if (!known) return;

        for (const alarm of this.active.filter(alarm => !known.includes(alarm.id))) {
            device.log(`Alarm ${alarm.alarmNumber}: ${alarm.header}`);
            await device.homey.flow.getDeviceTriggerCard('alarm-activated')
                .trigger(device, {
                    header: alarm.header ?? '',
                    description: alarm.description ?? '',
                    alarm_number: Number(alarm.alarmNumber) || 0,
                })
                .catch(error => device.error('Failed to trigger alarm-activated:', error.message));
        }
    }

    // null until the first successful check
    isActive() {
        return this.active === null ? null : this.active.length > 0;
    }
}
