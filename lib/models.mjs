/**
 * myUplink cloud parameter IDs per model driver, keyed by driver ID.
 *
 * Keys are Homey capabilities or device settings. An array lists alternatives
 * across firmware versions or configurations: the first ID the heat pump reports wins.
 * Capabilities the heat pump doesn't report are removed from the device.
 *
 * These are myUplink cloud IDs, not Modbus registers.
 */

// Every F-generation controller: F-series heat pumps, SMO 20/40 and VVM.
const F = {
    'measure_temperature.outdoor': 40004,
    'measure_temperature.hot_water_top': 40013,
    'measure_temperature.hot_water_charging': 40014,
    'measure_temperature.room': 40033,
    'measure_temperature.calculated_supply_line': 43009,
    'measure_degree_minutes': 40940,
    'measure_current.one': 40083,
    'measure_current.two': 40081,
    'measure_current.three': 40079,
    'measure_power.internal_addition': 43084,
    'status_internal_addition': 49993,
    'status_heatpump': 49994,
    'state_button.temp_lux': 50004,
    'target_temperature.room': 47398,
    heating_curve: 47007,
    heating_offset: 47011,
};

// F-series heat pumps with a built-in compressor (EP14).
const F_COMPRESSOR = {
    ...F,
    'measure_temperature.supply_line': [40008, 40071],
    'measure_temperature.return_line': [40012, 40152],
    'measure_temperature.suction_gas': 40022,
    'status_compressor': 43427,
    'measure_compressor_starts': 43416,
};

const F_GROUND_SOURCE = {
    ...F_COMPRESSOR,
    'measure_temperature.brine_in': 40015,
    'measure_temperature.brine_out': 40016,
    'measure_temperature.condenser': 40017,
    'measure_temperature.discharge': 40018,
    'measure_temperature.liquid_line': 40019,
    'measure_pump_speed.heating_medium': 43437,
    'measure_pump_speed.brine': 43439,
    'meter_power': 40995,
};

const F_INVERTER_GROUND_SOURCE = {
    ...F_GROUND_SOURCE,
    'measure_frequency.compressor': 41778,
};

// F1345/F1355 have a second compressor module (EP15).
const F_DUAL_COMPRESSOR = {
    ...F_GROUND_SOURCE,
    'status_compressor.ep15': 43426,
    'measure_compressor_starts.ep15': 43414,
};

const F_EXHAUST_AIR = {
    ...F_COMPRESSOR,
    'measure_temperature.exhaust_air': 40025,
    'measure_temperature.extract_air': 40026,
    'measure_fan_speed.exhaust_air': 50221,
    'state_button.ventilation_boost': 50005,
};

const F_INVERTER_EXHAUST_AIR = {
    ...F_EXHAUST_AIR,
    'measure_temperature.condenser': 40017,
    'measure_temperature.discharge': 40018,
    'measure_temperature.liquid_line': 40019,
    'measure_frequency.compressor': 41778,
    'measure_pump_speed.heating_medium': [43437, 43181],
    'measure_air_velocity': [42782, 40050],
};

// SMO and VVM controllers; the compressor sits in the outdoor unit (EB101).
const F_CONTROLLER = {
    ...F,
    'measure_temperature.outdoor': [40004, 44362],
    'measure_temperature.supply_line': [40008, 40071],
    'measure_temperature.return_line': [40012, 40152],
    'measure_temperature.condenser': 44058,
    'measure_temperature.discharge': 44059,
    'measure_temperature.liquid_line': 44060,
    'measure_temperature.suction_gas': 44061,
    'measure_frequency.compressor': 44701,
    'status_compressor': 44064,
    'measure_compressor_starts': 44069,
    'measure_pump_speed.heating_medium': 43437,
    'measure_pump_speed.charge': 44396,
};

// Every S-generation controller. Room temperature and setpoint come from the zone API.
const S = {
    'measure_temperature.outdoor': 4,
    'measure_temperature.supply_line': 8,
    'measure_temperature.return_line': 10,
    'measure_temperature.hot_water_top': 11,
    'measure_temperature.hot_water_charging': 12,
    'measure_temperature.calculated_supply_line': 1708,
    'measure_degree_minutes': 781,
    'measure_current.one': 66,
    'measure_current.two': 65,
    'measure_current.three': 64,
    'status_heatpump': 55000,
    'measure_power': [22130, 25165],
    'meter_power': 28393,
    'state_button.hot_water_boost': 7086,
    'state_button.quick_water_heating': 27233,
    heating_offset: 3671,
};

const S_COMPRESSOR = {
    ...S,
    'measure_temperature.condenser': 15,
    'measure_temperature.discharge': 16,
    'measure_temperature.liquid_line': 17,
    'measure_temperature.suction_gas': 19,
    'measure_frequency.compressor': 5927,
    'status_compressor': 1965,
    'measure_compressor_starts': 1959,
    'measure_pump_speed.heating_medium': 1975,
};

const S_GROUND_SOURCE = {
    ...S_COMPRESSOR,
    'measure_temperature.brine_in': 13,
    'measure_temperature.brine_out': 14,
    'measure_pump_speed.brine': 1977,
};

export default {
    f1145: F_GROUND_SOURCE,
    f1245: F_GROUND_SOURCE,
    f1155: F_INVERTER_GROUND_SOURCE,
    f1255: F_INVERTER_GROUND_SOURCE,
    f1345: F_DUAL_COMPRESSOR,
    f1355: { ...F_DUAL_COMPRESSOR, 'measure_frequency.compressor': 41778 },
    f370: F_EXHAUST_AIR,
    f470: F_EXHAUST_AIR,
    f730: F_INVERTER_EXHAUST_AIR,
    f750: F_INVERTER_EXHAUST_AIR,
    'f-smo20': F_CONTROLLER,
    'f-smo40': F_CONTROLLER,
    'f-vvm225': F_CONTROLLER,
    'f-vvm310': F_CONTROLLER,
    'f-vvm320': F_CONTROLLER,
    'f-vvm325': F_CONTROLLER,
    'f-vvm500': F_CONTROLLER,
    s1155: S_GROUND_SOURCE,
    s1255: S_GROUND_SOURCE,
    s1156: S_GROUND_SOURCE,
    s1256: S_GROUND_SOURCE,
    s735: { ...S_COMPRESSOR, 'measure_fan_speed.exhaust_air': 5952, 'measure_air_velocity': 26945 },
    'smo-s40': S,
    'vvm-s320': S,
    'vvm-s325': S,
    'vvm-s500': S,
};
