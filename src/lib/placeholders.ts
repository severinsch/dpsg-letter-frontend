// Placeholders like {{taxNumber}} in the title/content are replaced by values of the selected org template
// (Vorlage, e.g. Langenbach) and the current form data. Substitution happens at render/submit time, so switching
// the org template updates the preview, and the API only ever receives the resolved text.
//
// Syntax: {{fieldName}} or {{nested.field}} (e.g. {{bankInformation.iban}}), whitespace inside the braces is allowed.
// Double curly braces do not occur in the other markdown syntax used here ([toc], [ ]/[x], [^fn], **[TT.MM.JJJJ]**).

export interface PlaceholderField {
    name: string;
    label: string;
}

// documented fields (shown in the help and used for error messages); any other scalar field of the form data or
// org template can be used as well
export const placeholderFields: PlaceholderField[] = [
    {name: "organizationName", label: "Name des Stammes"},
    {name: "place", label: "Ort"},
    {name: "address", label: "Adresse"},
    {name: "website", label: "Website"},
    {name: "date", label: "Datum des Briefs"},
    {name: "bankInformation.orgName", label: "Kontoinhaber"},
    {name: "bankInformation.bankName", label: "Bank"},
    {name: "bankInformation.iban", label: "IBAN"},
    {name: "taxOffice", label: "Finanzamt"},
    {name: "taxNumber", label: "Steuernummer"},
    {name: "taxNoticeDate", label: "Datum des Bescheids nach § 60a AO"},
];

export type PlaceholderProblemReason = "missing" | "unknown";

export interface PlaceholderProblem {
    name: string;
    reason: PlaceholderProblemReason;
}

const PLACEHOLDER = /\{\{([^{}\n]*)\}\}/g;
const VALID_NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*$/;

function lookup(values: object, name: string): unknown {
    let current: unknown = values;
    for (const key of name.split(".")) {
        if (current === null || typeof current !== "object" || !Object.hasOwn(current, key)) return undefined;
        current = (current as Record<string, unknown>)[key];
    }
    return current;
}

function formatValue(value: unknown): string | undefined {
    if (typeof value === "string") return value.trim() === "" ? undefined : value;
    if (typeof value === "number") return String(value);
    if (value instanceof Date && !isNaN(value.getTime())) {
        return value.toLocaleDateString("de-DE", {day: "2-digit", month: "2-digit", year: "numeric"});
    }
    // undefined, null, booleans, objects and arrays cannot be inserted as text
    return undefined;
}

/**
 * Replaces all {{name}} placeholders in text with the corresponding values.
 * Placeholders that cannot be resolved are replaced by the result of onProblem (default: left unchanged)
 * and reported in problems (each name once).
 */
export function substitutePlaceholders(
    text: string,
    values: object,
    onProblem: (placeholder: string, problem: PlaceholderProblem) => string = (placeholder) => placeholder,
): { text: string; problems: PlaceholderProblem[] } {
    const problems = new Map<string, PlaceholderProblem>();
    const result = text.replace(PLACEHOLDER, (placeholder: string, rawName: string) => {
        const name = rawName.trim();
        const value = VALID_NAME.test(name) ? formatValue(lookup(values, name)) : undefined;
        if (value !== undefined) return value;
        const known = placeholderFields.some((f) => f.name === name) || (VALID_NAME.test(name) && lookup(values, name) !== undefined);
        const problem: PlaceholderProblem = {name, reason: known ? "missing" : "unknown"};
        if (!problems.has(name)) problems.set(name, problem);
        return onProblem(placeholder, problem);
    });
    return {text: result, problems: [...problems.values()]};
}

function describe(problem: PlaceholderProblem): string {
    const field = placeholderFields.find((f) => f.name === problem.name);
    const placeholder = `{{${problem.name}}}`;
    return field ? `${field.label} (${placeholder})` : placeholder;
}

/** German error message for the error dialog, or null if there are no problems. */
export function placeholderErrorMessage(problems: PlaceholderProblem[]): string | null {
    if (problems.length === 0) return null;
    const missing = problems.filter((p) => p.reason === "missing").map(describe);
    const unknown = problems.filter((p) => p.reason === "unknown").map(describe);
    const parts: string[] = [];
    if (missing.length) {
        parts.push(`Für die gewählte Vorlage fehlen Werte für: ${missing.join(", ")}. ` +
            `Bitte die passende Vorlage wählen oder die Werte in der Vorlage ergänzen.`);
    }
    if (unknown.length) {
        parts.push(`Unbekannte Platzhalter: ${unknown.join(", ")}. Bitte die Schreibweise prüfen (siehe Formatierungsregeln).`);
    }
    return `Der Brief enthält Platzhalter, die nicht ausgefüllt werden können. ${parts.join(" ")}`;
}

/** Replacement for unresolved placeholders in the HTML preview: highlighted, with a tooltip. */
export function previewProblemMarker(placeholder: string, problem: PlaceholderProblem): string {
    const title = problem.reason === "missing" ? "Wert fehlt in der gewählten Vorlage" : "Unbekannter Platzhalter";
    const escaped = placeholder.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<span class="placeholder-problem" title="${title}">${escaped}</span>`;
}
