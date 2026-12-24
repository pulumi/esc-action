export function parseBooleanValue(val: string): boolean {
    const trueValue = ['true', 'True', 'TRUE'];
    const falseValue = ['false', 'False', 'FALSE'];
    if (trueValue.includes(val)) {
        return true;
    }
    if (falseValue.includes(val)) {
        return false;
    }

    throw new TypeError(`Value does not meet YAML 1.2 "Core Schema" specification\n` +
        `Support boolean input list: \`true | True | TRUE | false | False | FALSE\``);
}

export function parseFailOnMissing(input: string | undefined): boolean {
    if (!input) {
        return false;
    }
    try {
        return parseBooleanValue(input);
    } catch {
        throw new Error(`Invalid fail-on-missing "${input}": must be true or false`);
    }
}
