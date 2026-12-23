import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { parseExportMappings } from './parse-mapping.js';
import { requireValues, resolveExports } from './resolve-exports.js';

const values = { FOO: 'foo-value', BAR: 'bar-value', EMPTY: '' };

function requireInput(input: string): void {
    const [, , named] = parseExportMappings(input);
    requireValues(named, values);
}

test('resolveExports resolves identity and renamed mappings', () => {
    assert.deepEqual(resolveExports({ FOO: 'FOO', BAZ: 'BAR' }, false, values), {
        exports: [
            { to: 'FOO', from: 'FOO', value: 'foo-value' },
            { to: 'BAZ', from: 'BAR', value: 'bar-value' },
        ],
        missing: [],
    });
});

test('resolveExports adds identity mappings only for unmapped variables', () => {
    assert.deepEqual(resolveExports({ BAZ: 'FOO' }, true, values).exports, [
        { to: 'BAZ', from: 'FOO', value: 'foo-value' },
        { to: 'BAR', from: 'BAR', value: 'bar-value' },
        { to: 'EMPTY', from: 'EMPTY', value: '' },
    ]);
});

test('resolveExports reports missing variables and exports the rest', () => {
    assert.deepEqual(resolveExports({ A: 'NOPE', X: 'toString', FOO: 'FOO', EMPTY: 'EMPTY' }, false, values), {
        exports: [
            { to: 'FOO', from: 'FOO', value: 'foo-value' },
            { to: 'EMPTY', from: 'EMPTY', value: '' },
        ],
        missing: ['A=environmentVariables.NOPE', 'X=environmentVariables.toString'],
    });
});

test('resolveExports lets a wildcard replace a mapping to the name of an unmapped variable', () => {
    assert.deepEqual(resolveExports({ FOO: 'NOPE' }, true, { FOO: 'foo-value' }), {
        exports: [{ to: 'FOO', from: 'FOO', value: 'foo-value' }],
        missing: [],
    });
});

test('requireValues reports every missing and empty variable, without values', () => {
    assert.throws(() => requireInput('A=NOPE,FOO,EMPTY,X=toString'), {
        message:
            'No value found for A=environmentVariables.NOPE, EMPTY=environmentVariables.EMPTY (empty), ' +
            'X=environmentVariables.toString',
    });
});

test('requireValues checks entries that a later entry or a wildcard replaces', () => {
    assert.throws(() => requireInput('FOO=NOPE,FOO=BAR,BAR=GONE,*'), {
        message: 'No value found for FOO=environmentVariables.NOPE, BAR=environmentVariables.GONE',
    });
});

test('requireValues passes when every named variable has a value, or none is named', () => {
    assert.doesNotThrow(() => requireInput('FOO,BAZ=BAR,*'));
    assert.doesNotThrow(() => requireInput('*'));
});
