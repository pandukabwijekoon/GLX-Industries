import { useCallback } from 'react';
import { useLocaleStore } from '../store/localeStore';
import {
    STRUCTURED_TRANSLATIONS,
    PHRASE_MAP_IT,
    LOWERCASE_PHRASE_MAP_IT,
    PATTERN_RULES_IT,
} from './translations';

/**
 * Strip Sinhala/Tamil script annotations from legacy mixed strings so UI stays clean EN or IT
 */
function stripLegacyScripts(str) {
    if (!str || typeof str !== 'string') return str;
    if (!/[\u0D80-\u0DFF\u0B80-\u0BFF]/.test(str)) return str;
    const cleaned = str
        .replace(/\s*\([^)]*[\u0D80-\u0DFF\u0B80-\u0BFF]+[^)]*\)/g, '')
        .replace(/\s*\/\s*[^/]*[\u0D80-\u0DFF\u0B80-\u0BFF]+.*$/g, '')
        .replace(/[\u0D80-\u0DFF\u0B80-\u0BFF]+/g, '')
        .trim();
    return cleaned || str;
}

/**
 * Replace any hardcoded legacy currency markers "(LKR)", "(Rs.)" in labels with active currency
 */
export function normalizeCurrencyInLabel(str, currencyCode, currencySymbol) {
    if (!str || typeof str !== 'string') return str;
    const code = currencyCode || 'EUR';
    const sym = currencySymbol || '€';
    let out = str;
    if (out.includes('(LKR)')) {
        out = out.replace(/\(LKR\)/g, `(${code})`);
    }
    if (out.includes('(Rs.)') || out.includes('(Rs)')) {
        out = out.replace(/\(Rs\.?\)/g, `(${sym})`);
    }
    if (/\bLKR\s+(?=\d)/.test(out)) {
        out = out.replace(/\bLKR\s+(?=\d)/g, `${sym} `);
    }
    if (/\bRs\.?\s*(?=\d)/.test(out)) {
        out = out.replace(/\bRs\.?\s*(?=\d)/g, `${sym} `);
    }
    return out;
}

function resolveDotKey(obj, keyPath) {
    if (!obj || !keyPath || !keyPath.includes('.')) return undefined;
    const parts = keyPath.split('.');
    let cur = obj;
    for (const part of parts) {
        if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, part)) {
            cur = cur[part];
        } else {
            return undefined;
        }
    }
    return typeof cur === 'string' ? cur : undefined;
}

function interpolate(template, params) {
    if (!params || typeof template !== 'string') return template;
    return template.replace(/\{(\w+)\}/g, (_, k) =>
        params[k] !== undefined && params[k] !== null ? String(params[k]) : `{${k}}`
    );
}

/**
 * Imperative translation function usable anywhere (components, utilities, toast interceptors, validators).
 */
export function translate(keyOrText, params = null, overrideLang = null) {
    if (keyOrText === null || keyOrText === undefined) return '';
    if (typeof keyOrText !== 'string') return keyOrText;

    const state = useLocaleStore.getState();
    const lang = overrideLang || state.language || 'en';
    const currCode = state.currency || 'EUR';
    const currSym = state.currencySymbol || '€';

    // 1. Structured dot-key lookup (e.g., 'mfg.pageTitle', 'pos.checkoutBtn')
    const structuredVal = resolveDotKey(STRUCTURED_TRANSLATIONS[lang], keyOrText);
    if (structuredVal !== undefined) {
        return interpolate(structuredVal, params);
    }
    // Fallback to English structured key if missing in target lang
    if (lang !== 'en') {
        const enStructured = resolveDotKey(STRUCTURED_TRANSLATIONS.en, keyOrText);
        if (enStructured !== undefined) {
            return interpolate(enStructured, params);
        }
    }

    // Normalize currency placeholders & clean legacy script annotations
    const cleanedSource = normalizeCurrencyInLabel(stripLegacyScripts(keyOrText), currCode, currSym);

    if (lang !== 'it') {
        return interpolate(cleanedSource, params);
    }

    const trimmed = cleanedSource.trim();
    if (!trimmed) return cleanedSource;

    // Preserve leading/trailing whitespace
    const leadingWs = cleanedSource.match(/^\s*/)?.[0] || '';
    const trailingWs = cleanedSource.match(/\s*$/)?.[0] || '';

    // 2. Exact match in PHRASE_MAP_IT
    if (PHRASE_MAP_IT[trimmed]) {
        return leadingWs + interpolate(PHRASE_MAP_IT[trimmed], params) + trailingWs;
    }

    // 3. Case-insensitive match in LOWERCASE_PHRASE_MAP_IT
    const lowerMatch = LOWERCASE_PHRASE_MAP_IT[trimmed.toLowerCase()];
    if (lowerMatch) {
        return leadingWs + interpolate(lowerMatch, params) + trailingWs;
    }

    // 4. Handle trailing required asterisk e.g. "Customer Name *" or colon "Discount:"
    if (trimmed.endsWith('*')) {
        const base = trimmed.slice(0, -1).trim();
        const baseTranslated = PHRASE_MAP_IT[base] || LOWERCASE_PHRASE_MAP_IT[base.toLowerCase()];
        if (baseTranslated) {
            return `${leadingWs}${interpolate(baseTranslated, params)} *${trailingWs}`;
        }
    }
    if (trimmed.endsWith(':')) {
        const base = trimmed.slice(0, -1).trim();
        const baseTranslated = PHRASE_MAP_IT[base] || LOWERCASE_PHRASE_MAP_IT[base.toLowerCase()];
        if (baseTranslated) {
            return `${leadingWs}${interpolate(baseTranslated, params)}:${trailingWs}`;
        }
    }

    // 5. Dynamic pattern rules
    for (const rule of PATTERN_RULES_IT) {
        if (rule.regex.test(trimmed)) {
            const replaced = trimmed.replace(rule.regex, rule.replace);
            return leadingWs + interpolate(replaced, params) + trailingWs;
        }
    }

    return interpolate(cleanedSource, params);
}

/**
 * Reactive React hook for multi-language translation (EN / IT).
 */
export function useTranslation() {
    const language = useLocaleStore((s) => s.language);
    const currency = useLocaleStore((s) => s.currency);
    const currencySymbol = useLocaleStore((s) => s.currencySymbol);
    const setLanguage = useLocaleStore((s) => s.setLanguage);
    const toggleLanguage = useLocaleStore((s) => s.toggleLanguage);

    const t = useCallback(
        (keyOrText, params = null) => translate(keyOrText, params, language),
        // Include currency & currencySymbol so labels with dynamic currency re-translate reactively
        [language, currency, currencySymbol]
    );

    return {
        t,
        language,
        isItalian: language === 'it',
        setLanguage,
        toggleLanguage,
    };
}
