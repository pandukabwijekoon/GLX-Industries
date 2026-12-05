import { useState, useRef, useEffect } from 'react';
import { Globe, Coins, Check, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import {
    useLocaleStore,
    SUPPORTED_LANGUAGES,
    SUPPORTED_CURRENCIES,
} from '../../store/localeStore';
import { useThemeStore, THEME_MODES } from '../../store/themeStore';
import { translate } from '../../i18n/useTranslation';

export default function LocaleCurrencySwitcher({ showCurrency = true, compact = false }) {
    const language = useLocaleStore((s) => s.language);
    const currency = useLocaleStore((s) => s.currency);
    const currencySymbol = useLocaleStore((s) => s.currencySymbol);
    const setLanguage = useLocaleStore((s) => s.setLanguage);
    const setCurrency = useLocaleStore((s) => s.setCurrency);

    const { themeMode } = useThemeStore();
    const isDark = themeMode === THEME_MODES.DARK;
    const isSoft = themeMode === THEME_MODES.SOFT;

    const [openMenu, setOpenMenu] = useState(null); // 'lang' | 'currency' | null
    const containerRef = useRef(null);

    useEffect(() => {
        const handleOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpenMenu(null);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, []);

    const handleLanguageSelect = (langCode) => {
        if (langCode === language) {
            setOpenMenu(null);
            return;
        }
        setLanguage(langCode);
        setOpenMenu(null);
        toast.success(translate('header.languageSwitched', null, langCode));
    };

    const handleCurrencySelect = (curr) => {
        setCurrency(curr.code, curr.symbol);
        setOpenMenu(null);
        toast.success(
            translate('header.currencySwitched', { code: curr.code, symbol: curr.symbol }, language)
        );
    };

    const pillClass = isDark
        ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
        : isSoft
            ? 'bg-slate-200/80 hover:bg-slate-300/80 border-slate-300 text-slate-800'
            : 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-800';

    const dropdownBg = isDark
        ? 'bg-slate-900 border-slate-700 text-white'
        : 'bg-white border-slate-200 text-slate-800';

    const activeLangMeta =
        SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

    return (
        <div
            ref={containerRef}
            data-no-dom-i18n="true"
            className="flex items-center gap-1.5 flex-shrink-0"
        >
            {/* ── Language Switcher (EN / IT) ── */}
            <div className="relative">
                <div
                    className={`inline-flex items-center rounded-xl border p-1 shadow-2xs ${
                        isDark
                            ? 'bg-slate-800 border-slate-700'
                            : isSoft
                                ? 'bg-slate-200/80 border-slate-300'
                                : 'bg-gray-100 border-gray-200'
                    }`}
                    role="group"
                    aria-label="Language switcher"
                >
                    {SUPPORTED_LANGUAGES.map((lang) => {
                        const isActive = language === lang.code;
                        return (
                            <button
                                key={lang.code}
                                type="button"
                                onClick={() => handleLanguageSelect(lang.code)}
                                title={`${lang.nativeLabel} (${lang.short})`}
                                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-extrabold transition-all cursor-pointer min-h-[38px] ${
                                    isActive
                                        ? isDark
                                            ? 'bg-sky-500 text-white shadow-xs'
                                            : 'bg-[#000865] text-white shadow-xs'
                                        : isDark
                                            ? 'text-slate-300 hover:text-white'
                                            : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {!compact && (
                                    <Globe
                                        size={15}
                                        className={`hidden xl:inline ${
                                            isActive ? 'text-white' : 'opacity-70'
                                        }`}
                                    />
                                )}
                                <span>{lang.short}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ── Dynamic Currency Switcher (EUR €, USD $, GBP £, etc.) ── */}
            {showCurrency && (
                <div className="relative">
                    <button
                        type="button"
                        onClick={() =>
                            setOpenMenu((prev) => (prev === 'currency' ? null : 'currency'))
                        }
                        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-xl border transition shadow-2xs cursor-pointer min-h-[46px] ${pillClass}`}
                        title={
                            language === 'it'
                                ? `Valuta attiva: ${currency} (${currencySymbol})`
                                : `Active Currency: ${currency} (${currencySymbol})`
                        }
                    >
                        <Coins
                            size={18}
                            className={isDark ? 'text-emerald-400' : 'text-emerald-600'}
                        />
                        <span className="font-extrabold">{currencySymbol}</span>
                        <span className="hidden sm:inline font-mono text-sm opacity-85">
                            {currency}
                        </span>
                        <ChevronDown size={15} className="opacity-70" />
                    </button>

                    {openMenu === 'currency' && (
                        <div
                            className={`absolute right-0 mt-1.5 w-72 border rounded-xl shadow-xl p-1.5 z-50 animate-in fade-in-50 zoom-in-95 duration-100 max-h-80 overflow-y-auto ${dropdownBg}`}
                        >
                            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {language === 'it'
                                    ? 'Seleziona Valuta di Sistema'
                                    : 'Select System Currency'}
                            </p>
                            <div className="space-y-0.5 mt-0.5">
                                {SUPPORTED_CURRENCIES.map((curr) => {
                                    const isSelected = currency === curr.code;
                                    const displayName =
                                        language === 'it' ? curr.nameIt : curr.name;
                                    return (
                                        <button
                                            key={curr.code}
                                            type="button"
                                            onClick={() => handleCurrencySelect(curr)}
                                            className={`w-full flex items-center justify-between px-3 py-3 text-sm rounded-lg transition cursor-pointer ${
                                                isSelected
                                                    ? 'bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 font-bold'
                                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="w-7 text-center font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded px-1 py-0.5 text-[11px]">
                                                    {curr.symbol}
                                                </span>
                                                <div className="text-left truncate">
                                                    <span className="font-bold">{curr.code}</span>
                                                    <span className="text-slate-400 ml-1.5 text-xs">
                                                        · {displayName}
                                                    </span>
                                                </div>
                                            </div>
                                            {isSelected && (
                                                <Check
                                                    size={14}
                                                    className="text-emerald-600 dark:text-emerald-400 flex-shrink-0"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
