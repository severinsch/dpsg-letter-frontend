import type {LetterConfigModel} from "../api";
import templateConfigUntyped from "../config/templates.json";

// Optional org template fields that are not part of the letter model sent to the API.
// They are only used for {{placeholders}} in the content (see placeholders.ts).
export const orgOnlyFieldKeys = [
    "taxOffice",     // Finanzamt, e.g. "Freising"
    "taxNumber",     // Steuernummer, e.g. "115/107/12345 K03"
    "taxNoticeDate", // date of the notice (Bescheid) under § 60a AO, e.g. "23.11.2026"
] as const;
export type OrgOnlyFields = Partial<Record<typeof orgOnlyFieldKeys[number], string>>;

export type OrgTemplate = Partial<LetterConfigModel> & OrgOnlyFields;

interface TemplateConfig {
    langenbach: OrgTemplate;
    freising: OrgTemplate;
    moosburg: OrgTemplate;
    bezirk_fs: OrgTemplate;
}

const templateConfig: TemplateConfig = templateConfigUntyped as TemplateConfig;

function getNestedValue(obj: object, compositeKey: string): any {
    return compositeKey.split('.').reduce((acc, key) => {
        if (acc && key in acc) {
            return acc[key as keyof typeof acc];
        }
        return acc;
    }, obj);
}

export function validateModel(formData: LetterConfigModel): string | null {
    // check if all required fields are filled
    for (const field of requiredFields) {
        const value = getNestedValue(formData, field);
        if (!value) {
            // require e.g. bankInformation.bankName only if bankInformation is present
            if(field.includes(".") && formData[field.split(".").at(0) as keyof LetterConfigModel] == null) {
                continue
            }
            const missingName = getNestedValue(fieldMapping, field);
            return `"${missingName}" is required. Did you select a template?`;
        }
    }
    if (formData.people.length < 2) return "At least 2 people are required";
    for (const person of formData.people) {
        if (!person.name || !person.role) return "Each person must have a name and role";
    }
    return null;
}

// field to german name mapping
export const fieldMapping = {
    title: "Titel",
    content: "Inhalt",
    logo: "Logo",
    organizationName: "Stammes Name",
    place: "Ort",
    address: "Addresse",
    bankInformation: {
        bankName: "Bank Name",
        iban: "IBAN",
        orgName: "Org Name",
    },
    date: "Datum",
    includeFrontPage: "Titelseite anfügen",
    includeHolidayLawPage: "Feiertagsgesetz anfügen",
    includeSignUp: "Anmeldung anfügen",
    signUpIncludeAbroadClause: "Auslandsaufenthalt",
    people: "Personen",
}

const requiredFields = [
    "title",
    "content",
    "organizationName",
    "place",
    "address",
    // bankInformation is optional, but if it is present all sub fields are required
    "bankInformation.bankName",
    "bankInformation.iban",
    "bankInformation.orgName",
    "people",
]

export const emptyModel: LetterConfigModel = {
    title: "",
    content: "",
    logo: "DPSG",
    organizationName: "",
    place: "",
    address: "",
    bankInformation: {
        bankName: "",
        iban: "",
        orgName: "",
    },
    date: new Date(),
    includeFrontPage: true,
    includeHolidayLawPage: false,
    includeSignUp: false,
    includeTableOfContents: true,
    signUpIncludeAbroadClause: false,
    people: [],
}

function withoutOrgOnlyFields(template: OrgTemplate): Partial<LetterConfigModel> {
    const model: OrgTemplate = {...template};
    for (const key of orgOnlyFieldKeys) delete model[key];
    return model;
}

// org-only fields (tax data etc.) of a template, for placeholder substitution
export function getOrgOnlyFields(templateName: string | unknown): OrgOnlyFields {
    if (typeof templateName !== "string") return {};
    const template = templates[templateName] || {};
    const fields: OrgOnlyFields = {};
    for (const key of orgOnlyFieldKeys) {
        if (template[key] !== undefined) fields[key] = template[key];
    }
    return fields;
}

// Function to apply a template to the form
export function applyTemplate(templateName: string | unknown, formData: LetterConfigModel): LetterConfigModel {
    if (typeof templateName !== "string") return formData;
    const selectedTemplate = withoutOrgOnlyFields(templates[templateName] || {});
    return {
        ...emptyModel,
        ...selectedTemplate,
        content: formData.content,
        title: formData.title,
        includeSignUp: formData.includeSignUp,
        includeTableOfContents: formData.includeTableOfContents,
    }
}

// this is temporary until proper authentication and user management is implemented
const langenbachTemplate = templateConfig["langenbach"]
const freisingTemplate = templateConfig["freising"]
const moosburgTemplate = templateConfig["moosburg"]
const bezirkFSTemplate = templateConfig["bezirk_fs"]

const defaultTemplate: OrgTemplate = {
    logo: "DPSG",
    organizationName: "DPSG",
}

const templates: { [key: string]: OrgTemplate } = {
    Langenbach: langenbachTemplate,
    Freising: freisingTemplate,
    Moosburg: moosburgTemplate,
    BezirkFS: bezirkFSTemplate,
    Custom: defaultTemplate,
};