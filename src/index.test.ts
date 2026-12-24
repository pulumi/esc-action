import { test, type TestContext } from 'node:test';
import * as assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ACTION = fileURLToPath(new URL('./index.ts', import.meta.url));

interface Environment {
    environmentVariables?: Record<string, string>;
    files?: Record<string, string>;
}

interface Result {
    code: number | null;
    log: string;
    exported: string;
    outputs: string;
    files: string[];
}

function toProperty(values: Record<string, string> = {}): object {
    return { value: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }])) };
}

async function runAction(t: TestContext, environment: Environment, exports: string, failOnMissing: string): Promise<Result> {
    const properties = {
        environmentVariables: toProperty(environment.environmentVariables),
        files: toProperty(environment.files),
    };
    const server = http.createServer((req, res) => {
        req.resume();
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(req.method === 'POST' ? { id: 'session' } : { properties }));
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-action-test-'));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const runnerTemp = path.join(dir, 'temp');
    const envFile = path.join(dir, 'env');
    const outputFile = path.join(dir, 'output');
    fs.mkdirSync(runnerTemp);
    fs.writeFileSync(envFile, '');
    fs.writeFileSync(outputFile, '');

    const child = spawn(process.execPath, ['--import', 'tsx', ACTION], {
        env: {
            PATH: process.env.PATH,
            RUNNER_TEMP: runnerTemp,
            GITHUB_ENV: envFile,
            GITHUB_OUTPUT: outputFile,
            PULUMI_ACCESS_TOKEN: 'test-token',
            ESC_ACTION_CLOUD_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
            ESC_ACTION_ENVIRONMENT: 'org/project/env',
            ESC_ACTION_EXPORT_ENVIRONMENT_VARIABLES: exports,
            ESC_ACTION_FAIL_ON_MISSING: failOnMissing,
        },
    });
    let log = '';
    child.stdout.on('data', chunk => (log += chunk));
    child.stderr.on('data', chunk => (log += chunk));
    const code = await new Promise<number | null>((resolve, reject) => {
        child.on('error', reject);
        child.on('close', resolve);
    });
    return {
        code,
        log,
        exported: fs.readFileSync(envFile, 'utf8'),
        outputs: fs.readFileSync(outputFile, 'utf8'),
        files: fs.readdirSync(runnerTemp),
    };
}

function assertFailedWithoutEffects(result: Result, message: string): void {
    assert.equal(result.code, 1, result.log);
    assert.ok(result.log.split(/\r?\n/).includes(`::error::${message}`), result.log);
    assert.equal(result.exported, '');
    assert.equal(result.outputs, '');
    assert.deepEqual(result.files, []);
    assert.doesNotMatch(result.log, /-value/);
}

const conflicting = {
    environmentVariables: { CI_TOKEN: 'ci-value', AWS_SESSION_TOKEN: 'aws-value' },
    files: { CONFIG: 'config-value' },
};

test('fail-on-missing fails when a wildcard would replace a renamed variable', async t => {
    const result = await runAction(t, conflicting, 'AWS_SESSION_TOKEN=CI_TOKEN,*', 'true');
    assertFailedWithoutEffects(
        result,
        'The environment has its own variable of the same name, which * would export instead of AWS_SESSION_TOKEN=CI_TOKEN',
    );
});

test('a wildcard replaces a renamed variable when fail-on-missing is off', async t => {
    const result = await runAction(t, conflicting, 'AWS_SESSION_TOKEN=CI_TOKEN,*', '');
    assert.equal(result.code, 0, result.log);
    assert.match(result.exported, /^AWS_SESSION_TOKEN<<.*\naws-value$/m);
    assert.doesNotMatch(result.exported, /ci-value/);
});

test('a missing variable logs a warning when fail-on-missing is off', async t => {
    const result = await runAction(t, { environmentVariables: { FOO: 'foo-value' } }, 'NOPE,FOO', '');
    assert.equal(result.code, 0, result.log);
    assert.match(result.log, /^::warning::No value found for NOPE=environmentVariables.NOPE$/m);
    assert.match(result.exported, /^FOO<<.*\nfoo-value$/m);
    assert.doesNotMatch(result.exported, /NOPE/);
});

test('fail-on-missing fails when a named file is empty, even if a variable has the same name', async t => {
    const environment = {
        environmentVariables: { FOO: 'foo-value', EMPTY_FILE: 'variable-value' },
        files: { CONFIG: 'config-value', EMPTY_FILE: '' },
    };
    const result = await runAction(t, environment, 'FOO,CONFIG,EMPTY_FILE', 'true');
    assertFailedWithoutEffects(result, 'No value found for EMPTY_FILE (empty)');
});

test('fail-on-missing passes when a named file has content', async t => {
    const result = await runAction(t, { files: { CONFIG: 'config' } }, 'CONFIG', 'true');
    assert.equal(result.code, 0, result.log);
    assert.equal(result.files.length, 1);
    assert.match(result.exported, new RegExp(`^CONFIG<<.*\\n.*${result.files[0]}$`, 'm'));
});
