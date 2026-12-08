import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck, AlertCircle, Phone, User, MessageSquare, Sparkles } from 'lucide-react';

import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useApproveGrnQA } from './usePurchaseOrders';
import { getCurrencySymbol as getActiveCurrSymbol } from '../../utils/currency';

export default function QaApprovalModal({ isOpen, onClose, grn, supplier = null }) {
    const approveMutation = useApproveGrnQA();
    const [items, setItems] = useState([]);
    const [paidAmountLKR, setPaidAmountLKR] = useState('0');
    const [isCustomized, setIsCustomized] = useState(false);
    const [recipientMode, setRecipientMode] = useState('saved'); // 'saved' | 'custom'
    const [selectedPhone, setSelectedPhone] = useState('');
    const [customPhone, setCustomPhone] = useState('');

    // Available phone numbers from supplier
    const supplierContact = supplier?.primaryContact || grn?.supplierId?.primaryContact;
    const availablePhones = [
        { label: 'Primary Contact', number: supplierContact?.phone || grn?.supplierPhone },
        { label: 'Mobile Contact', number: supplierContact?.mobile }
    ].filter(p => p.number && p.number !== 'N/A');

    const supplierName = grn?.supplierName || supplier?.displayName || supplier?.companyName || 'Supplier';

    useEffect(() => {
        if (!isOpen) {
            setIsCustomized(false);
            setRecipientMode('saved');
            setSelectedPhone('');
            setCustomPhone('');
        } else {
            if (availablePhones.length > 0) {
                setRecipientMode('saved');
                setSelectedPhone(availablePhones[0].number);
            } else if (grn?.supplierPhone && grn.supplierPhone !== 'N/A') {
                setRecipientMode('custom');
                setCustomPhone(grn.supplierPhone);
            } else {
                setRecipientMode('custom');
            }
        }
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && grn && !isCustomized) {
            const formattedDate = grn.receiptDate ? new Date(grn.receiptDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
            
            // Generate product list from current items state
            const productsList = items.map(item => {
                const qty = Number(item.acceptedQuantity) || 0;
                const uom = item.unitOfMeasure || 'kg';
                return `${item.productName} (${qty} ${uom})`;
            }).join(', ');

            const totalPayable = items.reduce((sum, item) => sum + (Number(item.acceptedQuantity || 0) * (item.unitPrice || 0)), 0);
            const formattedTotal = totalPayable.toLocaleString('en-LK', { minimumFractionDigits: 2 });

            const message = `Dear ${supplierName}, your delivery on ${formattedDate} for ${productsList} has been accepted and QA approved. Total accepted value: Rs. ${formattedTotal}. Thank you.`;
        }
    }, [isOpen, grn, items, isCustomized, supplierName]);

    useEffect(() => {
        if (isOpen && grn) {
            const grnItems = (grn.items || []).map((item) => ({
                _id: item._id,
                productId: item.productId?._id || item.productId,
                productName: item.productName,
                productCode: item.productCode,
                receivedQuantity: item.receivedQuantity,
                acceptedQuantity: item.receivedQuantity, // default to all accepted
                rejectedQuantity: 0,
                unitPrice: item.unitPrice || 0,
                batchNumber: item.batchNumber || '',
                rejectionReason: '',
                unitOfMeasure: item.unitOfMeasure || 'kg'
            }));
            setItems(grnItems);
            setPaidAmountLKR('0');
        }
    }, [isOpen, grn]);

    const updateItem = (idx, field, value) => {
        const newItems = [...items];
        newItems[idx] = { ...newItems[idx], [field]: value };

        if (field === 'rejectedQuantity') {
            const received = Number(newItems[idx].receivedQuantity) || 0;
            const rejected = Number(value) || 0;
            newItems[idx].acceptedQuantity = Math.max(0, received - rejected);
        } else if (field === 'acceptedQuantity') {
            const received = Number(newItems[idx].receivedQuantity) || 0;
            const accepted = Number(value) || 0;
            newItems[idx].rejectedQuantity = Math.max(0, received - accepted);
        }
        setItems(newItems);
    };

    const finalRecipientPhone = recipientMode === 'saved' ? selectedPhone : customPhone;

    const handleApprove = async () => {
        try {
            const payload = {
                paidAmountLKR: Number(paidAmountLKR || 0),
                items: items.map(i => ({
                    _id: i._id,
                    acceptedQuantity: Number(i.acceptedQuantity || 0),
                    rejectedQuantity: Number(i.rejectedQuantity || 0),
                    batchNumber: i.batchNumber || undefined,
                    rejectionReason: i.rejectionReason || undefined
                })),
            };
            await approveMutation.mutateAsync({ id: grn._id, data: payload });
            toast.success('Supplies QA Approved successfully. Stock and Ledger updated.');
            onClose();
        } catch (err) {
            // Handled by mutation
        }
    };

    const calculateTotalPayable = () => {
        return items.reduce((sum, item) => sum + (Number(item.acceptedQuantity || 0) * (item.unitPrice || 0)), 0);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`QA Inspection & Approval — GRN ${grn?.grnNumber}`} size="lg">
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto font-calibri">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex gap-3 text-emerald-950">
                    <ShieldCheck size={20} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                        Confirming QA approval will update active stock levels, increment PO received stats, update Supplier Accounts Payable balance, and generate batch codes.
                    </div>
                </div>

                {/* Items QA section */}
                <div className="space-y-4">
                    <h3 className="font-semibold text-gray-800 text-sm">Inspected Items</h3>
                    {items.map((item, idx) => (
                        <div key={idx} className="border border-gray-200 rounded-lg p-3 space-y-3 bg-gray-50/50">
                            <div className="flex justify-between items-center text-sm">
                                <div>
                                    <span className="font-semibold text-gray-900">{item.productName}</span>
                                    <span className="text-gray-500 font-mono text-xs ml-2">({item.productCode})</span>
                                </div>
                                <span className="text-xs bg-gray-200 px-2 py-0.5 rounded text-gray-700">
                                    Received: {item.receivedQuantity} {item.unitOfMeasure}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                                <Input
                                    label="Accepted Qty"
                                    type="number"
                                    min="0"
                                    max={item.receivedQuantity}
                                    value={item.acceptedQuantity}
                                    onChange={(e) => updateItem(idx, 'acceptedQuantity', e.target.value)}
                                />
                                <Input
                                    label="Rejected Qty"
                                    type="number"
                                    min="0"
                                    max={item.receivedQuantity}
                                    value={item.rejectedQuantity}
                                    onChange={(e) => updateItem(idx, 'rejectedQuantity', e.target.value)}
                                />
                                <Input
                                    label="Batch / Julian Code"
                                    placeholder="Leave blank for auto"
                                    value={item.batchNumber}
                                    onChange={(e) => updateItem(idx, 'batchNumber', e.target.value)}
                                />
                                <div className="flex flex-col justify-end">
                                    <span className="text-xs text-gray-500 mb-1">Subtotal (LKR)</span>
                                    <span className="font-semibold text-gray-800 py-2">
                                        {(item.acceptedQuantity * item.unitPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>

                            {Number(item.rejectedQuantity) > 0 && (
                                <Input
                                    label="Rejection Reason"
                                    placeholder="State reason for defect/spoilage..."
                                    value={item.rejectionReason}
                                    onChange={(e) => updateItem(idx, 'rejectionReason', e.target.value)}
                                    className="bg-red-50/50 border-red-200 text-red-950"
                                />
                            )}
                        </div>
                    ))}
                </div>

                {/* Financial Summary */}
                <div className="bg-slate-100 p-4 rounded-xl space-y-2 border border-slate-200">
                    <div className="flex justify-between items-center text-sm font-semibold text-gray-900">
                        <span>Total Accepted Value:</span>
                        <span>{getActiveCurrSymbol()} {calculateTotalPayable().toLocaleString('en-LK', { minimumFractionDigits: 2 })}</span>
                    </div>
                </div>

                {/* Instant Cash/Bank Paid Amount Input */}
                <div className="border border-indigo-100 bg-indigo-50/40 p-4 rounded-xl space-y-2">
                    <label className="block text-xs font-bold text-indigo-950 uppercase tracking-wider">
                        Initial Advance / Cash Paid Now (LKR)
                    </label>
                    <p className="text-xs text-indigo-700">
                        If an immediate payment is made to the supplier upon delivery, enter the amount here. The remainder will stay in Accounts Payable.
                    </p>
                    <Input
                        type="number"
                        placeholder="e.g. 50000"
                        value={paidAmountLKR}
                        onChange={(e) => setPaidAmountLKR(e.target.value)}
                    />
                </div>

            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
                <Button variant="outline" onClick={onClose}>Cancel</Button>
                <Button variant="primary" onClick={handleApprove} loading={approveMutation.isPending}>
                    <ShieldCheck size={16} className="mr-1.5" /> Approve Supplies
                </Button>
            </div>
        </Modal>
    );
}
