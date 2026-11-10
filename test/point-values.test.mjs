import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import MODELS from '../lib/models.mjs';
import { readPoints } from '../lib/point-values.mjs';

test('readPoints maps myUplink points to capability values', () => {
    const points = [
        { parameterId: '40008', value: -32768 },
        { parameterId: '40071', value: 31.5 },
        { parameterId: '43427', value: 100, enumValues: [{ value: '100', text: 'Stop\u00ADping' }] },
        { parameterId: '43427', value: 20, enumValues: [{ value: '20', text: 'Off' }] },
        { parameterId: '50004', value: 1 },
        { parameterId: '1756', value: 1.5, parameterUnit: 'kW' },
    ];
    const parameters = {
        'measure_temperature.supply_line': [40008, 40071],
        'status_compressor': 43427,
        'state_button.temp_lux': 50004,
        'measure_power.internal_addition': 1756,
        'measure_temperature.room': 40033,
    };

    assert.deepEqual(readPoints(points, parameters), {
        values: {
            'measure_temperature.supply_line': 31.5,
            'status_compressor': 'Stopping',
            'state_button.temp_lux': true,
            'measure_power.internal_addition': 1500,
        },
        ids: {
            'measure_temperature.supply_line': 40071,
            'status_compressor': 43427,
            'state_button.temp_lux': 50004,
            'measure_power.internal_addition': 1756,
        },
    });
});

test('every model driver has parameters', () => {
    const legacy = ['heatpump', 's-series'];
    const drivers = readdirSync(new URL('../drivers', import.meta.url)).filter(id => !legacy.includes(id));
    assert.deepEqual(drivers.sort(), Object.keys(MODELS).sort());
});
