import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import MODELS from '../lib/models.mjs';
import { readPoints } from '../lib/point-values.mjs';

const json = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));

test('a VVM 310 with an F2120 reports the outdoor unit and its own power reading', () => {
    const points = [
        { parameterId: '32486', value: 1.25, parameterUnit: 'kW' },
        { parameterId: '40067', value: 5 },
        { parameterId: '40121', value: 28.8 },
        { parameterId: '44055', value: 28.4 },
        { parameterId: '44362', value: 6.2 },
        { parameterId: '44363', value: 6.6 },
        { parameterId: '41164', value: 24.6 },
        { parameterId: '41162', value: 4.3 },
        { parameterId: '41163', value: 27.1 },
        { parameterId: '44700', value: 8.3, parameterUnit: 'bar' },
        { parameterId: '44775', value: 40 },
        { parameterId: '41002', value: 457, parameterUnit: 'rpm' },
        { parameterId: '44703', value: 2 },
        { parameterId: '49994', value: 20, enumValues: [{ value: '20', text: 'Hot water' }] },
        { parameterId: '49995', value: 1, enumValues: [{ value: '1', text: 'On' }] },
        { parameterId: '44071', value: 25584 },
        { parameterId: '44073', value: 4361 },
        { parameterId: '50312', value: 8.17, parameterUnit: 'kW' },
        { parameterId: '47041', value: 1, enumValues: [{ value: '1', text: 'Normal' }] },
        { parameterId: '48132', value: 4, enumValues: [{ value: '4', text: 'One-time in\u00ADcrease' }] },
    ];

    assert.deepEqual(readPoints(points, MODELS['f-vvm310']).values, {
        'measure_power': 1250,
        'measure_temperature.outdoor': 6.2,
        'measure_temperature.outdoor_average': 5,
        'measure_temperature.additional_heat': 28.8,
        'measure_temperature.outdoor_unit': 6.2,
        'measure_temperature.outdoor_unit_return': 28.4,
        'measure_temperature.evaporator': 6.6,
        'measure_temperature.injection': 24.6,
        'measure_temperature.low_pressure': 4.3,
        'measure_temperature.high_pressure': 27.1,
        'measure_pressure.low': 8.3,
        'measure_frequency.compressor_requested': 40,
        'measure_fan_speed.outdoor_unit': 457,
        'measure_defrosting': 2,
        'status_defrosting': '2',
        'measure_priority': 20,
        'status_heatpump': 'Hot water',
        'status_heating_medium_pump': 'On',
        'measure_operating_hours': 25584,
        'measure_operating_hours.hot_water': 4361,
        'measure_power.heat_capacity': 8170,
        'status_hot_water_demand': 'Normal',
        'status_hot_water_boost': 'One-time increase',
    });
});

test('every controller reading has a title in all languages of the app', () => {
    const options = json('.homeycompose/drivers/templates/nibe.json').capabilitiesOptions;
    for (const key of Object.keys(MODELS['f-vvm310'])) {
        if (['heating_curve', 'heating_offset', 'measure_power'].includes(key)) continue;
        const file = `.homeycompose/capabilities/${key}.json`;
        const title = options[key]?.title ?? (existsSync(new URL(`../${file}`, import.meta.url)) ? json(file).title : undefined);
        assert.deepEqual(Object.keys(title ?? {}).sort(), ['da', 'en', 'nl', 'no', 'sv'], key);
    }
});

test('outdoor unit readings use the units the heat pump reports', () => {
    const options = json('.homeycompose/drivers/templates/nibe.json').capabilitiesOptions;
    assert.equal(options['measure_fan_speed.outdoor_unit'].units.en, 'rpm');
    assert.equal(options['measure_pressure.low'].units.en, 'bar');
});

test('defrosting has a named value for everything the outdoor unit sends', () => {
    const capability = json('.homeycompose/capabilities/status_defrosting.json');
    assert.equal(capability.type, 'enum');
    assert.deepEqual(capability.values.map(({ id, title }) => [id, title.en, title.da]), [
        ['0', 'No', 'Nej'],
        ['1', 'Active', 'Aktiv'],
        ['2', 'Passive', 'Passiv'],
    ]);
});

test('defrosting stays an enum id when myUplink names the value', () => {
    const points = [{ parameterId: '44703', value: 1, enumValues: [{ value: '1', text: 'Defrosting' }] }];
    assert.equal(readPoints(points, MODELS['f-vvm310']).values.status_defrosting, '1');
});
