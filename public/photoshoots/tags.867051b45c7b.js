// A spaced ampersand separates tags. Keep names like R&B intact.
export const tagKey = value => value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const separator = /\s*&(?:\s+|$)/;

export function tags(value) {
    const seen = new Map();
    for (const raw of [value].flat()) {
        if (typeof raw !== 'string') continue;
        for (const text of raw.split(separator)) {
            const key = tagKey(text);
            if (key && !seen.has(key)) seen.set(key, text.trim());
        }
    }
    return [...seen.values()];
}

// The current dropdown edits only the unfinished last tag, including after " &".
export function tagEditor(value) {
    const parts = value.split(separator);
    const query = tagKey(parts.pop());
    const prefix = tags(parts);
    const chosen = new Set(prefix.map(tagKey));
    return {
        matches: item => !chosen.has(tagKey(item)) && tagKey(item).includes(query),
        pick: item => tags([...prefix, item]).join(' & ')
    };
}
