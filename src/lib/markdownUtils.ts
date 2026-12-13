import { type Tokens, Marked } from 'marked';

// FNV-1a 32-bit hash — matches name_coloring.lua exactly.
// Uses BigInt for the multiplication step to avoid float precision loss.
function fnv1a32(str: string): number {
    let hash = BigInt(2166136261);
    const FNV_PRIME = BigInt(16777619);
    const MOD32 = BigInt(4294967296);
    for (let i = 0; i < str.length; i++) {
        hash = hash ^ BigInt(str.charCodeAt(i));
        hash = (hash * FNV_PRIME) % MOD32;
    }
    return Number(hash);
}

// HSL→RGB matching hsl_to_rgb in name_coloring.lua.
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    function hue2rgb(p: number, q: number, t: number): number {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    }
    let r, g, b;
    if (s === 0) {
        r = g = b = l;
    } else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// Replicates generate_latex_highlight — same hash decomposition and HSL ranges.
function getNameColor(name: string): string {
    const hash = fnv1a32(name.toLowerCase());
    const h = (hash % 360) / 360;
    const sByte = Math.floor(hash / 360) % 256;
    const lByte = Math.floor(hash / (360 * 256)) % 256;
    const s = 0.65 + (sByte / 255) * 0.35; // 0.65–1.0
    const l = 0.60 + (lByte / 255) * 0.25; // 0.60–0.85
    const [r, g, b] = hslToRgb(h, s, l);
    return `rgb(${r}, ${g}, ${b})`;
}

// Minimal YAML parser covering the subset used by the table filter:
//   key: scalar value
//   key:
//     - list item
// Preserves insertion order to match the lua filter's ordered_keys behaviour.
function parseSimpleYaml(text: string): Array<{ key: string; value: string | string[] }> {
    const lines = text.split('\n');
    const result: Array<{ key: string; value: string | string[] }> = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        const keyMatch = line.match(/^([^:]+):\s*(.*)$/);
        if (keyMatch) {
            const key = keyMatch[1].trim();
            const inline = keyMatch[2].trim();
            if (!inline) {
                // Collect indented list items
                const items: string[] = [];
                while (i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) {
                    i++;
                    items.push(lines[i].replace(/^\s+-\s+/, '').trim());
                }
                result.push({ key, value: items.length ? items : '' });
            } else {
                result.push({ key, value: inline });
            }
        }
        i++;
    }
    return result;
}

// Replicates insert_metadata_table: two-column table, value bolded, lists joined with ", ".
function renderTableBlock(content: string): string {
    const entries = parseSimpleYaml(content.trim());
    if (entries.length === 0) return `<pre>${content}</pre>`;

    const rows = entries.map(({ key, value }) => {
        const displayValue = Array.isArray(value) ? value.join(', ') : value;
        return `<tr><td class="meta-key">${key}:</td><td><strong>${displayValue}</strong></td></tr>`;
    });
    return `<table class="metadata-table"><tbody>${rows.join('')}</tbody></table>`;
}

// Module-level counters, reset before each parse so $derived re-renders stay consistent.
let headingCounters = [0, 0, 0, 0, 0, 0];
let tocList = "";
// Footnotes ([^id] references, "[^id]: text" definitions) as supported by pandoc in the PDF.
// Reset before each parse, like the counters above.
let footnoteIds = new Set<string>();      // ids that have a definition (references without one stay literal, as in pandoc)
let footnoteNumbers = new Map<string, number>();
let footnoteHtml = new Map<string, string>();
const marked = new Marked();

const footnoteDefStart = /^\[\^([^\]\s]+)\]:[ \t]*/;

// Splits a footnote definition off the start of src. Like pandoc, it continues over directly following
// lines and over further paragraphs indented by 4 spaces or a tab.
function splitFootnoteDef(src: string): { raw: string; id: string; text: string } | undefined {
    const first = footnoteDefStart.exec(src);
    if (!first) return undefined;
    const lines = src.split("\n");
    const body = [lines[0].slice(first[0].length)];
    let end = 1;
    let i = 1;
    while (i < lines.length) {
        const line = lines[i];
        if (line.trim() === "") {
            // blank lines: only part of the footnote if an indented paragraph follows
            let j = i;
            while (j < lines.length && lines[j].trim() === "") j++;
            if (j < lines.length && /^( {4}|\t)/.test(lines[j])) {
                for (let k = i; k < j; k++) body.push("");
                i = j;
                continue;
            }
            break;
        }
        if (footnoteDefStart.test(line)) break;
        body.push(line.replace(/^( {4}|\t)/, ""));
        i++;
        end = i;
    }
    const raw = lines.slice(0, end).join("\n") + (end < lines.length ? "\n" : "");
    return { raw, id: first[1], text: body.join("\n") };
}

