import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { resolveExports } from './resolve-exports.js';

const values = { FOO: 'foo-value', BAR: 'bar-value', EMPTY: '' };

test('resolves identity and renamed mappings', () => {
    assert.deepEqual(resolveExports({ FOO: 'FOO', BAZ: 'BAR' }, false, values, true), {
        exports: [
            { to: 'FOO', from: 'FOO', value: 'foo-value' },
            { to: 'BAZ', from: 'BAR', value: 'bar-value' },
        ],
        missing: [],
    });
});

test('all adds identity mappings only for unmapped variables', () => {
    assert.deepEqual(resolveExports({ BAZ: 'FOO' }, true, values, false).exports, [
        { to: 'BAZ', from: 'FOO', value: 'foo-value' },
        { to: 'BAR', from: 'BAR', value: 'bar-value' },
        { to: 'EMPTY', from: 'EMPTY', value: '' },
    ]);
});

test('by default, missing variables are reported and the rest are exported', () => {
    assert.deepEqual(resolveExports({ A: 'NOPE', FOO: 'FOO', EMPTY: 'EMPTY' }, false, values, false), {
        exports: [
            { to: 'FOO', from: 'FOO', value: 'foo-value' },
            { to: 'EMPTY', from: 'EMPTY', value: '' },
        ],
        missing: ['A=environmentVariables.NOPE'],
    });
});

test('failOnMissing reports every missing and empty variable, without values', () => {
    const mapping = { A: 'NOPE', FOO: 'FOO', EMPTY: 'EMPTY', GONE: 'GONE' };
    assert.throws(() => resolveExports(mapping, false, values, true), {
        message:
            'No value found for A=environmentVariables.NOPE, EMPTY=environmentVariables.EMPTY (empty), ' +
            'GONE=environmentVariables.GONE',
    });
});

test('failOnMissing checks variables named next to a wildcard', () => {
    assert.throws(() => resolveExports({ NOPE: 'NOPE' }, true, values, true), {
        message: 'No value found for NOPE=environmentVariables.NOPE',
    });
});

test('a wildcard replaces a mapping whose destination is also an unmapped variable', () => {
    assert.deepEqual(resolveExports({ FOO: 'NOPE' }, true, { FOO: 'foo-value' }, false), {
        exports: [{ to: 'FOO', from: 'FOO', value: 'foo-value' }],
        missing: [],
    });
    assert.throws(() => resolveExports({ FOO: 'NOPE' }, true, { FOO: 'foo-value' }, true), {
        message: 'No value found for FOO=environmentVariables.NOPE',
    });
});

test('failOnMissing accepts anything when no variable is named', () => {
    assert.equal(resolveExports({}, true, values, true).exports.length, 3);
    assert.deepEqual(resolveExports({}, false, values, true), { exports: [], missing: [] });
});

test('names inherited from Object.prototype are missing', () => {
    assert.deepEqual(resolveExports({ X: 'toString' }, false, values, false), {
        exports: [],
        missing: ['X=environmentVariables.toString'],
    });
});
