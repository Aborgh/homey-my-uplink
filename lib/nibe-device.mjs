import { OAuth2Device } from 'homey-oauth2app';
import MODELS from './models.mjs';
import { readPoints } from './point-values.mjs';
import RequestQueueHelper from './helpers/request-queue.mjs';
import Alarms from './helpers/alarms.mjs';

const WRITABLE_CAPABILITIES = ['target_temperature', 'state_button'];
const SETTINGS = ['heating_curve', 'heating_offset'];
const CURRENTS = ['measure_current.one', 'measure_current.two', 'measure_current.three'];
// Capabilities the app manages itself, not backed by a heat pump parameter.
const APP_CAPABILITIES = ['state_button.fireplace_mode'];

/**
 * Shared device for the model drivers. The driver ID picks the parameters from models.mjs.
 * Keys in SETTINGS sync to device settings, all others are capabilities.
 */
export default class NibeDevice extends OAuth2Device {
    async onOAuth2Init() {
        this.deviceId = this.getData().id;
        this.parameters = MODELS[this.driver.id];
        this.parameterIds = {};
        this.requestQueue = new RequestQueueHelper(this);
        this.alarms = new Alarms(this);

        try {
            const values = await this.readValues();
            await this.syncCapabilities(values);
            await this.applyValues(values);
            await this.updateDeviceInfo();
        } catch (error) {
            this.error('Initial fetch failed:', error.message);
        }
        await this.checkAlarms();

        for (const capability of this.getCapabilities()) {
            if (APP_CAPABILITIES.includes(capability)) continue;
            if (WRITABLE_CAPABILITIES.some(prefix => capability.startsWith(prefix))) {
                this.registerCapabilityListener(capability, value => this.setValue(capability, value));
            }
        }

        this.startPolling(this.getSetting('fetchIntervall'));
    }

    startPolling(minutes) {
        this.pollMinutes = Number(minutes) || 5;
        this.homey.clearInterval(this.pollTimer);
        this.pollTimer = this.homey.setInterval(
            () => this.poll(),
            this.pollMinutes * 60 * 1000,
        );
    }

    async poll() {
        await this.refresh().catch(error => this.error('Poll failed:', error.message));
        await this.checkAlarms();
    }

    async checkAlarms() {
        await this.alarms.check().catch(error => this.error('Alarm check failed:', error.message));
    }

    async refresh() {
        await this.applyValues(await this.readValues());
    }

    // Called by RequestQueueHelper after a write.
    fetchAndSetDataPoints() {
        return this.refresh();
    }

    async readValues() {
        const points = await this.oAuth2Client.getDataPoints(this.deviceId, Object.values(this.parameters).flat());
        const { values, ids } = readPoints(points, this.parameters);
        Object.assign(this.parameterIds, ids);
        this.addPowerEstimates(values);
        return values;
    }

    // Fills in power and energy when the heat pump doesn't report them, like the legacy drivers did.
    addPowerEstimates(values) {
        if (values.measure_power === undefined && CURRENTS.some(key => key in values)) {
            // ponytail: BE1–BE3 clamps usually sit on the house's incoming phases, so this can include other loads.
            // Summing the phases that exist works for both single- and three-phase installations.
            const amps = CURRENTS.reduce((sum, key) => sum + (values[key] ?? 0), 0);
            const voltage = Number(this.getSetting('voltage')) || 230;
            const powerFactor = Number(this.getSetting('powerFactor')) || 0.95;
            values.measure_power = Math.round(voltage * amps * powerFactor);
        }

        if (values.meter_power === undefined && values.measure_power !== undefined) {
            const now = Date.now();
            const hours = this.lastPowerAt ? (now - this.lastPowerAt) / 3600000 : 0;
            this.lastPowerAt = now;
            // Skip gaps after failed polls instead of filling them with the current power.
            const added = hours <= (2 * this.pollMinutes) / 60 ? (values.measure_power / 1000) * hours : 0;
            values.meter_power = Math.round(((this.getCapabilityValue('meter_power') ?? 0) + added) * 1000) / 1000;
        }
    }

