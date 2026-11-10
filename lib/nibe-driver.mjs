import { OAuth2Driver } from 'homey-oauth2app';

/**
 * Shared pairing for the model drivers.
 * Lists devices whose product name contains the driver ID, e.g. driver "vvm-s320" matches "VVM S320".
 * F-generation controllers use an "f-" folder prefix (e.g. "f-smo20") so drivers sort by series.
 */
export default class NibeDriver extends OAuth2Driver {
    async onPairListDevices({ oAuth2Client }) {
        const model = this.id.replace(/^f-/, '').toUpperCase().replaceAll('-', '');
        const { systems } = await oAuth2Client.getSystems();

        return systems.flatMap(system => system.devices
            .filter(device => device.product.name.toUpperCase().replaceAll(' ', '').includes(model))
            .map(device => ({
                name: device.product.name,
                data: { id: device.id },
                store: { systemId: system.systemId },
            })));
    }
}
