import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../api/axios';

export const SUPPORTED_LANGUAGES = [
    { code: 'en', label: 'English', nativeLabel: 'English', short: 'EN', flag: '🇬🇧' },
    { code: 'it', label: 'Italian', nativeLabel: 'Italiano', short: 'IT', flag: '🇮🇹' },
];

export const SUPPORTED_CURRENCIES = [
    { code: 'EUR', symbol: '€', name: 'Euro', nameIt: 'Euro', locale: 'it-IT', symbolPosition: 'prefix' },
    { code: 'USD', symbol: '$', name: 'US Dollar', nameIt: 'Dollaro USA', locale: 'en-US', symbolPosition: 'prefix' },
    { code: 'GBP', symbol: '£', name: 'British Pound', nameIt: 'Sterlina Britannica', locale: 'en-GB', symbolPosition: 'prefix' },
    { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', nameIt: 'Franco Svizzero', locale: 'it-CH', symbolPosition: 'prefix' },
    { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', nameIt: 'Dollaro Canadese', locale: 'en-CA', symbolPosition: 'prefix' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', nameIt: 'Dollaro Australiano', locale: 'en-AU', symbolPosition: 'prefix' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen', nameIt: 'Yen Giapponese', locale: 'ja-JP', symbolPosition: 'prefix', decimals: 0 },
    { code: 'AED', symbol: 'AED', name: 'UAE Dirham', nameIt: 'Dirham EAU', locale: 'en-AE', symbolPosition: 'prefix' },
    { code: 'LKR', symbol: 'Rs.', name: 'Sri Lankan Rupee', nameIt: 'Rupia dello Sri Lanka', locale: 'en-LK', symbolPosition: 'prefix' },
];

export const findCurrencyMeta = (code) => {
    const upper = String(code || 'EUR').trim().toUpperCase();
    return (
        SUPPORTED_CURRENCIES.find((c) => c.code === upper) || {
            code: upper,
            symbol: upper,
            name: upper,
            nameIt: upper,
            locale: 'en-US',
            symbolPosition: 'prefix',
        }
    );
};

const syncBackendLocalization = (payload) => {
    try {
        const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('token'));
        if (hasToken) {
            api.patch('/settings/localization', payload).catch(() => {});
        }
    } catch (_) {}
};

const applyDocumentLang = (lang) => {
    if (typeof document !== 'undefined') {
        document.documentElement.lang = lang === 'it' ? 'it' : 'en';
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('glx-locale-change', { detail: { lang } }));
    }
};

export const useLocaleStore = create(
    persist(
        (set, get) => ({
            language: 'en',
            currency: 'EUR',
            currencySymbol: '€',
            userCustomizedCurrency: false,
            userCustomizedLanguage: false,

            setLanguage: (lang, options = { syncBackend: true }) => {
                const normalized = String(lang || 'en').toLowerCase() === 'it' ? 'it' : 'en';
                applyDocumentLang(normalized);
                set({ language: normalized, userCustomizedLanguage: true });
                if (options?.syncBackend !== false) {
                    syncBackendLocalization({ language: normalized });
                }
            },

            toggleLanguage: () => {
                const next = get().language === 'it' ? 'en' : 'it';
                get().setLanguage(next);
            },

            setCurrency: (currencyCode, customSymbol, options = { syncBackend: true }) => {
                const meta = findCurrencyMeta(currencyCode);
                const resolvedSymbol = customSymbol ? String(customSymbol).trim() : meta.symbol;
                set({
                    currency: meta.code,
                    currencySymbol: resolvedSymbol,
                    userCustomizedCurrency: true,
                });
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                        new CustomEvent('glx-locale-change', {
                            detail: { currency: meta.code, currencySymbol: resolvedSymbol },
                        })
                    );
                }
                if (options?.syncBackend !== false) {
                    syncBackendLocalization({
                        currency: meta.code,
                        currencySymbol: resolvedSymbol,
                    });
                }
            },

            syncFromServerSettings: (settings) => {
                if (!settings) return;
                const state = get();
                const updates = {};

                if (!state.userCustomizedLanguage && settings.language && ['en', 'it'].includes(settings.language)) {
                    updates.language = settings.language;
                    applyDocumentLang(settings.language);
                }

                // Only adopt server currency automatically if user hasn't explicitly chosen one locally
                // and ignore unmigrated legacy LKR default unless explicitly chosen by user
                if (
                    !state.userCustomizedCurrency &&
                    settings.currency &&
                    settings.currency.toUpperCase() !== 'LKR'
                ) {
                    const meta = findCurrencyMeta(settings.currency);
                    updates.currency = meta.code;
                    updates.currencySymbol = settings.currencySymbol || meta.symbol;
                }

                if (Object.keys(updates).length > 0) {
                    set(updates);
                }
            },
        }),
        {
            name: 'glx-locale-storage',
            onRehydrateStorage: () => (state) => {
                if (state?.language) {
                    applyDocumentLang(state.language);
                }
            },
        }
    )
);

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
        const raw = JSON.parse(localStorage.getItem('glx-locale-storage') || '{}');
        const lang = raw?.state?.language === 'it' ? 'it' : 'en';
        document.documentElement.lang = lang;
    } catch (_) {}
}
