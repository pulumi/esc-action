export interface Export {
    to: string;
    from: string;
    value: string;
}

export interface ResolvedExports {
    exports: Export[];
    missing: string[];
}

// With `failOnMissing`, an empty source counts as missing. Errors contain names only, because values can be secret.
export function resolveExports(
    mapping: Record<string, string>,
    all: boolean,
    values: Record<string, string>,
    failOnMissing: boolean,
): ResolvedExports {
    const describe = (to: string, from: string) => `${to}=environmentVariables.${from}`;

    if (failOnMissing) {
        const failures = Object.entries(mapping)
            .filter(([, from]) => !Object.hasOwn(values, from) || values[from] === '')
            .map(([to, from]) => describe(to, from) + (Object.hasOwn(values, from) ? ' (empty)' : ''));
        if (failures.length > 0) {
            throw new Error(`No value found for ${failures.join(', ')}`);
        }
    }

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
        if (Object.hasOwn(values, from)) {
            exports.push({ to, from, value: values[from] });
        } else {
            missing.push(describe(to, from));
        }
    }
    return { exports, missing };
}
