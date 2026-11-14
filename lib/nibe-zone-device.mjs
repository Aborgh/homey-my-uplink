import NibeDevice from './nibe-device.mjs';

/**
 * S-series room control. S-series controllers accept room setpoint writes through
 * /points without applying them, so the room temperature and setpoint use the zone API.
 */
export default class NibeZoneDevice extends NibeDevice {
    async readValues() {
        const values = await super.readValues();
        const zones = await this.oAuth2Client.getSmartHomeZones(this.deviceId).catch(error => {
            this.error('Failed to read zones:', error.message);
            return [];
        });

        // ponytail: first controllable zone only; add a zone setting when multi-zone users need it.
        const zone = zones.find(zone => !zone.commandOnly);
        this.zoneId = zone?.zoneId;

        const setpoint = zone?.setpointHeat ?? zone?.setpoint;
        if (typeof setpoint === 'number') values['target_temperature.room'] = setpoint;
        if (typeof zone?.temperature === 'number') values['measure_temperature.room'] = zone.temperature;
        return values;
    }

    async setValue(key, value) {
        if (key !== 'target_temperature.room') return super.setValue(key, value);
        if (!this.zoneId) throw new Error('No controllable zone found');

        this.log(`Setting zone ${this.zoneId} to ${value}`);
        await this.oAuth2Client.setZoneTemperature(this.deviceId, this.zoneId, Number(value));
    }
}
