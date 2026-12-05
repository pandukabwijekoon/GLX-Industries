import { useCallback } from 'react';
import {
    useLocaleStore,
    SUPPORTED_CURRENCIES,
    findCurrencyMeta,
} from '../store/localeStore';

/**
 * Imperative currency formatter that reads the active system currency & language
 * from useLocaleStore (usable inside utility functions, PDF exporters, and components).
 */
export function formatCurrency(value, options = {}) {
    const state = useLocaleStore.getState();
    const currencyCode = String(options.currency || state.currency || 'EUR').toUpperCase();
    const meta = findCurrencyMeta(currencyCode);
    const symbol = options.currencySymbol || (options.currency ? meta.symbol : state.currencySymbol) || meta.symbol;
    const lang = options.language || state.language || 'en';

    const defaultDecimals = meta.decimals !== undefined ? meta.decimals : 2;
    const minDec = options.minimumFractionDigits !== undefined ? options.minimumFractionDigits : defaultDecimals;
    const maxDec = options.maximumFractionDigits !== undefined ? options.maximumFractionDigits : Math.max(minDec, defaultDecimals);

    const numeric = Number(value);
    const safeVal = Number.isFinite(numeric) ? numeric : 0;
    const isNegative = safeVal < 0;
    const absVal = Math.abs(safeVal);

    const numberLocale = lang === 'it' ? 'it-IT' : 'en-US';
    const formattedNumber = absVal.toLocaleString(numberLocale, {
        minimumFractionDigits: minDec,
        maximumFractionDigits: maxDec,
    });

    if (options.useCode) {
        return `${isNegative ? '-' : ''}${currencyCode} ${formattedNumber}`;
    }

    const needsSpace = symbol.length > 1 && !symbol.endsWith(' ');
    const prefix = needsSpace ? `${symbol} ` : `${symbol} `;
    return `${isNegative ? '-' : ''}${prefix}${formattedNumber}`;
}

/**
 * Compact currency formatter for KPI cards and chart axes (e.g. € 12.5k, € 1.4M).
 */
