// myUplink reports sensors that aren't installed with this value.
const UNAVAILABLE = -32768;

/**
 * Converts myUplink data points into values keyed like `parameters` (see models.mjs).
 * @param {object[]} points - Response of GET /v2/devices/{id}/points
 * @param {Object.<string, number|number[]>} parameters - Capability/setting key -> parameter ID(s)
 * @returns {{ values: Object.<string, *>, ids: Object.<string, number> }} Values and the ID each key resolved to
 */
export function readPoints(points, parameters) {
    const byId = new Map();
    for (const point of points) {
        const id = String(point.parameterId);
        // Some controllers list a parameter once per menu; keep the first usable one.
        if (!byId.has(id) && point.value !== null && Number(point.value) !== UNAVAILABLE) {
            byId.set(id, point);
        }
    }

    const values = {};
    const ids = {};
    for (const [key, candidates] of Object.entries(parameters)) {
        const id = [candidates].flat().find(candidate => byId.has(String(candidate)));
        if (id === undefined) continue;
        values[key] = toValue(key, byId.get(String(id)));
        ids[key] = id;
    }
    return { values, ids };
}

function toValue(key, point) {
    // An enum capability: the ID, not the name.
    if (key === 'status_defrosting') return String(Number(point.value));
    if (key.startsWith('status_')) {
        const option = point.enumValues?.find(option => Number(option.value) === Number(point.value));
        // Names contain soft hyphens for line breaking in the NIBE apps.
        return (option?.text ?? String(point.value)).replaceAll('\u00AD', '');
    }
    if (key.startsWith('state_button')) return Number(point.value) === 1;
    if (key.startsWith('measure_power') && point.parameterUnit === 'kW') return Number(point.value) * 1000;
    return Number(point.value);
}