marked.use({
    extensions: [
        {
            name: 'footnoteDef',
            level: 'block',
            start(src: string) {
                return src.match(/^\[\^[^\]\s]+\]:/m)?.index;
            },
            tokenizer(src: string) {
                const def = splitFootnoteDef(src);
                if (def) {
                    return {
                        type: 'footnoteDef',
                        raw: def.raw,
                        id: def.id,
                        tokens: this.lexer.blockTokens(def.text, []),
                    };
                }
            },
            renderer(token) {
                // collected here, output at the end of the document (see renderMarkdown)
                if (!footnoteHtml.has(token.id as string)) {
                    footnoteHtml.set(token.id as string, this.parser.parse(token.tokens ?? []));
                }
                return '';
            }
        },
        {
            name: 'footnoteRef',
            level: 'inline',
            start(src: string) { return src.indexOf('[^'); },
            tokenizer(src: string) {
                const match = /^\[\^([^\]\s]+)\]/.exec(src);
                if (match && footnoteIds.has(match[1])) {
                    return {
                        type: 'footnoteRef',
                        raw: match[0],
                        id: match[1],
                    };
                }
            },
            renderer(token) {
                const id = token.id as string;
                if (!footnoteNumbers.has(id)) footnoteNumbers.set(id, footnoteNumbers.size + 1);
                return `<sup class="footnote-ref">${footnoteNumbers.get(id)}</sup>`;
            }
        },
        {
            name: 'atName',
            level: 'inline',
            start(src: string) { return src.indexOf('@'); },
            tokenizer(src: string) {
                // Matches @Word (alphanum/hyphen/underscore), captures trailing punctuation
                const match = /^@([A-Za-z0-9][A-Za-z0-9\-_]*)([^A-Za-z0-9\-_@]*)/.exec(src);
                if (match) {
                    return {
                        type: 'atName',
                        raw: match[0],
                        id: match[1],
                        punct: match[2],
                    };
                }
            },
            renderer(token) {
                const bg = getNameColor(token.id as string);
                const displayName = (token.id as string).replace(/_/g, '\u00a0'); // underscore → non-breaking space
                const box = `<span class="at-name" style="background:${bg};color:#000">${displayName}</span>`;
                return token.punct ? box + token.punct : box;
            }
        },
        {
            name: 'toc',
            level: 'block',
            start(src: string) {
                return src.match(/^\s*\[(toc|agenda)]\s*$/m)?.index ?? -1;
            },
            tokenizer(src: string) {
                const match = /^\s*\[(toc|agenda)]\s*(?:\n|$)/.exec(src);
                if (match) {
                    return {
                        type: 'toc',
                        raw: match[0],
                    };
                }
            },
            renderer(token) {
                return `<div class="latex-toc"><div class="latex-toc-title">Tagesordnung</div><ul class="latex-toc-list">${tocList}</ul></div>`;
            }
        }
    ],
    renderer: {
        code({ text, lang }) {
            if (lang === 'table') {
                return renderTableBlock(text);
            }
            return false;
        },
        heading({ text, depth }) {
            //const isUnnumbered = /\s*\{[^}]*\}\s*$/.test(text);
            const isUnnumbered = true // TODO: figure out, whether we want to add numbering?
            const clean = text.replace(/\s*\{[^}]*\}\s*$/, '').trim();
            if (isUnnumbered) {
                return `<h${depth}>${clean}</h${depth}>\n`;
            }
            // Increment counter at this depth, reset all deeper levels
            headingCounters[depth - 1]++;
            for (let i = depth; i < 6; i++) headingCounters[i] = 0;
            const num = headingCounters.slice(0, depth).filter((_, i) => i < depth).join('.');
            return `<h${depth}><span class="heading-num">${num}</span> ${clean}</h${depth}>\n`;
        }
    }
});

/**
 * Turns "[ ]" into ☐ and "[x]"/"[X]" into ☒, so checkboxes can be typed as plain text.
 * Not when followed by "(", "[" or ":", which would make it a link or reference.
 * Preview only: the API does the same with its lua filter checkboxes.lua.
 */
function expandCheckboxes(content: string): string {
    return content.replace(/\[([ xX])\](?![(\[:])/g, (_, c: string) => (c === ' ' ? '☐' : '☒'));
}

export function renderMarkdown(content: string): string {
    content = expandCheckboxes(content);
    headingCounters = [0, 0, 0, 0, 0, 0];
    footnoteIds = new Set([...content.matchAll(/^\[\^([^\]\s]+)\]:/gm)].map(m => m[1]));
    footnoteNumbers = new Map();
    footnoteHtml = new Map();
    const tokens = marked.lexer(content);
    tocList = tokens
        .filter(t => t.type === "heading" && t.depth == 1)
        .reduce((acc, t) => {
            const tH = t as Tokens.Heading
            return acc + `
                <li>
                  <span class="latex-toc-text">${tH.text}</span>
                </li>`
        }, "");
    const html = marked.parser(tokens) as string;
    // like pandoc: only referenced footnotes are output, numbered in order of their first reference
    const footnotes = [...footnoteNumbers.keys()]
        .map(id => `<li>${footnoteHtml.get(id) ?? ''}</li>`)
        .join('');
    return footnotes ? `${html}<section class="footnotes"><ol>${footnotes}</ol></section>` : html;
}