export function formatCompactCurrency(value, options = {}) {
    const state = useLocaleStore.getState();
    const symbol = options.currencySymbol || state.currencySymbol || '€';
    const numeric = Number(value);
    const safeVal = Number.isFinite(numeric) ? numeric : 0;
    const sign = safeVal < 0 ? '-' : '';
    const abs = Math.abs(safeVal);

    if (abs >= 1_000_000) {
        return `${sign}${symbol} ${(abs / 1_000_000).toFixed(1)}M`;
    }
    if (abs >= 1_000) {
        return `${sign}${symbol} ${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return formatCurrency(safeVal, { minimumFractionDigits: 0, maximumFractionDigits: 2, ...options });
}

export function getCurrencyCode() {
    return useLocaleStore.getState().currency || 'EUR';
}

export function getCurrencySymbol() {
    return useLocaleStore.getState().currencySymbol || '€';
}

const CURRENCY_WORDS = {
    EUR: { en: ['Euro', 'Cents'], it: ['Euro', 'centesimi'] },
    USD: { en: ['US Dollars', 'Cents'], it: ['Dollari USA', 'centesimi'] },
    GBP: { en: ['British Pounds', 'Pence'], it: ['Sterline Britanniche', 'pence'] },
    CHF: { en: ['Swiss Francs', 'Rappen'], it: ['Franchi Svizzeri', 'centesimi'] },
    CAD: { en: ['Canadian Dollars', 'Cents'], it: ['Dollari Canadesi', 'centesimi'] },
    AUD: { en: ['Australian Dollars', 'Cents'], it: ['Dollari Australiani', 'centesimi'] },
    JPY: { en: ['Japanese Yen', 'Sen'], it: ['Yen Giapponesi', 'sen'] },
    AED: { en: ['UAE Dirhams', 'Fils'], it: ['Dirham EAU', 'fils'] },
    LKR: { en: ['Sri Lankan Rupees', 'Cents'], it: ['Rupie dello Sri Lanka', 'centesimi'] },
};

const ITALIAN_UNITS = [
    '', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove',
    'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici',
    'diciassette', 'diciotto', 'diciannove',
];
const ITALIAN_TENS = [
    '', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta',
];

function numberToItalianWords(n) {
    if (n === 0) return 'zero';
    if (n < 20) return ITALIAN_UNITS[n];
    if (n < 100) {
        const ten = Math.floor(n / 10);
        const unit = n % 10;
        let base = ITALIAN_TENS[ten];
        if (unit === 1 || unit === 8) base = base.slice(0, -1);
        const unitWord = unit === 3 ? 'tré' : ITALIAN_UNITS[unit];
        return base + unitWord;
    }
    if (n < 1000) {
        const hund = Math.floor(n / 100);
        const rem = n % 100;
        let prefix = hund === 1 ? 'cento' : `${ITALIAN_UNITS[hund]}cento`;
        if (rem >= 80 && rem < 90) prefix = prefix.slice(0, -1);
        return prefix + (rem > 0 ? numberToItalianWords(rem) : '');
    }
    if (n < 1_000_000) {
        const thou = Math.floor(n / 1000);
        const rem = n % 1000;
        const prefix = thou === 1 ? 'mille' : `${numberToItalianWords(thou)}mila`;
        return prefix + (rem > 0 ? numberToItalianWords(rem) : '');
    }
    if (n < 1_000_000_000) {
        const mil = Math.floor(n / 1_000_000);
        const rem = n % 1_000_000;
        const prefix = mil === 1 ? 'un milione' : `${numberToItalianWords(mil)} milioni`;
        return prefix + (rem > 0 ? ` ${numberToItalianWords(rem)}` : '');
    }
    return n.toLocaleString('it-IT');
}

export function numberToCurrencyWords(amount, overrideCurrency, overrideLanguage) {
    const state = useLocaleStore.getState();
    const code = String(overrideCurrency || state.currency || 'EUR').toUpperCase();
    const lang = String(overrideLanguage || state.language || 'en').toLowerCase();
    const isIt = lang === 'it';
    const [majorUnit, minorUnit] =
        CURRENCY_WORDS[code]?.[isIt ? 'it' : 'en'] || [code, isIt ? 'centesimi' : 'Cents'];

    const absVal = Math.abs(Number(amount) || 0);
    const whole = Math.floor(absVal);
    const cents = Math.round((absVal - whole) * 100);

    if (isIt) {
        const words = numberToItalianWords(whole);
        const capWords = words.charAt(0).toUpperCase() + words.slice(1);
        return `${majorUnit} ${capWords}/${String(cents).padStart(2, '0')}`;
    }

    if (whole === 0 && cents === 0) return `Zero ${majorUnit} Only`;

    const a = [
        '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
    ];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n) => {
        if (n < 20) return a[n];
        if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ` ${a[n % 10]}` : '');
        if (n < 1000) return `${inWords(Math.floor(n / 100))} Hundred${n % 100 !== 0 ? ` and ${inWords(n % 100)}` : ''}`;
        if (n < 1_000_000) return `${inWords(Math.floor(n / 1000))} Thousand${n % 1000 !== 0 ? ` ${inWords(n % 1000)}` : ''}`;
        if (n < 1_000_000_000) return `${inWords(Math.floor(n / 1_000_000))} Million${n % 1_000_000 !== 0 ? ` ${inWords(n % 1_000_000)}` : ''}`;
        return `${inWords(Math.floor(n / 1_000_000_000))} Billion${n % 1_000_000_000 !== 0 ? ` ${inWords(n % 1_000_000_000)}` : ''}`;
    };

    let result = `${majorUnit} ${whole > 0 ? inWords(whole) : 'Zero'}`;
    if (cents > 0) {
        result += ` and ${inWords(cents)} ${minorUnit}`;
    }
    return `${result} Only`;
}

/**
 * Reactive React hook for currency formatting & switching.
 * Any component calling useCurrency() automatically re-renders when currency or language changes.
 */
export function useCurrency() {
    const currency = useLocaleStore((s) => s.currency);
    const currencySymbol = useLocaleStore((s) => s.currencySymbol);
    const language = useLocaleStore((s) => s.language);
    const setCurrency = useLocaleStore((s) => s.setCurrency);

    const fmt = useCallback(
        (val, opts = {}) =>
            formatCurrency(val, {
                currency,
                currencySymbol,
                language,
                ...opts,
            }),
        [currency, currencySymbol, language]
    );

    const fmtCompact = useCallback(
        (val, opts = {}) =>
            formatCompactCurrency(val, {
                currency,
                currencySymbol,
                language,
                ...opts,
            }),
        [currency, currencySymbol, language]
    );

    const toWords = useCallback(
        (val) => numberToCurrencyWords(val, currency, language),
        [currency, language]
    );

    return {
        currency,
        currencySymbol,
        language,
        formatCurrency: fmt,
        fmt,
        formatCompactCurrency: fmtCompact,
        fmtShort: fmtCompact,
        numberToCurrencyWords: toWords,
        setCurrency,
        currencies: SUPPORTED_CURRENCIES,
    };
}
