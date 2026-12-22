import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Search,
    Plus,
    Minus,
    ShoppingCart,
    Save,
    X,
    Package,
    UserPlus,
    CreditCard,
    CheckCircle,
    ArrowLeft,
    ChevronUp,
    Tag,
    Zap,
    SlidersHorizontal,
    RefreshCw,
    LayoutGrid,
    List,
    Boxes,
} from 'lucide-react';
import toast from 'react-hot-toast';

import Select from '../components/ui/Select';
import CustomerAutocompleteSelect from '../components/ui/CustomerAutocompleteSelect';
import LocaleCurrencySwitcher from '../components/ui/LocaleCurrencySwitcher';
import { customersApi } from '../features/customers/customersApi';
import { productsApi } from '../features/products/productsApi';
import { stockApi } from '../features/stock/stockApi';
import { useWarehouses } from '../features/warehouses/useWarehouses';
import { useCategories } from '../features/products/useProducts';
import { useCreateSalesOrder } from '../features/salesOrders/useSalesOrders';
import { useSettings } from '../features/settings/useSettings';
import QuickCreateCustomerModal from '../features/customers/QuickCreateCustomerModal';
import AddBankAccountButton from '../components/finance/AddBankAccountButton';
import { useSocket } from '../hooks/useSocket';
import { useTranslation } from '../i18n/useTranslation';
import { useCurrency } from '../utils/currency';
import api from '../api/axios';

