import type { NamedExport } from './parse-mapping.js';

export interface ResolvedExport extends NamedExport {
    // Undefined when the environment has no such variable.
    value: string | undefined;
}

// The error contains names only, because values can be secret.
export function requireNamedExports(
    named: NamedExport[],
    mapping: Record<string, string>,
    all: boolean,
    values: Record<string, string>,
): void {
    const failures = new Set<string>();
    for (const { to, from } of named) {
        const entry = to === from ? from : `${to}=${from}`;
        if (!Object.hasOwn(values, from)) {
            failures.add(entry);
        } else if (values[from] === '') {
            failures.add(`${entry} (empty)`);
        }
    }
    const replaced = resolveExports(mapping, all, values)
        .filter(({ to, from }) => Object.hasOwn(mapping, to) && mapping[to] !== from)
        .map(({ to }) => `${to}=${mapping[to]}`);

    const errors: string[] = [];
    if (failures.size > 0) {
        errors.push(`No value found for ${[...failures].join(', ')}`);
    }
    if (replaced.length > 0) {
        errors.push(`The environment has its own variable of the same name, which * would export instead of ${replaced.join(', ')}`);
    }
    if (errors.length > 0) {
        throw new Error(errors.join('. '));
    }
}

export function resolveExports(
    mapping: Record<string, string>,
    all: boolean,
    values: Record<string, string>,
): ResolvedExport[] {
    const resolved = { ...mapping };
    if (all) {
        const mapped = new Set(Object.values(mapping));
        for (const name of Object.keys(values).filter(name => !mapped.has(name))) {
            resolved[name] = name;
        }
    }

    return Object.entries(resolved).map(([to, from]) => ({
        to,
        from,
        value: Object.hasOwn(values, from) ? values[from] : undefined,
    }));
}
