import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Calendar,
    Plus,
    Save,
    Search,
    Lock,
    Unlock,
    CheckCircle2,
    Factory,
    ChevronLeft,
    ChevronRight,
    X,
    UserCheck,
    AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { manufacturingProductsApi } from '../features/manufacturingProducts/manufacturingProductsApi';
import { productsApi } from '../features/products/productsApi';
import { useTranslation } from '../i18n/useTranslation';
import { useCurrency } from '../utils/currency';
import api from '../api/axios';

const getTodayKey = () => {
    const now = new Date();
    const yr = now.getFullYear();
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    const dy = String(now.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
};

const shiftDateKey = (dateStr, deltaDays) => {
    const base = new Date(`${dateStr}T12:00:00`);
    if (Number.isNaN(base.getTime())) return getTodayKey();
    base.setDate(base.getDate() + deltaDays);
    const yr = base.getFullYear();
    const mo = String(base.getMonth() + 1).padStart(2, '0');
    const dy = String(base.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${dy}`;
};

export default function ManufacturingProductsPage() {
    const queryClient = useQueryClient();
    const { t, isItalian } = useTranslation();
    const { currency, currencySymbol } = useCurrency();

    // Date-based filter (defaults to today)
    const [selectedDate, setSelectedDate] = useState(getTodayKey);
    const [searchQuery, setSearchQuery] = useState('');

    // Per-row checkbox & form input state keyed by itemCode
    const [checkedMap, setCheckedMap] = useState({});
    const [rowInputs, setRowInputs] = useState({});
    const [rowErrors, setRowErrors] = useState({});

    // Add Item Modal state
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [addMode, setAddMode] = useState('new'); // 'new' | 'existing'
    const [existingProductId, setExistingProductId] = useState('');
    const [newItemCode, setNewItemCode] = useState('');
    const [newItemName, setNewItemName] = useState('');
    const [newItemUom, setNewItemUom] = useState('pc');
    const [newItemPrice, setNewItemPrice] = useState('');

    // Fetch manufacturing products for selected date
    const {
        data: mfgData,
        isLoading,
        isFetching,
    } = useQuery({
        queryKey: ['manufacturing-products', selectedDate],
        queryFn: () => manufacturingProductsApi.listByDate({ date: selectedDate }),
        staleTime: 0,
    });

    // Fetch active employees for Manufacturing Person dropdown/datalist
    const { data: employeesList = [] } = useQuery({
        queryKey: ['employees', 'active', 'mfg-persons'],
        queryFn: async () => {
            try {
                const { data } = await api.get('/hr/employees?status=active&limit=500');
                return data?.data || [];
            } catch (_) {
                return [];
            }
        },
        staleTime: 60000,
    });

    // Fetch catalog products for "From Existing Catalog" option in Add Item modal
    const { data: catalogData } = useQuery({
        queryKey: ['products', 'catalog-for-mfg'],
        queryFn: () => productsApi.list({ status: 'all', limit: 1000 }),
        enabled: isAddModalOpen,
    });

    const items = mfgData?.data || [];

    // Initialize/synchronize row input values whenever date or server items update,
    // resetting checkboxes to unchecked (strict edit rule: disabled by default until ticked)
    useEffect(() => {
        setCheckedMap({});
        setRowErrors({});
    }, [selectedDate]);

    useEffect(() => {
        if (!mfgData?.data) return;
        setRowInputs((prev) => {
            const next = {};
            mfgData.data.forEach((item) => {
                const key = item.itemCode;
                // Keep unsaved edits ONLY if the row is currently ticked; otherwise sync from server record
                if (checkedMap[key] && prev[key]) {
                    next[key] = prev[key];
                } else {
                    next[key] = {
                        manufacturingQty:
                            item.manufacturingQty !== '' &&
                            item.manufacturingQty !== null &&
                            item.manufacturingQty !== undefined
                                ? String(item.manufacturingQty)
                                : '',
                        manufacturingPerson: item.manufacturingPerson || '',
                        specialNote: item.specialNote || '',
                    };
                }
            });
            return next;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mfgData?.data, selectedDate]);

    const employeeNames = useMemo(() => {
        const names = employeesList
            .map(
                (emp) =>
                    emp.fullName ||
                    emp.displayName ||
                    `${emp.firstName || ''} ${emp.lastName || ''}`.trim()
            )
            .filter(Boolean);
        return Array.from(new Set(names));
    }, [employeesList]);

    // Client-side instant search filter across Item Code, Item Name, Person, and Note
    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => {
            const current = rowInputs[item.itemCode] || {};
            return (
                item.itemCode?.toLowerCase().includes(q) ||
                item.itemName?.toLowerCase().includes(q) ||
                (current.manufacturingPerson || item.manufacturingPerson || '')
                    .toLowerCase()
                    .includes(q) ||
                (current.specialNote || item.specialNote || '').toLowerCase().includes(q)
            );
        });
    }, [items, searchQuery, rowInputs]);

    const tickedCodes = useMemo(
        () => Object.keys(checkedMap).filter((code) => Boolean(checkedMap[code])),
        [checkedMap]
    );

    const allVisibleChecked =
        filteredItems.length > 0 &&
        filteredItems.every((item) => Boolean(checkedMap[item.itemCode]));

    const handleToggleRow = (item) => {
        const code = item.itemCode;
        setCheckedMap((prev) => {
            const nextChecked = !prev[code];
            if (!nextChecked) {
                // Clear validation error when unticked
                setRowErrors((errs) => {
                    const copy = { ...errs };
                    delete copy[code];
                    return copy;
                });
            }
            return { ...prev, [code]: nextChecked };
        });
    };

    const handleToggleAllVisible = () => {
        if (allVisibleChecked) {
            setCheckedMap((prev) => {
                const next = { ...prev };
                filteredItems.forEach((item) => {
                    delete next[item.itemCode];
                });
                return next;
            });
            setRowErrors({});
        } else {
            setCheckedMap((prev) => {
                const next = { ...prev };
                filteredItems.forEach((item) => {
                    next[item.itemCode] = true;
                });
                return next;
            });
        }
    };

    const handleFieldChange = (itemCode, field, rawVal) => {
        // Strictly ignore changes if row is not ticked
        if (!checkedMap[itemCode]) return;

        let val = rawVal;
        if (field === 'manufacturingQty') {
            // Prevent negative values immediately
            if (String(rawVal).startsWith('-')) {
                val = String(rawVal).replace(/-/g, '');
            }
        }

        setRowInputs((prev) => ({
            ...prev,
            [itemCode]: {
                ...(prev[itemCode] || {
                    manufacturingQty: '',
                    manufacturingPerson: '',
                    specialNote: '',
                }),
                [field]: val,
            },
        }));

        // Clear field error on edit
        if (rowErrors[itemCode]?.[field]) {
            setRowErrors((prev) => ({
                ...prev,
                [itemCode]: { ...prev[itemCode], [field]: undefined },
            }));
        }
    };

    // Add Item Mutation
    const addItemMutation = useMutation({
        mutationFn: manufacturingProductsApi.addItem,
        onSuccess: (res) => {
            const added = res?.data;
            toast.success(t('mfg.itemAddedSuccess', { name: added?.itemName || newItemName }));
            queryClient.invalidateQueries({ queryKey: ['manufacturing-products'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            setIsAddModalOpen(false);
            setExistingProductId('');
            setNewItemCode('');
            setNewItemName('');
            setNewItemUom('pc');
            setNewItemPrice('');
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Failed to add item');
        },
    });

    const handleAddItemSubmit = (e) => {
        e.preventDefault();
        if (addMode === 'existing') {
            if (!existingProductId) {
                toast.error(t('mfg.errSelectExistingProduct'));
                return;
            }
            addItemMutation.mutate({ existingProductId });
            return;
        }

        if (!newItemName.trim()) {
            toast.error(t('mfg.errItemNameRequired'));
            return;
        }

        addItemMutation.mutate({
            itemCode: newItemCode.trim() || undefined,
            itemName: newItemName.trim(),
            unitOfMeasure: newItemUom || 'pc',
            basePrice: Math.max(0, Number(newItemPrice) || 0),
        });
    };

    // Save/Submit Checked Rows Mutation
    const saveMutation = useMutation({
        mutationFn: manufacturingProductsApi.saveRecords,
        onSuccess: (res) => {
            const count = res?.savedCount || tickedCodes.length;
            toast.success(t('mfg.saveSuccess', { count, date: selectedDate }));
            setCheckedMap({});
            setRowErrors({});
            queryClient.invalidateQueries({ queryKey: ['manufacturing-products', selectedDate] });
        },
        onError: (err) => {
            toast.error(err.response?.data?.message || 'Failed to save manufacturing records');
        },
    });

    const handleSaveSelected = () => {
        const selectedRows = items.filter((item) => Boolean(checkedMap[item.itemCode]));

        if (selectedRows.length === 0) {
            toast.error(t('mfg.errNoItemsTicked'));
            return;
        }

        const validationErrors = {};
        let firstErrorToast = null;

        const payloadItems = [];
        for (const item of selectedRows) {
            const code = item.itemCode;
            const current = rowInputs[code] || {};
            const rawQty = String(current.manufacturingQty ?? '').trim();
            const numericQty = Number(rawQty);
            const person = String(current.manufacturingPerson ?? '').trim();
            const note = String(current.specialNote ?? '').trim();

            const itemErr = {};
            if (rawQty === '' || Number.isNaN(numericQty)) {
                itemErr.manufacturingQty = true;
                if (!firstErrorToast) {
                    firstErrorToast = t('mfg.errQtyRequired', { code, name: item.itemName });
                }
            } else if (numericQty <= 0) {
                itemErr.manufacturingQty = true;
                if (!firstErrorToast) {
                    firstErrorToast = t('mfg.errQtyNegative', { code });
                }
            }

            if (!person) {
                itemErr.manufacturingPerson = true;
                if (!firstErrorToast) {
                    firstErrorToast = t('mfg.errPersonRequired', { code, name: item.itemName });
                }
            }

            if (Object.keys(itemErr).length > 0) {
                validationErrors[code] = itemErr;
            } else {
                payloadItems.push({
                    productId: item.productId,
                    itemCode: code,
                    itemName: item.itemName,
                    manufacturingQty: numericQty,
                    manufacturingPerson: person,
                    specialNote: note,
                });
            }
        }

        if (Object.keys(validationErrors).length > 0) {
            setRowErrors(validationErrors);
            if (firstErrorToast) toast.error(firstErrorToast);
            return;
        }

        saveMutation.mutate({
            date: selectedDate,
            items: payloadItems,
        });
    };

    const recordedCount = mfgData?.savedCount || 0;
    const catalogCandidates = useMemo(() => {
        const existingCodes = new Set(items.filter((i) => i.canBeManufactured).map((i) => i.itemCode));
        return (catalogData?.data || []).filter(
            (p) => p.productType !== 'service' && !existingCodes.has(p.productCode)
        );
    }, [catalogData?.data, items]);

    return (
        <div className="space-y-5" data-no-dom-i18n="true">
            {/* ── Page Header ── */}
            <PageHeader
                title={t('mfg.pageTitle')}
                description={t('mfg.pageDescription')}
                actions={
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                            variant="outline"
                            onClick={() => setIsAddModalOpen(true)}
                            className="font-bold border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        >
                            <Plus size={16} className="mr-1.5" />
                            {t('mfg.addItemBtn')}
                        </Button>

                        <Button
                            variant="primary"
                            onClick={handleSaveSelected}
                            loading={saveMutation.isPending}
                            disabled={tickedCodes.length === 0 || saveMutation.isPending}
                            className="font-bold shadow-md"
                        >
                            <Save size={16} className="mr-1.5" />
                            {tickedCodes.length > 0
                                ? t('mfg.saveBtn', { count: tickedCodes.length })
                                : t('mfg.saveBtnIdle')}
                        </Button>
                    </div>
                }
            />

            {/* ── Top Date Selector & Filter Bar ── */}
            <Card className="p-4 border border-gray-200 dark:border-slate-700">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Date Picker Controls */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-2 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 rounded-xl px-3 py-2">
                            <Calendar
                                size={18}
                                className="text-emerald-600 dark:text-emerald-400 flex-shrink-0"
                            />
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 leading-none mb-0.5">
                                    {t('mfg.dateSelectorLabel')}
                                </span>
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => {
                                        if (e.target.value) setSelectedDate(e.target.value);
                                    }}
                                    className="bg-transparent text-sm font-bold text-gray-900 dark:text-white focus:outline-none cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                                className="p-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#132238] text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                title={isItalian ? 'Giorno precedente' : 'Previous day'}
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedDate(getTodayKey())}
                                className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                    selectedDate === getTodayKey()
                                        ? 'bg-[#000865] dark:bg-sky-600 text-white border-transparent shadow-xs'
                                        : 'bg-white dark:bg-[#132238] text-gray-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800'
                                }`}
                            >
                                {t('mfg.todayBtn')}
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                                className="p-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#132238] text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition cursor-pointer"
                                title={isItalian ? 'Giorno successivo' : 'Next day'}
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>

                        {/* Status Summary Pills */}
                        <div className="flex flex-wrap items-center gap-2 ml-0 sm:ml-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                <Factory size={13} className="text-slate-500" />
                                {t('mfg.totalItemsCount', { count: filteredItems.length })}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 size={13} className="text-emerald-600" />
                                {t('mfg.recordedForDateCount', {
                                    count: recordedCount,
                                    date: selectedDate,
                                })}
                            </span>
                            {tickedCodes.length > 0 && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-sky-950/60 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-sky-800">
                                    <Unlock size={13} />
                                    {t('mfg.unlockedCount', { count: tickedCodes.length })}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Search Box */}
                    <div className="relative w-full lg:w-80">
                        <Search
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={t('mfg.searchPlaceholder')}
                            className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Strict Edit Rule Helper Banner */}
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                        <Lock size={13} className="text-amber-500 flex-shrink-0" />
                        <span>{t('mfg.lockedHint')}</span>
                    </div>
                </div>
            </Card>

            {/* Datalist for Manufacturing Person (combines dropdown suggestions + free text input) */}
            <datalist id="mfg-employee-suggestions">
                {employeeNames.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            {/* ── Manufacturing Products Table (Exact 6 Required Columns in Order) ── */}
            <Card className="overflow-hidden border border-gray-200 dark:border-slate-700 relative">
                {isLoading ? (
                    <div className="py-16 text-center text-gray-500 dark:text-slate-400 text-sm">
                        {t('common.loading')}
                    </div>
                ) : filteredItems.length === 0 ? (
                    <EmptyState
                        icon={Factory}
                        title={t('mfg.emptyTitle')}
                        description={t('mfg.emptyDescription')}
                        action={
                            <Button variant="primary" onClick={() => setIsAddModalOpen(true)}>
                                <Plus size={16} className="mr-1.5" />
                                {t('mfg.addItemBtn')}
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <div className="overflow-x-auto max-h-[68vh]">
                            <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700 border-separate border-spacing-0">
                                <thead className="bg-gray-50 dark:bg-slate-800 sticky top-0 z-20">
                                    <tr>
                                        {/* 1. Select (Checkbox) */}
                                        <th className="sticky top-0 z-20 w-20 px-4 py-3.5 text-center text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={allVisibleChecked}
                                                    onChange={handleToggleAllVisible}
                                                    title={t('mfg.selectAll')}
                                                    className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                                />
                                                <span>{t('mfg.colSelect')}</span>
                                            </div>
                                        </th>

                                        {/* 2. Item Code */}
                                        <th className="sticky top-0 z-20 w-40 px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 whitespace-nowrap">
                                            {t('mfg.colItemCode')}
                                        </th>

                                        {/* 3. Item Name */}
                                        <th className="sticky top-0 z-20 min-w-[220px] px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                                            {t('mfg.colItemName')}
                                        </th>

                                        {/* 4. Manufacturing Qty */}
                                        <th className="sticky top-0 z-20 w-48 px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 whitespace-nowrap">
                                            {t('mfg.colMfgQty')}
                                        </th>

                                        {/* 5. Manufacturing Person */}
                                        <th className="sticky top-0 z-20 min-w-[220px] px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 whitespace-nowrap">
                                            {t('mfg.colMfgPerson')}
                                        </th>

                                        {/* 6. Special Note */}
                                        <th className="sticky top-0 z-20 min-w-[240px] px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 whitespace-nowrap">
                                            {t('mfg.colSpecialNote')}
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
                                    {filteredItems.map((item, idx) => {
                                        const code = item.itemCode;
                                        const isChecked = Boolean(checkedMap[code]);
                                        const values = rowInputs[code] || {
                                            manufacturingQty: '',
                                            manufacturingPerson: '',
                                            specialNote: '',
                                        };
                                        const errs = rowErrors[code] || {};
                                        const isEven = idx % 2 === 1;

                                        const lockedInputClasses =
                                            'bg-slate-100/90 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none opacity-80';
                                        const activeInputClasses =
                                            'bg-white dark:bg-[#132238] border-emerald-400 dark:border-emerald-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 shadow-2xs';

                                        return (
                                            <tr
                                                key={code}
                                                className={`transition-colors ${
                                                    isChecked
                                                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                                                        : isEven
                                                            ? 'bg-[#E3EEFC]/60 dark:bg-[#182B46]'
                                                            : 'bg-white dark:bg-[#0F1E33]'
                                                }`}
                                            >
                                                {/* 1. Select (Checkbox) */}
                                                <td className="px-4 py-3 text-center border-b border-gray-100 dark:border-slate-800/60">
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => handleToggleRow(item)}
                                                        aria-label={`${t('mfg.colSelect')} ${item.itemName}`}
                                                        className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                                    />
                                                </td>

                                                {/* 2. Item Code */}
                                                <td
                                                    onClick={() => handleToggleRow(item)}
                                                    className="px-4 py-3 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap border-b border-gray-100 dark:border-slate-800/60 cursor-pointer"
                                                >
                                                    <span>{code}</span>
                                                </td>

                                                {/* 3. Item Name */}
                                                <td
                                                    onClick={() => handleToggleRow(item)}
                                                    className="px-4 py-3 border-b border-gray-100 dark:border-slate-800/60 cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-semibold text-gray-900 dark:text-white">
                                                            {item.itemName}
                                                        </span>
                                                        {item.isSavedForDate && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                                <CheckCircle2 size={10} />
                                                                {t('mfg.savedBadge')}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* 4. Manufacturing Qty (Strictly disabled unless checkbox is ticked) */}
                                                <td className="px-4 py-3 border-b border-gray-100 dark:border-slate-800/60">
                                                    <div className="relative">
                                                        <input
                                                            type="number"
                                                            min="0.01"
                                                            step="any"
                                                            disabled={!isChecked}
                                                            readOnly={!isChecked}
                                                            value={values.manufacturingQty}
                                                            onKeyDown={(e) => {
                                                                if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                                                                    e.preventDefault();
                                                                }
                                                            }}
                                                            onChange={(e) =>
                                                                handleFieldChange(
                                                                    code,
                                                                    'manufacturingQty',
                                                                    e.target.value
                                                                )
                                                            }
                                                            placeholder={
                                                                isChecked
                                                                    ? t('mfg.qtyPlaceholder')
                                                                    : t('mfg.lockedPlaceholder')
                                                            }
                                                            className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold outline-none transition-all ${
                                                                !isChecked
                                                                    ? lockedInputClasses
                                                                    : errs.manufacturingQty
                                                                        ? 'bg-red-50/50 dark:bg-red-950/30 border-red-500 text-gray-900 dark:text-white ring-2 ring-red-400/25'
                                                                        : activeInputClasses
                                                            }`}
                                                        />
                                                        {errs.manufacturingQty && isChecked && (
                                                            <AlertCircle
                                                                size={14}
                                                                className="text-red-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                                            />
                                                        )}
                                                    </div>
                                                </td>

                                                {/* 5. Manufacturing Person (Strictly disabled unless checkbox is ticked; text + employee dropdown suggestions) */}
                                                <td className="px-4 py-3 border-b border-gray-100 dark:border-slate-800/60">
                                                    <div className="relative flex items-center gap-1">
                                                        <div className="relative flex-1">
                                                            <input
                                                                type="text"
                                                                list={
                                                                    isChecked
                                                                        ? 'mfg-employee-suggestions'
                                                                        : undefined
                                                                }
                                                                disabled={!isChecked}
                                                                readOnly={!isChecked}
                                                                value={values.manufacturingPerson}
                                                                onChange={(e) =>
                                                                    handleFieldChange(
                                                                        code,
                                                                        'manufacturingPerson',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                placeholder={
                                                                    isChecked
                                                                        ? t('mfg.personPlaceholder')
                                                                        : t('mfg.lockedPlaceholder')
                                                                }
                                                                className={`w-full pl-8 pr-3 py-2 rounded-lg border text-sm font-medium outline-none transition-all ${
                                                                    !isChecked
                                                                        ? lockedInputClasses
                                                                        : errs.manufacturingPerson
                                                                            ? 'bg-red-50/50 dark:bg-red-950/30 border-red-500 text-gray-900 dark:text-white ring-2 ring-red-400/25'
                                                                            : activeInputClasses
                                                                }`}
                                                            />
                                                            <UserCheck
                                                                size={14}
                                                                className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                                                                    isChecked
                                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                                        : 'text-slate-400'
                                                                }`}
                                                            />
                                                        </div>

                                                        {employeeNames.length > 0 && (
                                                            <select
                                                                disabled={!isChecked}
                                                                value=""
                                                                onChange={(e) => {
                                                                    if (e.target.value) {
                                                                        handleFieldChange(
                                                                            code,
                                                                            'manufacturingPerson',
                                                                            e.target.value
                                                                        );
                                                                    }
                                                                }}
                                                                title={t('mfg.personPlaceholder')}
                                                                className={`w-8 h-9 rounded-lg border text-xs outline-none transition ${
                                                                    !isChecked
                                                                        ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed opacity-70'
                                                                        : 'bg-white dark:bg-[#132238] border-emerald-400 dark:border-emerald-600 text-gray-700 dark:text-slate-200 cursor-pointer hover:bg-emerald-50'
                                                                }`}
                                                            >
                                                                <option value="">▼</option>
                                                                {employeeNames.map((empName) => (
                                                                    <option key={empName} value={empName}>
                                                                        {empName}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* 6. Special Note (Strictly disabled unless checkbox is ticked) */}
                                                <td className="px-4 py-3 border-b border-gray-100 dark:border-slate-800/60">
                                                    <input
                                                        type="text"
                                                        disabled={!isChecked}
                                                        readOnly={!isChecked}
                                                        value={values.specialNote}
                                                        onChange={(e) =>
                                                            handleFieldChange(
                                                                code,
                                                                'specialNote',
                                                                e.target.value
                                                            )
                                                        }
                                                        placeholder={
                                                            isChecked
                                                                ? t('mfg.notePlaceholder')
                                                                : t('mfg.lockedPlaceholder')
                                                        }
                                                        className={`w-full px-3 py-2 rounded-lg border text-sm outline-none transition-all ${
                                                            !isChecked
                                                                ? lockedInputClasses
                                                                : activeInputClasses
                                                        }`}
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Bottom Save Action Footer */}
                        <div className="px-4 py-3.5 bg-gray-50/80 dark:bg-slate-800/70 border-t border-gray-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                                {tickedCodes.length > 0 ? (
                                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                        {t('mfg.unlockedCount', { count: tickedCodes.length })} —{' '}
                                        {selectedDate}
                                    </span>
                                ) : (
                                    <span>{t('mfg.lockedHint')}</span>
                                )}
                            </div>

                            <Button
                                variant="primary"
                                onClick={handleSaveSelected}
                                loading={saveMutation.isPending}
                                disabled={tickedCodes.length === 0 || saveMutation.isPending}
                                className="w-full sm:w-auto font-bold px-6 shadow-md"
                            >
                                <Save size={16} className="mr-1.5" />
                                {tickedCodes.length > 0
                                    ? t('mfg.saveBtn', { count: tickedCodes.length })
                                    : t('mfg.saveBtnIdle')}
                            </Button>
                        </div>
                    </>
                )}

                {isFetching && !isLoading && (
                    <div className="absolute inset-0 bg-white/20 dark:bg-slate-900/20 pointer-events-none" />
                )}
            </Card>

            {/* ── Add Item Modal ── */}
            <Modal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                title={t('mfg.addModalTitle')}
                size="md"
            >
                <form onSubmit={handleAddItemSubmit} className="space-y-4">
                    {/* Mode Switcher */}
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <button
                            type="button"
                            onClick={() => setAddMode('new')}
                            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                                addMode === 'new'
                                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            {t('mfg.modeNewItem')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setAddMode('existing')}
                            className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                                addMode === 'existing'
                                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            {t('mfg.modeExistingItem')}
                        </button>
                    </div>

                    {addMode === 'existing' ? (
                        <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                                {t('mfg.selectExistingLabel')} <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={existingProductId}
                                onChange={(e) => setExistingProductId(e.target.value)}
                                required
                                className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                            >
                                <option value="">{t('mfg.selectExistingPlaceholder')}</option>
                                {catalogCandidates.map((p) => (
                                    <option key={p._id} value={p._id}>
                                        {p.productCode} — {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                                    {t('mfg.itemCodeLabel')}
                                </label>
                                <input
                                    type="text"
                                    value={newItemCode}
                                    onChange={(e) => setNewItemCode(e.target.value.toUpperCase())}
                                    placeholder={t('mfg.itemCodePlaceholder')}
                                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                                    {t('mfg.itemNameLabel')} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={newItemName}
                                    onChange={(e) => setNewItemName(e.target.value)}
                                    placeholder={t('mfg.itemNamePlaceholder')}
                                    required
                                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                                        {t('mfg.uomLabel')}
                                    </label>
                                    <select
                                        value={newItemUom}
                                        onChange={(e) => setNewItemUom(e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                                    >
                                        <option value="pc">pcs / pz</option>
                                        <option value="kg">kg</option>
                                        <option value="m">m</option>
                                        <option value="box">box</option>
                                        <option value="set">set</option>
                                        <option value="L">L</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                                        {t('mfg.basePriceLabel')} ({currencySymbol} {currency})
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={newItemPrice}
                                        onChange={(e) => setNewItemPrice(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-[#132238] text-sm text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500"
                                    />
                                </div>
                            </div>
                        </>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsAddModalOpen(false)}
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={addItemMutation.isPending}
                        >
                            <Plus size={15} className="mr-1" />
                            {t('mfg.addModalSubmit')}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
