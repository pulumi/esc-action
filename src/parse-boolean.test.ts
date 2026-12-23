import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { parseFailOnMissing } from './parse-boolean.js';

test('parseFailOnMissing is off by default and accepts YAML booleans', () => {
    assert.equal(parseFailOnMissing(undefined), false);
    assert.equal(parseFailOnMissing('false'), false);
    assert.equal(parseFailOnMissing('true'), true);
    assert.equal(parseFailOnMissing('TRUE'), true);
});

test('parseFailOnMissing rejects a malformed value', () => {
    assert.throws(() => parseFailOnMissing('yes'), {
        message: 'Invalid fail-on-missing "yes": must be true or false',
    });
});
