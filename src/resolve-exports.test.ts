import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { parseExportMappings } from './parse-mapping.js';
import { requireNamedExports, resolveExports } from './resolve-exports.js';

const values = { FOO: 'foo-value', BAR: 'bar-value', EMPTY: '' };

function requireInput(input: string): void {
    const [mapping, all, named] = parseExportMappings(input);
    requireNamedExports(named, mapping, all, values);
}

test('resolveExports resolves identity and renamed mappings', () => {
    assert.deepEqual(resolveExports({ FOO: 'FOO', BAZ: 'BAR' }, false, values), [
        { to: 'FOO', from: 'FOO', value: 'foo-value' },
        { to: 'BAZ', from: 'BAR', value: 'bar-value' },
    ]);
});

test('resolveExports adds identity mappings only for unmapped variables', () => {
    assert.deepEqual(resolveExports({ BAZ: 'FOO' }, true, values), [
        { to: 'BAZ', from: 'FOO', value: 'foo-value' },
        { to: 'BAR', from: 'BAR', value: 'bar-value' },
        { to: 'EMPTY', from: 'EMPTY', value: '' },
    ]);
});

test('resolveExports keeps missing variables in order, without a value', () => {
    assert.deepEqual(resolveExports({ FOO: 'FOO', A: 'NOPE', X: 'toString', EMPTY: 'EMPTY' }, false, values), [
        { to: 'FOO', from: 'FOO', value: 'foo-value' },
        { to: 'A', from: 'NOPE', value: undefined },
        { to: 'X', from: 'toString', value: undefined },
        { to: 'EMPTY', from: 'EMPTY', value: '' },
    ]);
});

test('resolveExports lets a wildcard replace a mapping to the name of an unmapped variable', () => {
    assert.deepEqual(resolveExports({ FOO: 'NOPE' }, true, { FOO: 'foo-value' }), [
        { to: 'FOO', from: 'FOO', value: 'foo-value' },
    ]);
});

test('requireNamedExports reports every missing and empty variable, without values', () => {
    assert.throws(() => requireInput('A=NOPE,FOO,EMPTY,toString,EMPTY'), {
        message: 'No value found for A=NOPE, EMPTY (empty), toString',
    });
});

test('requireNamedExports checks entries that a later entry or a wildcard replaces', () => {
    assert.throws(() => requireInput('FOO=NOPE,FOO=BAR,BAR=GONE,*'), {
        message:
            'No value found for FOO=NOPE, BAR=GONE. ' +
            'The environment has its own variable of the same name, which * would export instead of FOO=BAR',
    });
});

test('requireNamedExports reports every rename that a wildcard replaces', () => {
    assert.throws(() => requireInput('FOO=BAR,EMPTY=BAR,NEW=BAR,*'), {
        message: 'The environment has its own variable of the same name, which * would export instead of FOO=BAR, EMPTY=BAR',
    });
});

test('requireNamedExports allows a rename that a wildcard does not replace', () => {
    assert.doesNotThrow(() => requireInput('FOO=BAR'));
    assert.doesNotThrow(() => requireInput('FOO=BAR,BAR=FOO,*'));
});

test('requireNamedExports passes when every named variable has a value, or none is named', () => {
    assert.doesNotThrow(() => requireInput('FOO,BAZ=BAR,*'));
    assert.doesNotThrow(() => requireInput('*'));
});
