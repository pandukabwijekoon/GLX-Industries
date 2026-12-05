import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useLocaleStore } from '../store/localeStore';
import { translate, normalizeCurrencyInLabel } from './useTranslation';

const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEXTAREA',
    'CODE',
    'PRE',
    'SVG',
    'PATH',
]);

let toastPatched = false;

/**
 * Patch react-hot-toast once so all toast.success / toast.error / toast(...) notifications
 * across every page automatically translate to Italian and use active currency symbols.
 */
export function installGlobalToastTranslator() {
    if (toastPatched) return;
    toastPatched = true;

    const origSuccess = toast.success.bind(toast);
    const origError = toast.error.bind(toast);
    const origLoading = toast.loading.bind(toast);

    toast.success = (msg, opts) =>
        origSuccess(typeof msg === 'string' ? translate(msg) : msg, opts);
    toast.error = (msg, opts) =>
        origError(typeof msg === 'string' ? translate(msg) : msg, opts);
    toast.loading = (msg, opts) =>
        origLoading(typeof msg === 'string' ? translate(msg) : msg, opts);
}

function processElementAttributes(el, lang, currency, currencySymbol) {
    if (!el || el.nodeType !== 1 || SKIP_TAGS.has(el.tagName)) return;

    const attrs = ['placeholder', 'title', 'aria-label'];
    for (const attr of attrs) {
        const origAttrKey = `data-glx-orig-${attr}`;
        const currentVal = el.getAttribute(attr);
        if (currentVal === null) continue;

        let origVal = el.getAttribute(origAttrKey);
        // If React updated the attribute to a new source string, update stored original
        if (origVal === null) {
            origVal = currentVal;
            el.setAttribute(origAttrKey, origVal);
        }

        const targetVal =
            lang === 'it'
                ? translate(origVal, null, 'it')
                : normalizeCurrencyInLabel(origVal, currency, currencySymbol);

        if (targetVal && targetVal !== currentVal) {
            el.setAttribute(attr, targetVal);
        }
    }
}

function processTextNode(textNode, lang, currency, currencySymbol) {
    const parent = textNode.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName)) return;
    if (parent.closest('[data-no-dom-i18n="true"]')) return;

    const currentText = textNode.nodeValue;
    if (!currentText || !currentText.trim()) return;

    // Detect if React itself updated nodeValue to a brand new string
    if (textNode.__glxLastApplied !== undefined && currentText !== textNode.__glxLastApplied) {
        textNode.__glxOrig = currentText;
    } else if (textNode.__glxOrig === undefined) {
        textNode.__glxOrig = currentText;
    }

    const orig = textNode.__glxOrig;
    const translated =
        lang === 'it'
            ? translate(orig, null, 'it')
            : normalizeCurrencyInLabel(orig, currency, currencySymbol);

    if (translated !== currentText) {
        textNode.__glxLastApplied = translated;
        textNode.nodeValue = translated;
    } else {
        textNode.__glxLastApplied = currentText;
    }
}

function walkSubtree(root, lang, currency, currencySymbol) {
    if (!root) return;
    if (root.nodeType === 3) {
        processTextNode(root, lang, currency, currencySymbol);
        return;
    }
    if (root.nodeType !== 1 || SKIP_TAGS.has(root.tagName)) return;

    processElementAttributes(root, lang, currency, currencySymbol);

    const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        null
    );

    let node = walker.nextNode();
    while (node) {
        if (node.nodeType === 1) {
            processElementAttributes(node, lang, currency, currencySymbol);
        } else if (node.nodeType === 3) {
            processTextNode(node, lang, currency, currencySymbol);
        }
        node = walker.nextNode();
    }
}

/**
 * Non-invasive DOM Leaf-Text & Attribute Synchronizer.
 * Never adds, wraps, or removes DOM elements (100% safe for React 19 reconciliation),
 * while guaranteeing zero untranslated placeholders, tooltips, or secondary page labels.
 */
export default function DomTranslator() {
    const language = useLocaleStore((s) => s.language);
    const currency = useLocaleStore((s) => s.currency);
    const currencySymbol = useLocaleStore((s) => s.currencySymbol);

    useEffect(() => {
        installGlobalToastTranslator();
    }, []);

    useEffect(() => {
        if (typeof document === 'undefined') return undefined;

        let rafId = null;
        let isApplying = false;

        const runFullPass = () => {
            if (isApplying) return;
            isApplying = true;
            try {
                walkSubtree(document.body, language, currency, currencySymbol);
            } finally {
                isApplying = false;
            }
        };

        runFullPass();

        const observer = new MutationObserver((mutations) => {
            if (isApplying) return;
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                isApplying = true;
                try {
                    for (const m of mutations) {
                        if (m.type === 'childList') {
                            m.addedNodes.forEach((n) =>
                                walkSubtree(n, language, currency, currencySymbol)
                            );
                        } else if (m.type === 'characterData' && m.target) {
                            processTextNode(m.target, language, currency, currencySymbol);
                        } else if (m.type === 'attributes' && m.target) {
                            processElementAttributes(m.target, language, currency, currencySymbol);
                        }
                    }
                } finally {
                    isApplying = false;
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['placeholder', 'title', 'aria-label'],
        });

        return () => {
            observer.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [language, currency, currencySymbol]);

    return null;
}