    // Matches the device's capabilities to what the heat pump reports. Runs once at startup.
    async syncCapabilities(values) {
        const wanted = Object.keys(values).filter(key => !SETTINGS.includes(key));
        if (wanted.length === 0) return;

        for (const capability of this.getCapabilities()) {
            if (!wanted.includes(capability) && !APP_CAPABILITIES.includes(capability)) await this.removeCapability(capability);
        }
        for (const capability of wanted) {
            if (!this.hasCapability(capability)) await this.addCapability(capability);
        }
    }

    async applyValues(values) {
        const settings = this.getSettings();
        const changedSettings = {};

        for (const [key, value] of Object.entries(values)) {
            if (SETTINGS.includes(key)) {
                if (settings[key] !== value) changedSettings[key] = value;
            } else if (this.hasCapability(key)) {
                if (key === 'status_compressor') await this.triggerCompressorStatus(value);
                await this.setCapabilityValue(key, value).catch(error => this.error(`Failed to set ${key}:`, error.message));
            }
        }

        if (Object.keys(changedSettings).length > 0 && !this.savingSettings) {
            await this.setSettings(changedSettings).catch(error => this.error('Failed to sync settings:', error.message));
        }
    }

    async triggerCompressorStatus(status) {
        const previous = this.getCapabilityValue('status_compressor');
        if (previous === null || previous === status) return;

        await this.homey.flow.getTriggerCard('compressor-status-changed')
            .trigger({ compressor_status: status })
            .catch(error => this.error('Failed to trigger compressor-status-changed:', error.message));
    }

    async updateDeviceInfo() {
        const { product, firmware } = await this.oAuth2Client.getDeviceInformation(this.deviceId);
        await this.setSettings({ serialNumber: product.serialNumber, firmware: firmware.currentFwVersion });
    }

    /**
     * Writes a capability or setting value to the heat pump.
     * @param {string} key - Key from models.mjs, e.g. 'target_temperature.room' or 'heating_curve'
     * @param {number|boolean} value
     */
    async setValue(key, value) {
        const parameterId = this.parameterIds[key] ?? [this.parameters[key]].flat()[0];
        if (parameterId === undefined) throw new Error(`${key} is not supported by ${this.driver.id}`);

        this.log(`Setting ${key} (${parameterId}) to ${value}`);
        await this.requestQueue.queueParameterUpdate(parameterId, Number(value));
    }

    // Used by the set-temperature Flow action.
    async setTargetTemperature(temperature) {
        await this.setValue('target_temperature.room', temperature);
        await this.setCapabilityValue('target_temperature.room', Number(temperature));
    }

    // Used by Flow actions that address a raw parameter ID.
    setParameterValue(parameterId, value) {
        return this.requestQueue.queueParameterUpdate(parameterId, value);
    }

    // Used by Flow autocomplete for enum parameters.
    async getActionEnumOptions(parameterId) {
        const [point] = await this.oAuth2Client.getDataPoints(this.deviceId, [parameterId]);
        return (point?.enumValues ?? []).map(option => ({ id: String(option.value), name: option.text }));
    }

    async onSettings({ newSettings, changedKeys }) {
        // Homey blocks setSettings until onSettings returns, and saves newSettings itself.
        this.savingSettings = true;
        try {
            for (const key of changedKeys) {
                if (key in this.parameters) await this.setValue(key, newSettings[key]);
            }
        } finally {
            this.savingSettings = false;
        }
        if (changedKeys.includes('fetchIntervall')) this.startPolling(newSettings.fetchIntervall);
    }

    async onOAuth2Deleted() {
        this.homey.clearInterval(this.pollTimer);
        this.requestQueue?.clearQueue();
    }
}
