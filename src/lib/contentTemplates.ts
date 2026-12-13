export interface ContentTemplate {
    label: string;
    title: string;
    content: string;
}

export const contentTemplates: ContentTemplate[] = [
    {
        label: "Sitzungsprotokoll",
        title: "Protokoll",
        content: `Anwesenheit:

[agenda]

# TOP I: Begrüßung

Bla Bla

# TOP II:
`,
    },
    {
        label: "Eigenbeleg",
        title: "Eigenbeleg",
        content: `\`\`\`table
Betrag: XX€
Empfänger:
Verwendungszweck:
Datum:
Grund: z.B. "Rechnung verloren"
IBAN: DE...
\`\`\`  
\\
\\
\\
Unterschrift: ______________________________
`,
    },
    {
        // Official BMF template "Bestätigung über Geldzuwendungen/Mitgliedsbeitrag" (§ 5 Abs. 1 Nr. 9 KStG,
        // BMF-Schreiben vom 07.11.2013). Wording and order of the text passages must not be changed.
        // The issuer (Aussteller) comes from the letterhead/sidebar; Finanzamt, StNr., Bescheid date and place are
        // {{placeholders}} filled from the selected org template (see placeholders.ts).
        // Checkboxes are written as [ ] / [x] (the API turns them into drawn boxes).
        // The mandatory "Hinweis" is a footnote, so it is printed in small type at the bottom of the page.
        // Line breaks use two trailing spaces (single break in both pandoc and the marked preview).
        label: "Spendenquittung",
        title: "Bestätigung über Geldzuwendungen",
        content: `im Sinne des § 10b des Einkommensteuergesetzes an eine der in § 5 Abs. 1 Nr. 9 des Körperschaftsteuergesetzes bezeichneten Körperschaften, Personenvereinigungen oder Vermögensmassen[^hinweis]

Name und Anschrift des Zuwendenden: **[Vorname Nachname]**  
**[Straße Hausnummer, PLZ Ort]**

Betrag der Zuwendung – in Ziffern –: **[XX,XX €]**  
– in Buchstaben –: **[Betrag in Worten, z. B. fünfzig]**  
Tag der Zuwendung: **[TT.MM.JJJJ]**

Es handelt sich um den Verzicht auf Erstattung von Aufwendungen:  
Ja [ ] Nein [ ]

[x] Die Einhaltung der satzungsmäßigen Voraussetzungen nach den §§ 51, 59, 60 und 61 AO wurde vom Finanzamt {{taxOffice}}, StNr. {{taxNumber}}, mit Bescheid vom {{taxNoticeDate}} nach § 60a AO gesondert festgestellt. Wir fördern nach unserer Satzung die Jugendhilfe, die Erziehung und die Religion.

Es wird bestätigt, dass die Zuwendung nur zur Förderung der Jugendhilfe, der Erziehung und der Religion verwendet wird.

\\
{{place}}, **[TT.MM.JJJJ]** ________________________  
(Ort, Datum und Unterschrift des Zuwendungsempfängers)

[^hinweis]: Hinweis: Wer vorsätzlich oder grob fahrlässig eine unrichtige Zuwendungsbestätigung erstellt oder veranlasst, dass Zuwendungen nicht zu den in der Zuwendungsbestätigung angegebenen steuerbegünstigten Zwecken verwendet werden, haftet für die entgangene Steuer (§ 10b Abs. 4 EStG, § 9 Abs. 3 KStG, § 9 Nr. 5 GewStG).

    Diese Bestätigung wird nicht als Nachweis für die steuerliche Berücksichtigung der Zuwendung anerkannt, wenn das Datum des Freistellungsbescheides länger als 5 Jahre bzw. das Datum der Feststellung der Einhaltung der satzungsmäßigen Voraussetzungen nach § 60a Abs. 1 AO länger als 3 Jahre seit Ausstellung des Bescheides zurückliegt (§ 63 Abs. 5 AO).
`,
    },
];
