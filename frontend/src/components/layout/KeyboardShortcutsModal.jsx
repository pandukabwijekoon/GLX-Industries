import { useEffect } from 'react';
import { Keyboard, X, CheckCircle2 } from 'lucide-react';
import { useKeyboardStore } from '../../store/keyboardStore';
import { useThemeStore, THEME_MODES } from '../../store/themeStore';
import { useTranslation } from '../../i18n/useTranslation';

export default function KeyboardShortcutsModal() {
    const { isShortcutsModalOpen, closeShortcutsModal } = useKeyboardStore();
    const { themeMode } = useThemeStore();
    const { isItalian } = useTranslation();
    const isDark = themeMode === THEME_MODES.DARK;

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isShortcutsModalOpen) {
                closeShortcutsModal();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isShortcutsModalOpen, closeShortcutsModal]);

    if (!isShortcutsModalOpen) return null;

    const sections = isItalian
        ? [
              {
                  title: 'Navigazione con Frecce',
                  badge: 'Funzione Base',
                  color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
                  shortcuts: [
                      {
                          keys: ['↑', '↓', '←', '→'],
                          action: 'Naviga Moduli e Schede',
                          desc: 'Spostati sulla griglia 2D delle schede nel Portale Applicazioni',
                      },
                      {
                          keys: ['Enter ↵'],
                          action: 'Apri Modulo Selezionato',
                          desc: 'Apre il modulo evidenziato in una nuova scheda operativa',
                      },
                      {
                          keys: ['↑', '↓'],
                          action: 'Navigazione Righe Tabella',
                          desc: 'Spostati verso l’alto o il basso tra le righe delle tabelle',
                      },
                      {
                          keys: ['Shift', '← / →'],
                          altKeys: ['[', ']'],
                          action: 'Cambia Categoria nel Portale',
                          desc: 'Passa rapidamente da una categoria di moduli all’altra',
                      },
                  ],
              },
              {
                  title: 'Gestione Schede (Multi-Tab)',
                  badge: 'Multi-Scheda',
                  color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
                  shortcuts: [
                      {
                          keys: ['Alt', '→'],
                          altKeys: ['Alt', ']'],
                          action: 'Scheda Successiva',
                          desc: 'Passa alla scheda aperta successiva',
                      },
                      {
                          keys: ['Alt', '←'],
                          altKeys: ['Alt', '['],
                          action: 'Scheda Precedente',
                          desc: 'Torna alla scheda aperta precedente',
                      },
                      {
                          keys: ['Alt', 'W'],
                          action: 'Chiudi Scheda Attiva',
                          desc: 'Chiude la scheda attualmente aperta',
                      },
                      {
                          keys: ['Alt', 'H'],
                          action: 'Vai al Portale App (Home)',
                          desc: 'Ritorna immediatamente alla schermata principale',
                      },
                      {
                          keys: ['Alt', 'Shift', 'W'],
                          action: 'Chiudi Altre Schede',
                          desc: 'Chiude tutte le altre schede mantenendo quella corrente',
                      },
                  ],
              },
              {
                  title: 'Accesso Rapido e Azioni Globali',
                  badge: 'Globale',
                  color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
                  shortcuts: [
                      {
                          keys: ['/'],
                          altKeys: ['Ctrl', 'K'],
                          action: 'Ricerca Rapida',
                          desc: 'Posiziona subito il cursore nella barra di ricerca',
                      },
                      {
                          keys: ['Esc'],
                          action: 'Annulla / Chiudi Finestra',
                          desc: 'Chiude la finestra modale aperta o annulla la selezione',
                      },
                      {
                          keys: ['?'],
                          altKeys: ['F1'],
                          action: 'Mostra / Nascondi Guida Scorciatoie',
                          desc: 'Apre o chiude questa guida rapida',
                      },
                      {
                          keys: ['Alt', 'T'],
                          action: 'Cambia Tema Sfondo',
                          desc: 'Alterna tra i temi Grigio Morbido, Bianco Chiaro e Scuro',
                      },
                  ],
              },
          ]
        : [
              {
                  title: 'Arrow Navigation',
                  badge: 'Core Feature',
                  color: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
                  shortcuts: [
                      {
                          keys: ['↑', '↓', '←', '→'],
                          action: 'Navigate Modules & Cards',
                          desc: 'Move across the 2D module grid inside App Hub',
                      },
                      {
                          keys: ['Enter ↵'],
                          action: 'Open Focused Module / Tab',
                          desc: 'Open the highlighted module in a workspace tab',
                      },
                      {
                          keys: ['↑', '↓'],
                          action: 'Table Row Navigation',
                          desc: 'Move up and down through data table rows',
                      },
                      {
                          keys: ['Shift', '← / →'],
                          altKeys: ['[', ']'],
                          action: 'Switch Category in App Hub',
                          desc: 'Cycle between module categories quickly',
                      },
                  ],
              },
              {
                  title: 'Tab Bar Management',
                  badge: 'Multi-Tab',
                  color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
                  shortcuts: [
                      {
                          keys: ['Alt', '→'],
                          altKeys: ['Alt', ']'],
                          action: 'Next Tab',
                          desc: 'Switch to the next open workspace tab',
                      },
                      {
                          keys: ['Alt', '←'],
                          altKeys: ['Alt', '['],
                          action: 'Previous Tab',
                          desc: 'Switch to the previous open workspace tab',
                      },
                      {
                          keys: ['Alt', 'W'],
                          action: 'Close Active Tab',
                          desc: 'Close the currently active tab',
                      },
                      {
                          keys: ['Alt', 'H'],
                          action: 'Go to App Hub (Home)',
                          desc: 'Return directly to the main application portal',
                      },
                      {
                          keys: ['Alt', 'Shift', 'W'],
                          action: 'Close Other Tabs',
                          desc: 'Close all open tabs except the active tab',
                      },
                  ],
              },
              {
                  title: 'Quick Access & Global Actions',
                  badge: 'Global',
                  color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
                  shortcuts: [
                      {
                          keys: ['/'],
                          altKeys: ['Ctrl', 'K'],
                          action: 'Quick Search / Focus Filter',
                          desc: 'Jump directly to the search input on the current page',
                      },
                      {
                          keys: ['Esc'],
                          action: 'Cancel / Close Modal / Deselect',
                          desc: 'Dismiss open dialogs or clear active selection',
                      },
                      {
                          keys: ['?'],
                          altKeys: ['F1'],
                          action: 'Show / Hide Shortcuts Guide',
                          desc: 'Toggle this keyboard shortcuts reference modal',
                      },
                      {
                          keys: ['Alt', 'T'],
                          action: 'Toggle Theme Tone',
                          desc: 'Switch between Soft Slate, Crisp White, and Classic Dark',
                      },
                  ],
              },
          ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
            <div
                className={`relative w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
                    isDark
                        ? 'bg-[#0E1A2B] border-slate-700 text-white'
                        : 'bg-white border-slate-200 text-slate-800'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className={`px-5 py-4 border-b flex items-center justify-between flex-shrink-0 ${
                        isDark ? 'bg-[#132238] border-slate-700/80' : 'bg-slate-50 border-slate-200'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                            <Keyboard size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base font-bold tracking-tight">
                                    {isItalian
                                        ? 'Scorciatoie da Tastiera di Sistema'
                                        : 'System Keyboard Shortcuts'}
                                </h3>
                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    {isItalian ? 'Controllo Completo' : 'Full Keyboard Control'}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {isItalian
                                    ? 'Naviga rapidamente in tutto il sistema gestionale tramite tastiera'
                                    : 'Navigate the entire ERP and POS workspace effortlessly using keyboard shortcuts'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={closeShortcutsModal}
                        className={`p-2 rounded-xl transition cursor-pointer ${
                            isDark
                                ? 'hover:bg-slate-700 text-slate-400 hover:text-white'
                                : 'hover:bg-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                        title={isItalian ? 'Chiudi (Esc)' : 'Close (Esc)'}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
                    {sections.map((section, idx) => (
                        <div key={idx} className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                    <span>{section.title}</span>
                                </h4>
                                <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${section.color}`}
                                >
                                    {section.badge}
                                </span>
                            </div>

                            <div
                                className={`divide-y rounded-xl border overflow-hidden ${
                                    isDark
                                        ? 'divide-slate-700/80 border-slate-700/80 bg-[#122136]'
                                        : 'divide-slate-200/80 border-slate-200 bg-slate-50/50'
                                }`}
                            >
                                {section.shortcuts.map((sc, scIdx) => (
                                    <div
                                        key={scIdx}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 gap-2 transition hover:bg-black/5 dark:hover:bg-white/5"
                                    >
                                        <div className="space-y-0.5 min-w-0">
                                            <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                                                {sc.action}
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                {sc.desc}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 flex-shrink-0 self-start sm:self-center">
                                            {sc.keys.map((k, kIdx) => (
                                                <kbd
                                                    key={kIdx}
                                                    className={`px-2 py-1 rounded-md text-xs font-mono font-bold shadow-xs border transition ${
                                                        isDark
                                                            ? 'bg-slate-800 border-slate-600 text-sky-300'
                                                            : 'bg-white border-slate-300 text-slate-800 shadow-2xs'
                                                    }`}
                                                >
                                                    {k}
                                                </kbd>
                                            ))}

                                            {sc.altKeys && (
                                                <>
                                                    <span className="text-xs text-slate-400 font-medium px-0.5">
                                                        {isItalian ? 'o' : 'or'}
                                                    </span>
                                                    {sc.altKeys.map((ak, akIdx) => (
                                                        <kbd
                                                            key={akIdx}
                                                            className={`px-2 py-1 rounded-md text-xs font-mono font-bold shadow-xs border transition ${
                                                                isDark
                                                                    ? 'bg-slate-800 border-slate-600 text-sky-300'
                                                                    : 'bg-white border-slate-300 text-slate-800 shadow-2xs'
                                                            }`}
                                                        >
                                                            {ak}
                                                        </kbd>
                                                    ))}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                <div
                    className={`px-5 py-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs flex-shrink-0 ${
                        isDark
                            ? 'bg-[#132238] border-slate-700/80 text-slate-400'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={15} className="text-emerald-500 flex-shrink-0" />
                        <span>
                            {isItalian ? (
                                <>
                                    Premi{' '}
                                    <kbd className="px-1.5 py-0.5 rounded border font-mono font-bold mx-0.5">
                                        Esc
                                    </kbd>{' '}
                                    in qualsiasi momento per chiudere questa finestra.
                                </>
                            ) : (
                                <>
                                    Press{' '}
                                    <kbd className="px-1.5 py-0.5 rounded border font-mono font-bold mx-0.5">
                                        Esc
                                    </kbd>{' '}
                                    at any time to dismiss this dialog.
                                </>
                            )}
                        </span>
                    </div>
                    <button
                        onClick={closeShortcutsModal}
                        className={`px-4 py-1.5 rounded-xl text-xs font-bold transition text-white cursor-pointer ${
                            isDark ? 'bg-sky-600 hover:bg-sky-500' : 'bg-[#000865] hover:bg-[#000865]/90'
                        }`}
                    >
                        {isItalian ? 'Ho capito' : 'Got it'}
                    </button>
                </div>
            </div>
        </div>
    );
}
