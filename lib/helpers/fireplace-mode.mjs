import SSeriesParameterIds from "../models/s-series-parameter-enum.mjs";

const CAPABILITY = 'state_button.fireplace_mode';
const STORE_KEY = 'fireplaceMode';
const DEFAULT_MINUTES = 20;
const RETRY_MS = 60 * 1000;

/**
 * Fireplace mode: lowers the ventilation for a while so a wood stove gets a better draft.
 * Afterwards the ventilation mode that was active before is restored.
 *
 * The saved state lives in the device store, so a restart of the app still restores the fan.
 */
export class FireplaceMode {
    constructor(device) {
        this.device = device;
        this.timer = null;
        this.listenerRegistered = false;
    }

    async init() {
        await this.applySetting(this.device.getSetting('fireplace_mode_enabled'));

        // Resume a fireplace mode that was running before the app restarted
        const saved = this.device.getStoreValue(STORE_KEY);
        if (saved) {
            this.scheduleStop(Math.max(saved.endsAt - Date.now(), 0));
        }
    }

    /**
     * Shows or hides the fireplace mode button.
     * @param {boolean} enabled
     */
    async applySetting(enabled) {
        const device = this.device;

        if (!enabled) {
            await this.stop();
            if (device.hasCapability(CAPABILITY)) await device.removeCapability(CAPABILITY);
            return;
        }

        if (!device.hasCapability(CAPABILITY)) await device.addCapability(CAPABILITY);

        if (!this.listenerRegistered) {
            device.registerCapabilityListener(CAPABILITY, (value) => value ? this.start() : this.stop());
            this.listenerRegistered = true;
        }

        const isActive = Boolean(device.getStoreValue(STORE_KEY));
        await device.setCapabilityValue(CAPABILITY, isActive);
    }

    async start() {
        const device = this.device;
        const minutes = device.getSetting('fireplace_mode_minutes') || DEFAULT_MINUTES;

        // Keep the original mode if fireplace mode is already running
        const saved = device.getStoreValue(STORE_KEY);
        const previousMode = saved?.previousMode ?? await this.readVentilationMode();

        await device.setParameterValue(SSeriesParameterIds.VENTILATION_MODE, SSeriesParameterIds.VENTILATION_MODE_SPEED_1);
        await device.setStoreValue(STORE_KEY, {previousMode, endsAt: Date.now() + minutes * 60 * 1000});

        this.scheduleStop(minutes * 60 * 1000);
        device.log(`Fireplace mode on for ${minutes} min (previous ventilation mode: ${previousMode})`);
    }

    async stop() {
        const device = this.device;
        this.clearTimer();

        const saved = device.getStoreValue(STORE_KEY);
        if (saved) {
            await device.setParameterValue(SSeriesParameterIds.VENTILATION_MODE, saved.previousMode);
            await device.unsetStoreValue(STORE_KEY);
            device.log(`Fireplace mode off, ventilation mode restored to ${saved.previousMode}`);
        }

        if (device.hasCapability(CAPABILITY)) {
            await device.setCapabilityValue(CAPABILITY, false);
        }
    }

    scheduleStop(ms) {
        this.clearTimer();
        this.timer = this.device.homey.setTimeout(async () => {
            try {
                await this.stop();
            } catch (error) {
                this.device.error(`Failed to restore ventilation, retrying in 1 min: ${error.message}`);
                this.scheduleStop(RETRY_MS);
            }
        }, ms);
    }

    clearTimer() {
        if (this.timer) {
            this.device.homey.clearTimeout(this.timer);
            this.timer = null;
        }
    }

    async readVentilationMode() {
        const device = this.device;
        const points = await device.oAuth2Client.getDataPoints(device.deviceId, [SSeriesParameterIds.VENTILATION_MODE]);
        const point = points.find(p => Number(p.parameterId) === SSeriesParameterIds.VENTILATION_MODE);

        if (!point) {
            throw new Error(device.homey.__('fireplace_mode_not_supported'));
        }
        return Number(point.value);
    }
}

export default FireplaceMode;