export default function PosPage() {
    const navigate = useNavigate();
    const createOrder = useCreateSalesOrder();
    const queryClient = useQueryClient();
    const { socket } = useSocket();
    const { t, isItalian } = useTranslation();
    const { fmt } = useCurrency();
    const { data: settingsData } = useSettings();
    const settings = settingsData?.data;

    // Cart & POS state
    const [customerId, setCustomerId] = useState('');
    const [sourceWarehouseId, setSourceWarehouseId] = useState('');
    const [cart, setCart] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('all');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
    const [orderDiscountPercent, setOrderDiscountPercent] = useState(0);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [taxMode, setTaxMode] = useState('item');
    const [overrideTaxRate, setOverrideTaxRate] = useState(22);
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

    // Payment states
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [bankAccountId, setBankAccountId] = useState('');
    const [paymentReference, setPaymentReference] = useState('');
    const [chequeNumber, setChequeNumber] = useState('');
    const [chequeDate, setChequeDate] = useState('');
    const [bankName, setBankName] = useState('');
    const [chequeStatus, setChequeStatus] = useState('pending');
    const [checkoutSuccessDetails, setCheckoutSuccessDetails] = useState(null);
    const [isGoToYard, setIsGoToYard] = useState(false);
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

    const cartDrawerRef = useRef(null);
    const searchRef = useRef(null);

    useEffect(() => {
        if (settings?.defaultTaxRate !== undefined) {
            setOverrideTaxRate(settings.defaultTaxRate);
        }
    }, [settings?.defaultTaxRate]);

    // Data queries (high limits so universal stock coverage applies to ALL items without truncation)
    const { data: warehousesData } = useWarehouses({ isActive: true });
    const { data: customersData } = useQuery({
        queryKey: ['customers', 'active'],
        queryFn: () => customersApi.list({ status: 'active', limit: 2000 }),
        staleTime: 0,
    });

    const { data: projectsData } = useQuery({
        queryKey: ['projects', 'active'],
        queryFn: async () => {
            const { data } = await api.get('/projects?status=active');
            return data?.data || [];
        },
        staleTime: 0,
    });
    const activeProjectsList = projectsData || [];

    const { data: employeesData } = useQuery({
        queryKey: ['employees', 'active'],
        queryFn: async () => {
            const { data } = await api.get('/hr/employees?status=active');
            return data?.data || [];
        },
        staleTime: 0,
    });
    const activeEmployeesList = employeesData || [];

    const { data: productsData, isFetching: isFetchingProducts } = useQuery({
        queryKey: ['products', 'active', 'pos'],
        queryFn: () => productsApi.list({ status: 'active', canBeSold: true, limit: 5000 }),
        staleTime: 0,
    });

    const { data: categoriesData } = useCategories({ isActive: 'true' });

    const { data: stockData, isFetching: isFetchingStock } = useQuery({
        queryKey: ['stock', 'pos', sourceWarehouseId],
        queryFn: () => stockApi.list({ warehouseId: sourceWarehouseId, limit: 10000 }),
        enabled: !!sourceWarehouseId,
        staleTime: 0,
        refetchInterval: 30000,
    });

    const { data: bankAccountsData } = useQuery({
        queryKey: ['bankAccounts'],
        queryFn: async () => {
            const { data } = await api.get('/finance/bank-accounts');
            return data.data || [];
        },
        staleTime: 60000,
    });
    const bankAccounts = bankAccountsData || [];

    // Listen to real-time WebSocket stock updates so POS stock counts stay 100% live
    useEffect(() => {
        if (!socket) return undefined;
        const handleRealtimeStockUpdate = () => {
            queryClient.invalidateQueries({ queryKey: ['stock', 'pos'] });
            queryClient.invalidateQueries({ queryKey: ['products', 'active', 'pos'] });
        };
        socket.on('stock_update', handleRealtimeStockUpdate);
        socket.on('low_stock_alert', handleRealtimeStockUpdate);
        return () => {
            socket.off('stock_update', handleRealtimeStockUpdate);
            socket.off('low_stock_alert', handleRealtimeStockUpdate);
        };
    }, [socket, queryClient]);

    const handleManualRefreshStock = () => {
        queryClient.invalidateQueries({ queryKey: ['stock', 'pos'] });
        queryClient.invalidateQueries({ queryKey: ['products', 'active', 'pos'] });
    };

    // Set default bank account
    useEffect(() => {
        if (!bankAccountId && bankAccounts.length > 0) {
            const def = bankAccounts.find((a) => a.isActive) || bankAccounts[0];
            if (def) setBankAccountId(def._id);
        }
    }, [bankAccounts, bankAccountId]);

    const warehouses = warehousesData?.data || [];
    const customers = customersData?.data || [];
    const activeWarehouse = warehouses.find((w) => w._id === sourceWarehouseId);
    const allowNegative = activeWarehouse?.settings?.allowNegativeStock || false;

    // Show all sellable products in POS
    const products = useMemo(
        () =>
            (productsData?.data || [])
                .filter((p) => p.canBeSold !== false)
                .filter((product, index, self) => index === self.findIndex((p) => p._id === product._id)),
        [productsData?.data]
    );
    const categories = categoriesData?.data || [];
    const stockItems = stockData?.data || [];

    // Set default warehouse
    useEffect(() => {
        if (!sourceWarehouseId && warehouses.length > 0) {
            const mainWh =
                warehouses.find((w) => w.name?.toLowerCase().includes('main')) ||
                warehouses.find((w) => w.isDefault) ||
                warehouses[0];
            if (mainWh) setSourceWarehouseId(mainWh._id);
        }
    }, [warehouses, sourceWarehouseId]);

    // Auto-select customer when project is selected
    useEffect(() => {
        if (isGoToYard && selectedProjectId) {
            const proj = activeProjectsList.find((p) => p._id === selectedProjectId);
            if (proj && proj.customer) {
                const custId = proj.customer._id || proj.customer;
                setCustomerId(custId);
            }
        }
    }, [selectedProjectId, isGoToYard, activeProjectsList]);

    // Close cart drawer on outside click
    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (isCartOpen && cartDrawerRef.current && !cartDrawerRef.current.contains(e.target)) {
                const fab = document.getElementById('pos-cart-fab');
                if (!fab?.contains(e.target)) setIsCartOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [isCartOpen]);

    // Build real-time stock map per product for the active warehouse
    const stockMap = useMemo(() => {
        const map = new Map();
        stockItems.forEach((s) => {
            const pid = String(s.productId?._id || s.productId);
            const existing = map.get(pid) || { openStock: 0, reserved: 0, balanceStock: 0, onHand: 0 };
            existing.openStock += Number(s.quantities?.openStock || 0);
            existing.reserved += Number(s.quantities?.reserved || 0);
            existing.balanceStock += Number(s.quantities?.balanceStock || 0);
            existing.onHand += Number(s.quantities?.onHand || 0);
            map.set(pid, existing);
        });
        return map;
    }, [stockItems]);

    // Helper to compute exact available stock for any product
    const getAvailableStockForProduct = (product) => {
        if (!product) return { available: 0, reserve: 0 };
        const pid = String(product._id);
        if (sourceWarehouseId) {
            const st = stockMap.get(pid);
            const available = st ? Math.max(0, st.openStock - st.reserved) : 0;
            const reserve = st ? Math.max(0, st.balanceStock) : 0;
            return { available, reserve };
        }
        // Fallback before warehouse finishes resolving
        const globalAvail = Math.max(
            0,
            Number(product.stock?.openStock ?? product.stock?.available ?? 0) -
                Number(product.stock?.reserved ?? 0)
        );
        return { available: globalAvail, reserve: 0 };
    };

    // Filter products (universal coverage — NO artificial slice cap so all matching POS items render with stock!)
    const filteredProducts = useMemo(() => {
        let result = products;
        if (activeCategory !== 'all') {
            result = result.filter((p) => (p.categoryId?._id || p.categoryId) === activeCategory);
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter(
                (p) =>
                    p.name?.toLowerCase().includes(q) ||
                    p.productCode?.toLowerCase().includes(q) ||
                    p.sku?.toLowerCase().includes(q) ||
                    p.barcode?.toLowerCase().includes(q)
            );
        }
        return result;
    }, [products, activeCategory, searchQuery]);

    const selectedCustomer = customers.find((c) => c._id === customerId);

    const playBeep = () => {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(900, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.12);
        } catch (_) {}
    };

    const handleBarcodeScan = async (codeToScan) => {
        const rawCode = (codeToScan || '').trim();
        if (!rawCode) return;

        const codeLower = rawCode.toLowerCase();
        let matched = products.find(
            (p) =>
                p.barcode?.toLowerCase() === codeLower ||
                p.sku?.toLowerCase() === codeLower ||
                p.productCode?.toLowerCase() === codeLower ||
                p.productShortCode?.toLowerCase() === codeLower ||
                p.name?.toLowerCase() === codeLower
        );

        if (!matched && /^\d+$/.test(rawCode)) {
            const numVal = parseInt(rawCode, 10);
            matched = products.find(
                (p) =>
                    p.barcode === rawCode ||
                    p.productShortCode === rawCode ||
                    p.productCode?.endsWith(String(numVal))
            );
        }

        if (matched) {
            addToCart(matched);
            playBeep();
            toast.success(t('pos.scannedItem', { name: matched.name }));
            setSearchQuery('');
            return;
        }

        try {
            const { data: apiRes } = await api.get(`/products/barcode/${encodeURIComponent(rawCode)}`);
            if (apiRes?.data) {
                addToCart(apiRes.data);
                playBeep();
                toast.success(t('pos.scannedItem', { name: apiRes.data.name }));
                setSearchQuery('');
                return;
            }
        } catch (_) {
            toast.error(t('pos.noBarcodeMatch', { code: rawCode }));
        }
    };

    const addToCart = (product) => {
        const isService = product.productType === 'service';
        const { available } = getAvailableStockForProduct(product);

        if (!isService && !allowNegative && available <= 0) {
            toast.error(t('pos.errOutOfStock', { name: product.name }));
            return;
        }

        setCart((prev) => {
            const existing = prev.find((i) => i.productId === product._id);
            if (existing) {
                if (!isService && !allowNegative && existing.qty >= available) {
                    toast.error(t('pos.errOnlyAvailable', { count: available }));
                    return prev;
                }
                return prev.map((i) =>
                    i.productId === product._id ? { ...i, qty: i.qty + 1, available } : i
                );
            }

            let price =
                product.basePrice ||
                product.costs?.lastPurchaseCost ||
                product.costs?.averageCost ||
                0;
            if (selectedCustomer?.defaultDiscountPercent) {
                price = price * (1 - selectedCustomer.defaultDiscountPercent / 100);
            }

            return [
                ...prev,
                {
                    productId: product._id,
                    name: product.name,
                    code: product.productCode,
                    price: +price.toFixed(2),
                    qty: 1,
                    available,
                    isService,
                    taxRate: product.tax?.taxRate || 0,
                    taxable: product.tax?.taxable !== false,
                    unitOfMeasure: product.unitOfMeasure || 'pc',
                },
            ];
        });
    };

    const updateQty = (productId, delta) => {
        setCart((prev) =>
            prev
                .map((i) => {
                    if (i.productId !== productId) return i;
                    const liveStock = stockMap.get(String(productId));
                    const liveAvailable = liveStock
                        ? Math.max(0, liveStock.openStock - liveStock.reserved)
                        : i.available;
                    const newQty = i.qty + delta;
                    if (newQty <= 0) return null;
                    if (!i.isService && !allowNegative && newQty > liveAvailable) {
                        toast.error(t('pos.errOnlyAvailable', { count: liveAvailable }));
                        return i;
                    }
                    return { ...i, qty: newQty, available: liveAvailable };
                })
                .filter(Boolean)
        );
    };

    const setQty = (productId, qty) => {
        setCart((prev) =>
            prev
                .map((i) => {
                    if (i.productId !== productId) return i;
                    const liveStock = stockMap.get(String(productId));
                    const liveAvailable = liveStock
                        ? Math.max(0, liveStock.openStock - liveStock.reserved)
                        : i.available;
                    const newQty = Math.max(0, +qty || 0);
                    if (!i.isService && !allowNegative && newQty > liveAvailable) {
                        toast.error(t('pos.errOnlyAvailable', { count: liveAvailable }));
                        return i;
                    }
                    return { ...i, qty: newQty, available: liveAvailable };
                })
                .filter((i) => i.qty > 0)
        );
    };

    const setPrice = (productId, price) => {
        setCart((prev) =>
            prev.map((i) => (i.productId !== productId ? i : { ...i, price }))
        );
    };

    const removeFromCart = (productId) => {
        setCart((prev) => prev.filter((i) => i.productId !== productId));
    };

    const clearCart = () => {
        if (cart.length === 0) return;
        if (window.confirm(t('pos.confirmClearCart'))) setCart([]);
    };

    // Totals
    const totals = useMemo(() => {
        let subtotal = 0;
        let totalTax = 0;
        cart.forEach((item) => {
            const lineSub = item.qty * (+item.price || 0);
            subtotal += lineSub;
            if (taxMode === 'override') {
                totalTax += lineSub * ((+overrideTaxRate || 0) / 100);
            } else if (item.taxable) {
                totalTax += lineSub * (item.taxRate / 100);
            }
        });
        const orderDisc = (subtotal * (+orderDiscountPercent || 0)) / 100;
        const grandTotal = subtotal - orderDisc + totalTax;
        return {
            subtotal: +subtotal.toFixed(2),
            orderDiscount: +orderDisc.toFixed(2),
            totalTax: +totalTax.toFixed(2),
            grandTotal: +grandTotal.toFixed(2),
            itemCount: cart.reduce((s, i) => s + i.qty, 0),
        };
    }, [cart, orderDiscountPercent, taxMode, overrideTaxRate]);

    const isValidObjectId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

    const handleCheckout = async (saveAsDraft = false) => {
        if (!customerId || !customerId.trim()) {
            toast.error(t('pos.errSelectCustomer'));
            return;
        }
        if (!sourceWarehouseId) {
            toast.error(t('pos.errSelectWarehouse'));
            return;
        }
        if (cart.length === 0) {
            toast.error(t('pos.errCartEmpty'));
            return;
        }

        let activeCustomerId = customerId;
        if (!isValidObjectId(customerId)) {
            const exactMatch = customers.find(
                (c) => c.displayName?.toLowerCase() === customerId.trim().toLowerCase()
            );
            if (exactMatch) {
                activeCustomerId = exactMatch._id;
            } else {
                try {
                    const payload = {
                        displayName: customerId.trim(),
                        legalName: customerId.trim(),
                        status: 'active',
                        paymentTerms: {
                            type: 'cod',
                            creditDays: 0,
                            creditLimit: 0,
                        },
                    };
                    const res = await api.post('/customers', payload);
                    if (res.data?.success && res.data?.data) {
                        const newCust = res.data.data;
                        toast.success(`Created customer: ${newCust.displayName}`);
                        activeCustomerId = newCust._id;
                        queryClient.invalidateQueries({ queryKey: ['customers'] });
                    } else {
                        toast.error('Failed to auto-create customer');
                        return;
                    }
                } catch (err) {
                    toast.error(
                        err.response?.data?.message || 'Failed to auto-create new customer'
                    );
                    return;
                }
            }
        }

        if (!saveAsDraft) {
            if (paymentMethod !== 'cash' && !bankAccountId) {
                toast.error(t('pos.errSelectAccount'));
                return;
            }
            if (paymentMethod === 'cheque') {
                if (!chequeNumber) {
                    toast.error(t('pos.errEnterChequeNo'));
                    return;
                }
                if (!chequeDate) {
                    toast.error(t('pos.errSelectChequeDate'));
                    return;
                }
                if (!bankName) {
                    toast.error(t('pos.errEnterBankName'));
                    return;
                }
            }
        }

        if (isGoToYard) {
            if (!selectedProjectId) {
                toast.error(t('pos.errSelectProject'));
                return;
            }
            if (!selectedEmployeeId) {
                toast.error(t('pos.errSelectEmployee'));
                return;
            }
        }

        const payload = {
            customerId: activeCustomerId,
            sourceWarehouseId,
            source: 'pos',
            items: cart.map((i) => ({
                productId: i.productId,
                orderedQuantity: i.qty,
                unitPrice: +i.price || 0,
                taxRate: taxMode === 'override' ? +overrideTaxRate || 0 : i.taxRate,
                taxable: taxMode === 'override' ? (+overrideTaxRate || 0) > 0 : i.taxable,
                discountPercent: 0,
            })),
            orderDiscount:
                orderDiscountPercent > 0
                    ? { type: 'percentage', value: +orderDiscountPercent }
                    : undefined,
            status: saveAsDraft ? 'draft' : 'approved',
            paymentMethod: saveAsDraft ? undefined : paymentMethod,
            bankAccountId:
                saveAsDraft || paymentMethod === 'cash' ? undefined : bankAccountId,
            paymentReference: saveAsDraft
                ? undefined
                : paymentMethod === 'card' || paymentMethod === 'bank_transfer'
                    ? paymentReference
                    : undefined,
            chequeNumber:
                saveAsDraft ? undefined : paymentMethod === 'cheque' ? chequeNumber : undefined,
            chequeDate:
                saveAsDraft ? undefined : paymentMethod === 'cheque' ? chequeDate : undefined,
            bankName:
                saveAsDraft ? undefined : paymentMethod === 'cheque' ? bankName : undefined,
            chequeStatus:
                saveAsDraft ? undefined : paymentMethod === 'cheque' ? chequeStatus : undefined,
            isGoToYard,
            projectId: isGoToYard ? selectedProjectId : undefined,
            issuedToEmployeeId: isGoToYard ? selectedEmployeeId : undefined,
        };

        try {
            const result = await createOrder.mutateAsync(payload);
            // Immediately refresh real-time stock & product queries so POS reflects remaining inventory right away
            queryClient.invalidateQueries({ queryKey: ['stock'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['projects'] });
            queryClient.invalidateQueries({ queryKey: ['expenses'] });

            toast.success(saveAsDraft ? t('pos.orderSavedDraft') : t('pos.orderCreated'));
            const completedCustomer = (customersData?.data || []).find(
                (c) => c._id === activeCustomerId
            ) || { displayName: customerId };

            setCheckoutSuccessDetails({
                order: result.data,
                customer: completedCustomer,
                items: [...cart],
                totals: { ...totals },
            });
            setCart([]);
            setCustomerId('');
            setOrderDiscountPercent(0);
            setTaxMode('item');
            setIsCartOpen(false);
            setIsGoToYard(false);
            setSelectedProjectId('');
            setSelectedEmployeeId('');
        } catch (err) {
            toast.error(
                err.response?.data?.message || err.message || 'Failed to process checkout'
            );
        }
    };

    const totalItems = totals.itemCount;
    const isSyncingStock = isFetchingProducts || isFetchingStock;

    return (
        <div
            data-no-dom-i18n="true"
            className="h-[calc(100%+1.5rem)] sm:h-[calc(100%+2rem)] lg:h-[calc(100%+3rem)] flex flex-col bg-gray-100 dark:bg-slate-900 -m-3 sm:-m-4 lg:-m-6 overflow-hidden"
        >
            {/* ─── TOP BAR ─── */}
            <div className="bg-white dark:bg-[#111F33] border-b border-gray-200 dark:border-slate-800 shadow-xs z-20 flex-shrink-0">
                <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 dark:border-slate-800 flex-wrap sm:flex-nowrap">
                    <button
                        onClick={() => navigate('/sales-orders')}
                        className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-slate-300 cursor-pointer"
                        title={t('pos.backToOrders')}
                    >
                        <ArrowLeft size={18} />
                    </button>

                    <div className="flex-1 flex items-center gap-2 min-w-[200px]">
                        <div className="flex-1 min-w-0">
                            <CustomerAutocompleteSelect
                                placeholder={t('pos.selectCustomerPlaceholder')}
                                customers={customers}
                                value={customerId}
                                onChange={(val) => setCustomerId(val)}
                                onCreated={() => {
                                    queryClient.invalidateQueries({ queryKey: ['customers'] });
                                }}
                            />
                        </div>
                        <button
                            onClick={() => setIsCustomerModalOpen(true)}
                            className="p-2 rounded-xl bg-primary-50 dark:bg-slate-800 text-primary-600 dark:text-sky-400 hover:bg-primary-100 transition-colors flex-shrink-0 cursor-pointer"
                            title={t('pos.quickAddCustomer')}
                        >
                            <UserPlus size={16} />
                        </button>
                    </div>

                    {/* View mode switcher (Grid / List), Refresh Stock, Language/Currency & Settings */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                        <div className="hidden sm:inline-flex items-center rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 p-0.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                    viewMode === 'grid'
                                        ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-sky-400 shadow-2xs'
                                        : 'text-gray-400 hover:text-gray-700'
                                }`}
                                title={isItalian ? 'Vista Griglia' : 'Grid View'}
                            >
                                <LayoutGrid size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                    viewMode === 'list'
                                        ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-sky-400 shadow-2xs'
                                        : 'text-gray-400 hover:text-gray-700'
                                }`}
                                title={isItalian ? 'Vista Elenco' : 'List View'}
                            >
                                <List size={15} />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleManualRefreshStock}
                            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300 transition-colors cursor-pointer"
                            title={t('pos.refreshStock')}
                        >
                            <RefreshCw
                                size={16}
                                className={isSyncingStock ? 'animate-spin text-emerald-500' : ''}
                            />
                        </button>

                        <div className="hidden md:block">
                            <LocaleCurrencySwitcher compact />
                        </div>

                        <button
                            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                            className={`p-2 rounded-xl transition-colors flex-shrink-0 cursor-pointer ${
                                isSettingsOpen
                                    ? 'bg-primary-100 text-primary-600'
                                    : 'hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300'
                            }`}
                            title={t('pos.settings')}
                        >
                            <SlidersHorizontal size={18} />
                        </button>
                    </div>
                </div>

                {/* Collapsible settings panel */}
                {isSettingsOpen && (
                    <div className="px-3 py-2.5 bg-gray-50 dark:bg-slate-800/70 border-b border-gray-100 dark:border-slate-800 flex flex-wrap gap-3 items-center text-sm">
                        <div className="flex items-center gap-2 min-w-[180px] flex-1">
                            <Package size={14} className="text-gray-400 flex-shrink-0" />
                            <div className="flex-1">
                                <Select
                                    placeholder={t('pos.warehouse')}
                                    options={warehouses.map((w) => ({
                                        value: w._id,
                                        label: w.name,
                                    }))}
                                    value={sourceWarehouseId}
                                    onChange={(e) => {
                                        setSourceWarehouseId(e.target.value);
                                        setCart([]);
                                    }}
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Tag size={14} className="text-gray-400" />
                            <span className="text-gray-600 dark:text-slate-300 text-xs">
                                {t('pos.discount')}
                            </span>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                value={orderDiscountPercent}
                                onChange={(e) => setOrderDiscountPercent(e.target.value)}
                                className="w-16 px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg text-sm text-right bg-white dark:bg-[#111F33] text-gray-900 dark:text-white"
                            />
                            <span className="text-gray-500 text-xs">%</span>
                        </div>

                        <div className="flex items-center gap-2">
                            <Zap size={14} className="text-gray-400" />
                            <span className="text-gray-600 dark:text-slate-300 text-xs">
                                {t('pos.tax')}
                            </span>
                            {taxMode === 'item' ? (
                                <>
                                    <span className="text-xs text-gray-500 dark:text-slate-400">
                                        {t('pos.perItemRates')}
                                    </span>
                                    <button
                                        onClick={() => setTaxMode('override')}
                                        className="text-xs text-primary-600 dark:text-sky-400 hover:underline cursor-pointer"
                                    >
                                        {t('pos.override')}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.5"
                                        value={overrideTaxRate}
                                        onChange={(e) => setOverrideTaxRate(e.target.value)}
                                        className="w-14 px-2 py-1.5 border border-gray-200 dark:border-slate-700 rounded-lg text-sm text-right bg-white dark:bg-[#111F33] text-gray-900 dark:text-white"
                                    />
                                    <span className="text-xs text-gray-500">%</span>
                                    <button
                                        onClick={() => setTaxMode('item')}
                                        className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-white cursor-pointer"
                                    >
                                        {t('pos.reset')}
                                    </button>
                                </>
                            )}
                        </div>

                        {selectedCustomer && (
                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 dark:bg-emerald-950/50 border border-green-200 dark:border-emerald-800 rounded-lg text-xs text-green-700 dark:text-emerald-300">
                                <CheckCircle size={12} />
                                <span>
                                    {t('pos.credit')}{' '}
                                    <strong>
                                        {fmt(selectedCustomer.creditStatus?.availableCredit || 0)}
                                    </strong>
                                </span>
                                {selectedCustomer.creditStatus?.onCreditHold && (
                                    <span className="ml-1 px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium">
                                        {t('pos.hold')}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Search bar & Barcode Scanner input */}
                <div className="px-3 py-2">
                    <div className="relative">
                        <Search
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400"
                        />
                        <input
                            ref={searchRef}
                            type="text"
                            placeholder={t('pos.scanPlaceholder')}
                            className="w-full pl-9 pr-28 py-2.5 border-2 border-emerald-500/30 rounded-xl text-sm bg-emerald-50/20 dark:bg-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 transition-all outline-none font-medium"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleBarcodeScan(searchQuery);
                                }
                            }}
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                            {searchQuery ? (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="text-gray-400 hover:text-gray-600 cursor-pointer"
                                >
                                    <X size={14} />
                                </button>
                            ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                    {t('pos.scannerActive')}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Category tabs */}
                <div className="flex gap-1.5 px-3 pb-2.5 overflow-x-auto scrollbar-hide">
                    <button
                        onClick={() => setActiveCategory('all')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 cursor-pointer ${
                            activeCategory === 'all'
                                ? 'bg-primary-600 text-white shadow-sm shadow-primary-200'
                                : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        {t('pos.allCategories')} ({products.length})
                    </button>
                    {categories.map((c) => {
                        const count = products.filter(
                            (p) => (p.categoryId?._id || p.categoryId) === c._id
                        ).length;
                        return (
                            <button
                                key={c._id}
                                onClick={() => setActiveCategory(c._id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 cursor-pointer ${
                                    activeCategory === c._id
                                        ? 'bg-primary-600 text-white shadow-sm shadow-primary-200'
                                        : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                {t(c.name)} {count > 0 && `(${count})`}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ─── MAIN AREA ─── */}
            <div className="flex-1 flex overflow-hidden">
                {/* ─── PRODUCT CATALOG (GRID OR LIST WITH UNIVERSAL REAL-TIME STOCK VISIBILITY) ─── */}
                <div className="flex-1 overflow-y-auto p-3">
                    {filteredProducts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                            <Package size={48} className="mb-3 text-gray-300 dark:text-slate-600" />
                            <p className="font-medium text-gray-500 dark:text-slate-400">
                                {t('pos.noProductsFound')}
                            </p>
                            <p className="text-sm mt-1">{t('pos.tryDifferentSearch')}</p>
                        </div>
                    ) : viewMode === 'list' ? (
                        /* ─── COMPACT ROW / TABLE VIEW (Mandatory Stock Column on Every Row) ─── */
                        <div className="bg-white dark:bg-[#111F33] rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-xs">
                            <table className="min-w-full divide-y divide-gray-100 dark:divide-slate-800 text-sm">
                                <thead className="bg-gray-50 dark:bg-slate-800/80 text-xs font-bold uppercase text-gray-500 dark:text-slate-400">
                                    <tr>
                                        <th className="px-4 py-3 text-left">{t('Item Code')}</th>
                                        <th className="px-4 py-3 text-left">{t('Item Name')}</th>
                                        <th className="px-4 py-3 text-center">
                                            {isItalian ? 'Scorta Disponibile' : 'Available Stock'}
                                        </th>
                                        <th className="px-4 py-3 text-right">{t('Price')}</th>
                                        <th className="px-4 py-3 text-center w-20"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                    {filteredProducts.map((p) => {
                                        const isService = p.productType === 'service';
                                        const { available, reserve } = getAvailableStockForProduct(p);
                                        const inCart = cart.find((i) => i.productId === p._id);
                                        const remainingAfterCart = Math.max(
                                            0,
                                            available - (inCart?.qty || 0)
                                        );
                                        const isZeroStock = !isService && available <= 0;
                                        const isDisabled = !isService && !allowNegative && available <= 0;
                                        const isLowStock = !isService && available > 0 && available <= 5;
                                        const uom = p.unitOfMeasure || (isItalian ? 'pz' : 'pcs');
                                        const displayPrice =
                                            p.basePrice ||
                                            p.costs?.lastPurchaseCost ||
                                            p.costs?.averageCost ||
                                            0;

                                        return (
                                            <tr
                                                key={p._id}
                                                onClick={() => !isDisabled && addToCart(p)}
                                                className={`transition-colors ${
                                                    isDisabled
                                                        ? 'bg-gray-50/70 dark:bg-slate-900/40 cursor-not-allowed'
                                                        : 'hover:bg-emerald-50/50 dark:hover:bg-slate-800/60 cursor-pointer'
                                                } ${inCart ? 'bg-primary-50/40 dark:bg-sky-950/25' : ''}`}
                                            >
                                                <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-slate-400">
                                                    {p.productCode}
                                                </td>
                                                <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">
                                                    <div className="flex items-center gap-2">
                                                        <span>{p.name}</span>
                                                        {inCart && (
                                                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary-600 text-white">
                                                                ×{inCart.qty}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                                                            isZeroStock
                                                                ? 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                                                                : isLowStock
                                                                    ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                                                    : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                                        }`}
                                                    >
                                                        <Boxes size={12} />
                                                        {isZeroStock
                                                            ? t('pos.outOfStockBadge')
                                                            : inCart
                                                                ? `${t('pos.remainingAfterCart', {
                                                                      rem: remainingAfterCart,
                                                                      total: available,
                                                                  })} ${uom}`
                                                                : `${t('pos.availableStock', {
                                                                      count: available,
                                                                  })} ${uom}`}
                                                    </span>
                                                    {isZeroStock && reserve > 0 && (
                                                        <span className="block text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 font-semibold">
                                                            ({t('pos.reserveStockNote', { count: reserve })})
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-primary-600 dark:text-sky-400">
                                                    {fmt(displayPrice)}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <button
                                                        type="button"
                                                        disabled={isDisabled}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            addToCart(p);
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        <Plus size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        /* ─── PRODUCT GRID VIEW (Mandatory Prominent Stock Badge on EVERY Card) ─── */
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5">
                            {filteredProducts.map((p) => {
                                const isService = p.productType === 'service';
                                const { available, reserve } = getAvailableStockForProduct(p);
                                const inCart = cart.find((i) => i.productId === p._id);
                                const remainingAfterCart = Math.max(0, available - (inCart?.qty || 0));
                                const isZeroStock = !isService && available <= 0;
                                const isDisabled = !isService && !allowNegative && available <= 0;
                                const isLowStock = !isService && available > 0 && available <= 5;
                                const uom = p.unitOfMeasure || (isItalian ? 'pz' : 'pcs');
                                const displayPrice =
                                    p.basePrice ||
                                    p.costs?.lastPurchaseCost ||
                                    p.costs?.averageCost ||
                                    0;

                                return (
                                    <button
                                        key={p._id}
                                        onClick={() => addToCart(p)}
                                        disabled={isDisabled}
                                        className={`
                                            relative text-left bg-white dark:bg-[#111F33] border rounded-2xl p-3 transition-all duration-150 flex flex-col justify-between
                                            ${
                                                isDisabled
                                                    ? 'border-red-200/80 dark:border-red-900/50 bg-gray-50/90 dark:bg-[#0F1B2D] cursor-not-allowed'
                                                    : 'border-gray-200 dark:border-slate-800 hover:shadow-lg hover:-translate-y-0.5 active:scale-95 cursor-pointer'
                                            }
                                            ${
                                                inCart
                                                    ? 'ring-2 ring-primary-500 shadow-md shadow-primary-100 dark:shadow-none'
                                                    : 'shadow-xs'
                                            }
                                        `}
                                    >
                                        {/* Cart quantity badge */}
                                        {inCart && (
                                            <div className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-primary-600 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-md z-10">
                                                {inCart.qty}
                                            </div>
                                        )}

                                        <div>
                                            {/* Top Mandatory Available Stock Banner on Every Card */}
                                            <div className="flex items-center justify-between gap-1 mb-2">
                                                <span
                                                    className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg font-extrabold border ${
                                                        isZeroStock
                                                            ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                                                            : isLowStock
                                                                ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                                                                : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                                    }`}
                                                >
                                                    <Boxes size={11} className="flex-shrink-0" />
                                                    <span>
                                                        {isZeroStock
                                                            ? t('pos.outOfStockBadge')
                                                            : inCart
                                                                ? t('pos.remainingAfterCart', {
                                                                      rem: remainingAfterCart,
                                                                      total: available,
                                                                  })
                                                                : `${t('pos.availableStock', {
                                                                      count: available,
                                                                  })} ${uom}`}
                                                    </span>
                                                </span>
                                            </div>

                                            {/* Product icon area */}
                                            <div
                                                className={`aspect-video rounded-xl mb-2.5 flex items-center justify-center ${
                                                    inCart
                                                        ? 'bg-primary-50 dark:bg-sky-950/40'
                                                        : isDisabled
                                                            ? 'bg-gray-100 dark:bg-slate-800/50 opacity-60'
                                                            : 'bg-gray-50 dark:bg-slate-800/80'
                                                }`}
                                            >
                                                <Package
                                                    size={26}
                                                    className={
                                                        inCart
                                                            ? 'text-primary-500'
                                                            : 'text-gray-300 dark:text-slate-600'
                                                    }
                                                />
                                            </div>

                                            <p
                                                className={`text-xs font-semibold line-clamp-2 mb-1 leading-tight ${
                                                    isDisabled
                                                        ? 'text-gray-500 dark:text-slate-400'
                                                        : 'text-gray-800 dark:text-white'
                                                }`}
                                            >
                                                {p.name}
                                            </p>
                                            <p className="text-[11px] text-gray-400 dark:text-slate-500 font-mono mb-2">
                                                {p.productCode}
                                            </p>
                                        </div>

                                        <div className="pt-1.5 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between gap-1">
                                            <p className="text-sm font-extrabold text-primary-600 dark:text-sky-400">
                                                {fmt(displayPrice)}
                                            </p>
                                            {isZeroStock && reserve > 0 ? (
                                                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                                    {t('pos.reserveStockNote', { count: reserve })}
                                                </span>
                                            ) : (
                                                <span className="text-[11px] font-semibold text-gray-400 dark:text-slate-500">
                                                    /{uom}
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                    <div className="h-24 lg:hidden" />
                </div>

                {/* ─── DESKTOP CART (lg+) ─── */}
                <div className="hidden lg:flex w-[360px] xl:w-[400px] bg-white dark:bg-[#111F33] border-l border-gray-200 dark:border-slate-800 flex-col shadow-xl overflow-y-auto">
                    <CartPanel
                        cart={cart}
                        stockMap={stockMap}
                        totals={totals}
                        fmt={fmt}
                        t={t}
                        isItalian={isItalian}
                        orderDiscountPercent={orderDiscountPercent}
                        updateQty={updateQty}
                        setQty={setQty}
                        setPrice={setPrice}
                        removeFromCart={removeFromCart}
                        clearCart={clearCart}
                        handleCheckout={handleCheckout}
                        isPending={createOrder.isPending}
                        customerId={customerId}
                        embedded
                        paymentMethod={paymentMethod}
                        setPaymentMethod={setPaymentMethod}
                        bankAccountId={bankAccountId}
                        setBankAccountId={setBankAccountId}
                        paymentReference={paymentReference}
                        setPaymentReference={setPaymentReference}
                        chequeNumber={chequeNumber}
                        setChequeNumber={setChequeNumber}
                        chequeDate={chequeDate}
                        setChequeDate={setChequeDate}
                        bankName={bankName}
                        setBankName={setBankName}
                        chequeStatus={chequeStatus}
                        setChequeStatus={setChequeStatus}
                        bankAccounts={bankAccounts}
                        isGoToYard={isGoToYard}
                        setIsGoToYard={setIsGoToYard}
                        selectedProjectId={selectedProjectId}
                        setSelectedProjectId={setSelectedProjectId}
                        selectedEmployeeId={selectedEmployeeId}
                        setSelectedEmployeeId={setSelectedEmployeeId}
                        activeProjectsList={activeProjectsList}
                        activeEmployeesList={activeEmployeesList}
                    />
                </div>
            </div>

            {/* ─── MOBILE FLOATING CART BUTTON ─── */}
            <div className="lg:hidden fixed bottom-5 inset-x-0 flex justify-center z-30 pointer-events-none">
                <button
                    id="pos-cart-fab"
                    onClick={() => setIsCartOpen(true)}
                    disabled={cart.length === 0}
                    className={`
                        pointer-events-auto flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl transition-all duration-200 cursor-pointer
                        ${
                            cart.length === 0
                                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                : 'bg-primary-600 text-white hover:bg-primary-700 active:scale-95'
                        }
                    `}
                >
                    <div className="relative">
                        <ShoppingCart size={22} />
                        {totalItems > 0 && (
                            <span className="absolute -top-2 -right-2 w-5 h-5 bg-white text-primary-700 text-xs font-bold rounded-full flex items-center justify-center">
                                {totalItems}
                            </span>
                        )}
                    </div>
                    <div className="text-left">
                        <div className="text-xs opacity-80 font-medium leading-none mb-0.5">
                            {totalItems === 0
                                ? t('pos.cartEmpty')
                                : `${totalItems} ${
                                      totalItems === 1 ? t('pos.itemSingular') : t('pos.itemPlural')
                                  }`}
                        </div>
                        <div className="font-bold text-base leading-none">
                            {fmt(totals.grandTotal)}
                        </div>
                    </div>
                    <ChevronUp size={18} className="opacity-70" />
                </button>
            </div>

            {/* ─── MOBILE CART DRAWER ─── */}
            {isCartOpen && (
                <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end">
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                        onClick={() => setIsCartOpen(false)}
                    />

                    <div
                        ref={cartDrawerRef}
                        className="relative bg-white dark:bg-[#111F33] rounded-t-3xl shadow-2xl max-h-[85vh] overflow-y-auto flex flex-col animate-slideUp text-gray-900 dark:text-white"
                        style={{
                            animation: 'slideUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
                        }}
                    >
                        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
                            <div className="w-10 h-1 bg-gray-200 dark:bg-slate-700 rounded-full" />
                        </div>

                        <div className="flex items-center justify-between px-5 pb-3 pt-2 border-b border-gray-100 dark:border-slate-800 flex-shrink-0">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-xl bg-primary-100 dark:bg-slate-800 flex items-center justify-center">
                                    <ShoppingCart size={16} className="text-primary-600" />
                                </div>
                                <div>
                                    <h2 className="font-bold text-gray-900 dark:text-white">
                                        {t('pos.yourCart')}
                                    </h2>
                                    {totals.itemCount > 0 && (
                                        <p className="text-xs text-gray-500">
                                            {totals.itemCount}{' '}
                                            {totals.itemCount === 1
                                                ? t('pos.itemSingular')
                                                : t('pos.itemPlural')}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => setIsCartOpen(false)}
                                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-gray-400 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <CartPanel
                            cart={cart}
                            stockMap={stockMap}
                            totals={totals}
                            fmt={fmt}
                            t={t}
                            isItalian={isItalian}
                            orderDiscountPercent={orderDiscountPercent}
                            updateQty={updateQty}
                            setQty={setQty}
                            setPrice={setPrice}
                            removeFromCart={removeFromCart}
                            clearCart={clearCart}
                            handleCheckout={handleCheckout}
                            isPending={createOrder.isPending}
                            customerId={customerId}
                            paymentMethod={paymentMethod}
                            setPaymentMethod={setPaymentMethod}
                            bankAccountId={bankAccountId}
                            setBankAccountId={setBankAccountId}
                            paymentReference={paymentReference}
                            setPaymentReference={setPaymentReference}
                            chequeNumber={chequeNumber}
                            setChequeNumber={setChequeNumber}
                            chequeDate={chequeDate}
                            setChequeDate={setChequeDate}
                            bankName={bankName}
                            setBankName={setBankName}
                            chequeStatus={chequeStatus}
                            setChequeStatus={setChequeStatus}
                            bankAccounts={bankAccounts}
                            isGoToYard={isGoToYard}
                            setIsGoToYard={setIsGoToYard}
                            selectedProjectId={selectedProjectId}
                            setSelectedProjectId={setSelectedProjectId}
                            selectedEmployeeId={selectedEmployeeId}
                            setSelectedEmployeeId={setSelectedEmployeeId}
                            activeProjectsList={activeProjectsList}
                            activeEmployeesList={activeEmployeesList}
                        />
                    </div>
                </div>
            )}

            {/* ─── TOP-LEVEL POS RECEIPT MODAL (Works on both Desktop & Mobile!) ─── */}
            {checkoutSuccessDetails && (
                <div className="print-receipt-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div
                        id="pos-receipt-print-area"
                        className="bg-white text-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
                    >
                        <div className="text-center border-b pb-4">
                            <h2 className="text-xl font-black text-slate-800 uppercase tracking-wider">
                                {settings?.companyName || 'ITALANKA ABRASIVES'}
                            </h2>
                            {(settings?.companyAddress || settings?.companyPhone) && (
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {[settings?.companyAddress, settings?.companyPhone]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            )}
                            <p className="text-sm font-bold text-gray-700 mt-2">
                                {t('pos.receiptTitle')}
                            </p>
                        </div>

                        <div className="text-xs space-y-1 text-gray-600">
                            <p>
                                <span className="font-bold">{t('pos.billTo')}</span>{' '}
                                {checkoutSuccessDetails.customer.displayName ||
                                    checkoutSuccessDetails.customer.companyName}
                            </p>
                            {checkoutSuccessDetails.customer.customerCode && (
                                <p>
                                    <span className="font-bold">{t('pos.customerCode')}</span>{' '}
                                    {checkoutSuccessDetails.customer.customerCode}
                                </p>
                            )}
                            <p>
                                <span className="font-bold">{t('pos.date')}</span>{' '}
                                {new Date().toLocaleString(isItalian ? 'it-IT' : 'en-GB')}
                            </p>
                            <p>
                                <span className="font-bold">{t('pos.orderRef')}</span>{' '}
                                {checkoutSuccessDetails.order?.orderNumber ||
                                    checkoutSuccessDetails.order?._id}
                            </p>
                        </div>

                        <div className="border-t border-b py-2 my-2">
                            <table className="w-full text-xs text-left">
                                <thead>
                                    <tr className="border-b text-gray-500 font-bold">
                                        <th className="py-1">{t('pos.itemDescription')}</th>
                                        <th className="py-1 text-right">{t('pos.qty')}</th>
                                        <th className="py-1 text-right">{t('pos.price')}</th>
                                        <th className="py-1 text-right">{t('pos.total')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {checkoutSuccessDetails.items.map((item, idx) => (
                                        <tr
                                            key={idx}
                                            className="border-b border-gray-100 text-slate-800"
                                        >
                                            <td className="py-2">{item.name}</td>
                                            <td className="py-2 text-right font-mono">{item.qty}</td>
                                            <td className="py-2 text-right font-mono">
                                                {fmt(item.price)}
                                            </td>
                                            <td className="py-2 text-right font-mono">
                                                {fmt(item.qty * item.price)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="text-xs space-y-1 text-right font-mono text-slate-700">
                            <p>
                                {t('pos.subtotal')}: {fmt(checkoutSuccessDetails.totals.subtotal)}
                            </p>
                            {checkoutSuccessDetails.totals.orderDiscount > 0 && (
                                <p className="text-red-500">
                                    {t('common.discount')}: -
                                    {fmt(checkoutSuccessDetails.totals.orderDiscount)}
                                </p>
                            )}
                            {checkoutSuccessDetails.totals.totalTax > 0 && (
                                <p>
                                    {t('common.tax')}: +{fmt(checkoutSuccessDetails.totals.totalTax)}
                                </p>
                            )}
                            <p className="text-sm font-bold text-slate-800 border-t pt-1">
                                {t('pos.grandTotal')}{' '}
                                {fmt(checkoutSuccessDetails.totals.grandTotal)}
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-4 print:hidden">
                            <button
                                onClick={() => {
                                    const printContent = document.getElementById(
                                        'pos-receipt-print-area'
                                    ).innerHTML;
                                    const orderNumber =
                                        checkoutSuccessDetails.order?.orderNumber || 'N/A';
                                    const printWindow = window.open('', '', 'width=800,height=600');
                                    printWindow.document.write(`
                                        <html>
                                        <head>
                                            <title>${t('pos.receiptTitle')} - ${orderNumber}</title>
                                            <style>
                                                body { font-family: Arial, sans-serif; padding: 20px; margin: 0; color: #1e293b; }
                                                table { width: 100%; border-collapse: collapse; }
                                                th, td { padding: 8px; text-align: left; border-bottom: 1px solid #e5e7eb; }
                                                th { font-weight: bold; }
                                                .text-right { text-align: right; }
                                                .text-center { text-align: center; }
                                                .border-b { border-bottom: 2px solid #1e293b; }
                                                .border-t { border-top: 2px solid #1e293b; }
                                                .font-bold { font-weight: bold; }
                                                .text-sm { font-size: 12px; }
                                                .text-xs { font-size: 11px; }
                                                .print\\:hidden { display: none !important; }
                                            </style>
                                        </head>
                                        <body>${printContent}</body>
                                        </html>
                                    `);
                                    printWindow.document.close();
                                    printWindow.onload = function () {
                                        printWindow.print();
                                        printWindow.close();
                                    };
                                }}
                                className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold transition shadow-md cursor-pointer"
                            >
                                {t('pos.printReceipt')}
                            </button>
                            <button
                                onClick={() => setCheckoutSuccessDetails(null)}
                                className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer"
                            >
                                {t('pos.closeReceipt')}
                            </button>
                            <button
                                onClick={() => {
                                    const orderId = checkoutSuccessDetails.order?._id;
                                    setCheckoutSuccessDetails(null);
                                    navigate(`/sales-orders/${orderId}`);
                                }}
                                className="w-full py-2 px-3 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
                            >
                                {t('pos.closeAndViewOrder')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes slideUp {
                    from { transform: translateY(100%); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
                .scrollbar-hide::-webkit-scrollbar { display: none; }
                .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>

            <QuickCreateCustomerModal
                isOpen={isCustomerModalOpen}
                onClose={() => setIsCustomerModalOpen(false)}
                onCreated={(c) => setCustomerId(c._id)}
            />
        </div>
    );
}

// ─── REUSABLE CART PANEL ───
function CartPanel({
    cart,
    stockMap,
    totals,
    fmt,
    t,
    orderDiscountPercent,
    updateQty,
    setQty,
    setPrice,
    removeFromCart,
    clearCart,
    handleCheckout,
    isPending,
    customerId,
    embedded,
    paymentMethod,
    setPaymentMethod,
    bankAccountId,
    setBankAccountId,
    paymentReference,
    setPaymentReference,
    chequeNumber,
    setChequeNumber,
    chequeDate,
    setChequeDate,
    bankName,
    setBankName,
    chequeStatus,
    setChequeStatus,
    bankAccounts,
    isGoToYard,
    setIsGoToYard,
    selectedProjectId,
    setSelectedProjectId,
    selectedEmployeeId,
    setSelectedEmployeeId,
    activeProjectsList,
    activeEmployeesList,
}) {
    return (
        <>
            <div
                className={`flex-1 min-h-[5.5rem] overflow-y-auto ${embedded ? 'p-4' : 'px-4 pt-2 pb-3'} space-y-2`}
            >
                {cart.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                        <ShoppingCart size={40} className="mb-3 text-gray-200 dark:text-slate-700" />
                        <p className="font-medium text-gray-400">{t('pos.cartEmpty')}</p>
                        <p className="text-xs mt-1 text-gray-300 dark:text-slate-500">
                            {t('pos.tapProductsToAdd')}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide">
                                {t('pos.items')}
                            </span>
                            <button
                                onClick={clearCart}
                                className="text-xs text-red-500 hover:text-red-700 hover:underline cursor-pointer"
                            >
                                {t('pos.clearAll')}
                            </button>
                        </div>
                        {cart.map((item) => {
                            const liveSt = stockMap?.get(String(item.productId));
                            const liveAvail = liveSt
                                ? Math.max(0, liveSt.openStock - liveSt.reserved)
                                : item.available;
                            const remaining = Math.max(0, liveAvail - item.qty);

                            return (
                                <div
                                    key={item.productId}
                                    className="bg-gray-50 dark:bg-[#132238] border border-gray-100 dark:border-slate-800 rounded-2xl p-3"
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1 min-w-0 pr-2">
                                            <p className="text-sm font-semibold text-gray-800 dark:text-white leading-tight truncate">
                                                {item.name}
                                            </p>
                                            <div className="flex items-center gap-1.5 text-xs text-gray-400 font-mono mt-0.5 flex-wrap">
                                                <span>{item.code}</span>
                                                <span>·</span>
                                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                                    {t('pos.availShort')} {liveAvail} ({remaining})
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => removeFromCart(item.productId)}
                                            className="w-6 h-6 flex items-center justify-center rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 transition-colors flex-shrink-0 cursor-pointer"
                                        >
                                            <X size={13} />
                                        </button>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1 bg-white dark:bg-[#111F33] border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
                                            <button
                                                onClick={() => updateQty(item.productId, -1)}
                                                className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-slate-300 cursor-pointer"
                                            >
                                                <Minus size={13} />
                                            </button>
                                            <input
                                                type="number"
                                                value={item.qty}
                                                min="1"
                                                max={item.isService ? undefined : liveAvail}
                                                onChange={(e) =>
                                                    setQty(item.productId, e.target.value)
                                                }
                                                className="w-10 text-center text-sm font-semibold bg-transparent border-0 focus:ring-0 p-0 dark:text-white"
                                            />
                                            <button
                                                onClick={() => updateQty(item.productId, 1)}
                                                className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors text-gray-600 dark:text-slate-300 cursor-pointer"
                                            >
                                                <Plus size={13} />
                                            </button>
                                        </div>

                                        <div className="text-right flex flex-col items-end">
                                            <p className="text-sm font-bold text-gray-800 dark:text-white">
                                                {fmt(item.qty * (+item.price || 0))}
                                            </p>
                                            <div className="flex items-center gap-1 mt-0.5">
                                                <input
                                                    type="number"
                                                    value={item.price}
                                                    min="0"
                                                    step="0.01"
                                                    onChange={(e) =>
                                                        setPrice(item.productId, e.target.value)
                                                    }
                                                    className="w-20 text-right text-xs border border-gray-200 dark:border-slate-700 bg-white dark:bg-[#111F33] dark:text-white rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-primary-500 font-medium font-mono"
                                                />
                                                <span className="text-xs text-gray-400">
                                                    {t('pos.each')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </>
                )}
            </div>

            {cart.length > 0 && (
                <div className="border-t border-gray-100 dark:border-slate-800 bg-white dark:bg-[#111F33] flex-shrink-0 px-4 pt-3 space-y-2.5">
                    <div className="space-y-1.5">
                        <div className="flex justify-between text-sm text-gray-600 dark:text-slate-300">
                            <span>{t('pos.subtotal')}</span>
                            <span className="font-medium">{fmt(totals.subtotal)}</span>
                        </div>

                        {totals.orderDiscount > 0 && (
                            <div className="flex justify-between text-sm text-green-600">
                                <span>
                                    {t('common.discount')} ({orderDiscountPercent}%)
                                </span>
                                <span className="font-medium">-{fmt(totals.orderDiscount)}</span>
                            </div>
                        )}

                        <div className="flex justify-between text-sm text-gray-600 dark:text-slate-300">
                            <span>{t('common.tax')}</span>
                            <span className="font-medium">{fmt(totals.totalTax)}</span>
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-gray-100 dark:border-slate-800">
                        <span className="font-bold text-gray-900 dark:text-white text-base">
                            {t('pos.total')}
                        </span>
                        <span className="text-xl font-extrabold text-primary-600 dark:text-sky-400">
                            {fmt(totals.grandTotal)}
                        </span>
                    </div>

                    {/* Issue to Project */}
                    <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                        <label
                            className={`flex items-center space-x-2 text-xs font-bold p-2 rounded-xl border transition-all cursor-pointer ${
                                isGoToYard
                                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                                    : 'bg-slate-50 dark:bg-slate-800/60 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-gray-100'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={isGoToYard}
                                onChange={(e) => setIsGoToYard(e.target.checked)}
                                className="rounded text-amber-600 focus:ring-amber-500 border-amber-300 w-4 h-4"
                            />
                            <span>{t('pos.goToYard')}</span>
                        </label>

                        {isGoToYard && (
                            <div className="grid grid-cols-1 gap-2.5 mt-2 bg-amber-50/70 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200 dark:border-amber-800 shadow-xs">
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-amber-900 dark:text-amber-200 flex justify-between">
                                        <span>{t('pos.selectProject')}</span>
                                        {selectedProjectId && (
                                            <span className="text-emerald-700">
                                                {t('pos.selected')}
                                            </span>
                                        )}
                                    </label>
                                    <select
                                        required
                                        value={selectedProjectId}
                                        onChange={(e) => setSelectedProjectId(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs bg-white dark:bg-slate-900 text-gray-900 dark:text-white font-medium outline-none"
                                    >
                                        <option value="">{t('pos.selectTargetProject')}</option>
                                        {activeProjectsList.map((p) => (
                                            <option key={p._id} value={p._id}>
                                                {p.projectNumber} - {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-amber-900 dark:text-amber-200 flex justify-between">
                                        <span>{t('pos.employeeTakingItems')}</span>
                                        {selectedEmployeeId && (
                                            <span className="text-emerald-700">
                                                {t('pos.selected')}
                                            </span>
                                        )}
                                    </label>
                                    <select
                                        required
                                        value={selectedEmployeeId}
                                        onChange={(e) => setSelectedEmployeeId(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs bg-white dark:bg-slate-900 text-gray-900 dark:text-white font-medium outline-none"
                                    >
                                        <option value="">{t('pos.selectEmployee')}</option>
                                        {activeEmployeesList.map((emp) => (
                                            <option key={emp._id} value={emp._id}>
                                                {emp.fullName || `${emp.firstName} ${emp.lastName}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Payment Method */}
                    <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                        <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide">
                            {t('pos.paymentMethod')}
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                            {[
                                { id: 'cash', label: t('pos.cash') },
                                { id: 'card', label: t('pos.card') },
                                { id: 'bank_transfer', label: t('pos.bank') },
                                { id: 'cheque', label: t('pos.cheque') },
                            ].map((pm) => (
                                <button
                                    key={pm.id}
                                    type="button"
                                    onClick={() => setPaymentMethod(pm.id)}
                                    className={`py-1.5 px-1 rounded-xl text-xs font-bold border-2 transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                                        paymentMethod === pm.id
                                            ? 'border-primary-600 bg-primary-50 dark:bg-sky-950/60 text-primary-700 dark:text-sky-300'
                                            : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-[#132238] text-gray-600 dark:text-slate-300 hover:border-gray-300'
                                    }`}
                                >
                                    {pm.label}
                                </button>
                            ))}
                        </div>

                        {paymentMethod !== 'cash' && (
                            <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <label className="text-[10px] uppercase font-bold text-gray-400">
                                        {t('pos.account')}
                                    </label>
                                    <AddBankAccountButton
                                        onCreated={(acc) => setBankAccountId(acc._id)}
                                    />
                                </div>
                                <select
                                    value={bankAccountId}
                                    onChange={(e) => setBankAccountId(e.target.value)}
                                    className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                >
                                    <option value="">{t('pos.selectAccount')}</option>
                                    {bankAccounts.map((acc) => (
                                        <option key={acc._id} value={acc._id}>
                                            {acc.bankName} - {acc.accountNumber}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {(paymentMethod === 'card' || paymentMethod === 'bank_transfer') && (
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-bold text-gray-400">
                                    {t('pos.referenceNumber')}
                                </label>
                                <input
                                    type="text"
                                    placeholder={t('pos.enterReference')}
                                    value={paymentReference}
                                    onChange={(e) => setPaymentReference(e.target.value)}
                                    className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                />
                            </div>
                        )}

                        {paymentMethod === 'cheque' && (
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-gray-400">
                                        {t('pos.chequeNumber')}
                                    </label>
                                    <input
                                        type="text"
                                        placeholder={t('pos.chequeNoPlaceholder')}
                                        value={chequeNumber}
                                        onChange={(e) => setChequeNumber(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-gray-400">
                                        {t('pos.bankName')}
                                    </label>
                                    <input
                                        type="text"
                                        placeholder={t('pos.bankPlaceholder')}
                                        value={bankName}
                                        onChange={(e) => setBankName(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-gray-400">
                                        {t('pos.chequeDate')}
                                    </label>
                                    <input
                                        type="date"
                                        value={chequeDate}
                                        onChange={(e) => setChequeDate(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-gray-400">
                                        {t('pos.chequeStatus')}
                                    </label>
                                    <select
                                        value={chequeStatus}
                                        onChange={(e) => setChequeStatus(e.target.value)}
                                        className="w-full px-2.5 py-1.5 border border-gray-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-[#132238] dark:text-white outline-none"
                                    >
                                        <option value="pending">{t('common.pending')}</option>
                                        <option value="cleared">{t('Cleared')}</option>
                                        <option value="cancelled">{t('common.cancelled')}</option>
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Action buttons */}
                    <div className="sticky bottom-0 bg-white dark:bg-[#111F33] grid grid-cols-2 gap-2 pt-1 pb-5">
                        <button
                            onClick={() => handleCheckout(true)}
                            disabled={!customerId || isPending}
                            className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl border-2 border-gray-200 dark:border-slate-700 bg-white dark:bg-[#132238] text-gray-700 dark:text-slate-200 font-semibold text-sm hover:border-gray-300 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <Save size={15} />
                            {t('pos.draftBtn')}
                        </button>
                        <button
                            onClick={() => handleCheckout(false)}
                            disabled={!customerId || isPending}
                            className={`flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg cursor-pointer ${
                                isGoToYard
                                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-200 dark:shadow-none'
                                    : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-200 dark:shadow-none'
                            }`}
                        >
                            {isPending ? (
                                <svg
                                    className="animate-spin w-4 h-4"
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                    />
                                </svg>
                            ) : (
                                <CreditCard size={15} />
                            )}
                            {isGoToYard ? t('pos.issueToProjectBtn') : t('pos.checkoutBtn')}
                        </button>
                    </div>

                    {!customerId && (
                        <p className="text-xs text-amber-600 text-center flex items-center justify-center gap-1">
                            <span>⚠</span> {t('pos.selectCustomerWarning')}
                        </p>
                    )}
                </div>
            )}
        </>
    );
}
