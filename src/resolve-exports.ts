import type { NamedExport } from './parse-mapping.js';

export interface Export extends NamedExport {
    value: string;
}

export interface ResolvedExports {
    exports: Export[];
    missing: string[];
}

// Throw one error that lists every named export whose source is absent or empty. The error contains names only,
// because values can be secret.
export function requireValues(named: NamedExport[], values: Record<string, string>): void {
    const failures = new Set<string>();
    for (const { to, from } of named) {
        const entry = to === from ? from : `${to}=${from}`;
        if (!Object.hasOwn(values, from)) {
            failures.add(entry);
        } else if (values[from] === '') {
            failures.add(`${entry} (empty)`);
        }
    }
    if (failures.size > 0) {
        throw new Error(`No value found for ${[...failures].join(', ')}`);
    }
}

export function resolveExports(
    mapping: Record<string, string>,
    all: boolean,
    values: Record<string, string>,
): ResolvedExports {
    const resolved = { ...mapping };
    if (all) {
        const mapped = new Set(Object.values(mapping));
        for (const name of Object.keys(values).filter(name => !mapped.has(name))) {
            resolved[name] = name;
        }
    }

    const exports: Export[] = [];
    const missing: string[] = [];
    for (const [to, from] of Object.entries(resolved)) {
        if (from in values) {
            exports.push({ to, from, value: values[from] });
        } else {
            missing.push(`${to}=environmentVariables.${from}`);
        }
    }
    return { exports, missing };
}
