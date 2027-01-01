import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { useStorageSync } from "@/lib/useStorageSync";
import {
  DEFAULT_HOSPITAL,
  SHARED_BILLS_KEY,
  THERAPY_META,
  generateBillNumber,
  getAllHospitalBills,
  getManagerHospital,
  getManagerHospitalStorageKey,
  getPatientStorageKeys,
  recomputeBillTotals,
  upsertHospitalBill,
  type HospitalBill,
  type HospitalBillLineItem,
  type PatientBillingItem,
} from "@/lib/patientBookingStore";
import {
  Receipt,
  Printer,
  Search,
  Eye,
  Pencil,
  Trash2,
  ShieldCheck,
  Plus,
  X,
  CheckCircle2,
  Building2,
  Lock,
  Stethoscope,
} from "lucide-react";

export default function BillingPage() {
  const { session } = useAuth();
  if (session?.role === "PATIENT") {
    return <PatientBillingView session={session} />;
  }
  return <StaffBillingView session={session} />;
}

function getItemTotal(item: PatientBillingItem): {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  taxRate: number;
} {
  const medTotal = (item.medicines || []).reduce(
    (acc, m) => acc + (Number(m.quantity) || 0) * (Number(m.unitPrice) || 0),
    0
  );
  const roomTotal = (Number(item.durationDays) || 0) * (Number(item.dailyRoomTariff) || 0);
  const subtotal = item.subtotal ?? item.unitFee + roomTotal + medTotal;
  const taxRate = item.taxRate ?? 18;
  const taxable = Math.max(0, subtotal - (item.discountAmount || 0));
  const taxAmount = item.taxAmount ?? Math.round((taxable * taxRate) / 100);
  const totalAmount = item.totalAmount ?? taxable + taxAmount;
  return { subtotal, taxAmount, totalAmount, taxRate };
}

function PatientBillingView({
  session,
}: {
  session: NonNullable<ReturnType<typeof useAuth>["session"]>;
}) {
  const keys = getPatientStorageKeys(session.uid);
  const loadPatientBills = useCallback(() => {
    const saved = localStorage.getItem(keys.billing);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? (parsed as PatientBillingItem[]) : [];
      } catch {
        return [];
      }
    }
    return [];
  }, [keys.billing]);

  const [items, setItems] = useState<PatientBillingItem[]>(loadPatientBills);
  const [selectedItem, setSelectedItem] = useState<PatientBillingItem | null>(null);

  useStorageSync(
    [keys.billing, SHARED_BILLS_KEY],
    useCallback(() => {
      setItems(loadPatientBills());
    }, [loadPatientBills])
  );

  const totals = useMemo(() => {
    let totalCost = 0;
    let paidTotal = 0;
    for (const item of items) {
      const calc = getItemTotal(item);
      totalCost += calc.totalAmount;
      if (item.paymentStatus === "PAID") paidTotal += calc.totalAmount;
    }
    return { totalCost, paidTotal, dueOnVisit: Math.max(0, totalCost - paidTotal) };
  }, [items]);

  const invoiceDate = new Date().toISOString().split("T")[0];

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <Receipt className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Patient Billing</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Your Therapy Invoices & Bill Numbers
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              Bills are auto-generated with a unique Bill Number for each therapy booked and stay live-synced with any updates from the Hospital Manager.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer border-2 border-[#1b4332]"
              >
                <Printer className="w-4 h-4 text-[#d4a373]" />
                <span>Print Summary</span>
              </button>
            )}
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#d4a373] hover:bg-[#c69363] text-[#1b4332] text-xs font-black uppercase tracking-wider shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Book Therapy</span>
            </Link>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl border-2 border-[#1b4332]/15 text-center space-y-4 shadow-sm">
            <Receipt className="w-12 h-12 text-gray-300 mx-auto" />
            <div className="space-y-1">
              <h2 className="font-serif font-bold text-xl text-[#1b4332]">No Billing Charges Yet</h2>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Your billing stays empty until you schedule a Panchakarma therapy session.
              </p>
            </div>
            <Link
              to="/schedule"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b4332] text-white text-xs font-bold rounded-xl shadow-md"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Book Your First Session</span>
            </Link>
          </div>
        ) : (
          <div className="bg-white p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-xl space-y-6 print:border-none print:shadow-none">
            <div className="flex justify-between items-start border-b-2 border-gray-100 pb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/images/ayursutra_logo.png"
                    alt="AyurSutra"
                    className="w-9 h-9 rounded-full object-cover bg-white shadow shrink-0 ring-1 ring-[#d4a373]/60"
                  />
                  <h2 className="font-serif font-black text-2xl text-[#1b4332]">AyurSutra</h2>
                </div>
                <p className="text-[11px] text-gray-500 font-medium">
                  Classical Panchakarma & Research Hospital
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 uppercase tracking-wide">
                  Patient Statement
                </span>
                <p className="text-[10px] text-gray-500 font-medium mt-2">Date: {invoiceDate}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 text-xs">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Billed To</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">{session.fullName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Mobile Number</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">{session.phone || "Not provided"}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Age</span>
                <p className="font-bold text-[#1b4332] text-sm mt-0.5">
                  {session.age ? `${session.age} Years` : "Not specified"}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-2.5 pr-2">Bill Number</th>
                    <th className="py-2.5 px-2">Therapy & Doctor</th>
                    <th className="py-2.5 px-2">Date</th>
                    <th className="py-2.5 px-2">Payment</th>
                    <th className="py-2.5 px-2 text-right">Total (incl. GST)</th>
                    <th className="py-2.5 pl-2 text-right print:hidden">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium text-gray-800">
                  {items.map((item) => {
                    const calc = getItemTotal(item);
                    const billNo = item.billNumber || generateBillNumber(item.bookingId);
                    return (
                      <tr key={item.id} className="align-top">
                        <td className="py-3 pr-2 whitespace-nowrap">
                          <span className="font-mono font-black text-[#1b4332] bg-[#faf6f1] border border-[#1b4332]/20 px-2 py-0.5 rounded-lg">
                            {billNo}
                          </span>
                          {item.editedByManager && (
                            <span className="block mt-1 text-[9px] font-bold text-amber-800">
                              Updated by Manager
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <p className="font-bold text-[#1b4332]">{item.therapyName}</p>
                          <span className="text-[10px] text-gray-500">
                            {item.suiteName} • {item.therapistName}
                          </span>
                          {item.doctorName && (
                            <span className="block text-[10px] text-emerald-800 font-semibold">
                              Doctor: {item.doctorName}
                            </span>
                          )}
                          {item.bookedFor === "OTHER" && item.patientName && (
                            <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                              For: {item.patientName}
                              {item.relationship ? ` (${item.relationship})` : ""}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 font-mono whitespace-nowrap">{item.date}</td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                              item.paymentStatus === "PAID"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                          >
                            {item.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono font-bold whitespace-nowrap">
                          ₹{calc.totalAmount.toLocaleString()}
                        </td>
                        <td className="py-3 pl-2 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#1b4332]/20 hover:border-[#1b4332] bg-[#faf6f1] text-[#1b4332] text-[10px] font-bold cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-[#b45309]" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t-2 border-gray-100 space-y-2 text-xs">
              {totals.paidTotal > 0 && (
                <div className="flex justify-between text-emerald-800 font-bold">
                  <span>Paid Online</span>
                  <span className="font-mono">- ₹{totals.paidTotal.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-3 border-t-2 border-[#1b4332] text-[#1b4332]">
                <div>
                  <span className="font-serif font-black text-lg block">
                    {totals.dueOnVisit > 0 ? "Balance Due on Visit" : "Total Amount Paid"}
                  </span>
                  <span className="text-[10px] text-gray-500 font-medium">
                    Combined Invoice Total: ₹{totals.totalCost.toLocaleString()} (incl. GST)
                  </span>
                </div>
                <span className="font-serif font-black text-2xl text-emerald-900 font-mono">
                  ₹{(totals.dueOnVisit > 0 ? totals.dueOnVisit : totals.totalCost).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 font-bold pt-4 border-t border-gray-100">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Auto-generated from your booked therapies & synced live with Hospital Billing.</span>
            </div>
          </div>
        )}
      </main>

      {selectedItem && (
        <PatientBillDetailModal
          item={selectedItem}
          patientFallbackName={session.fullName}
          patientFallbackPhone={session.phone || ""}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}

function PatientBillDetailModal({
  item,
  patientFallbackName,
  patientFallbackPhone,
  onClose,
}: {
  item: PatientBillingItem;
  patientFallbackName: string;
  patientFallbackPhone: string;
  onClose: () => void;
}) {
  const calc = getItemTotal(item);
  const billNo = item.billNumber || generateBillNumber(item.bookingId);
  const roomTotal = (Number(item.durationDays) || 0) * (Number(item.dailyRoomTariff) || 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white max-w-xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto text-xs">
        <div className="flex items-start justify-between gap-3 border-b-2 border-gray-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#b45309]">
              Tax Invoice
            </span>
            <h3 className="font-mono font-black text-xl text-[#1b4332]">{billNo}</h3>
            <p className="text-[11px] text-gray-500">
              {item.hospitalName || DEFAULT_HOSPITAL} • Date: {item.date}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10">
          <div>
            <span className="text-[10px] font-bold text-gray-500 uppercase block">Patient</span>
            <p className="font-bold text-[#1b4332]">{item.patientName || patientFallbackName}</p>
            <p className="text-[10px] text-gray-500">{patientFallbackPhone || "Phone on file"}</p>
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-500 uppercase block">Doctor & Therapist</span>
            <p className="font-bold text-[#1b4332]">{item.doctorName || "Hospital Assigned Vaidya"}</p>
            <p className="text-[10px] text-gray-500">{item.therapistName}</p>
          </div>
        </div>

        <div className="space-y-2 border-t border-b border-gray-100 py-3">
          <div className="flex justify-between">
            <span>
              <strong>{item.therapyName}</strong> ({item.durationMins} mins)
            </span>
            <span className="font-mono font-bold">₹{item.unitFee.toLocaleString()}</span>
          </div>
          {roomTotal > 0 && (
            <div className="flex justify-between text-gray-700">
              <span>
                Suite Occupancy ({item.durationDays}d × ₹{(item.dailyRoomTariff || 0).toLocaleString()})
              </span>
              <span className="font-mono font-bold">₹{roomTotal.toLocaleString()}</span>
            </div>
          )}
          {(item.medicines || []).map((med) => (
            <div key={med.id} className="flex justify-between text-gray-700">
              <span>
                {med.name} ({med.quantity} × ₹{med.unitPrice.toLocaleString()})
              </span>
              <span className="font-mono font-bold">
                ₹{(med.quantity * med.unitPrice).toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-gray-600">
            <span>Subtotal</span>
            <span className="font-mono font-bold">₹{calc.subtotal.toLocaleString()}</span>
          </div>
          {(item.discountAmount || 0) > 0 && (
            <div className="flex justify-between text-emerald-800 font-bold">
              <span>Discount / Concession</span>
              <span className="font-mono">- ₹{(item.discountAmount || 0).toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-600">
            <span>GST ({calc.taxRate}%)</span>
            <span className="font-mono font-bold">₹{calc.taxAmount.toLocaleString()}</span>
          </div>
          <div className="flex justify-between items-center pt-2 border-t-2 border-[#1b4332] text-[#1b4332]">
            <span className="font-serif font-black text-base">Total Payable</span>
            <span className="font-mono font-black text-xl text-emerald-900">
              ₹{calc.totalAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {item.notes && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
            <strong className="block text-[10px] uppercase">Billing Note</strong>
            {item.notes}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl border-2 border-[#1b4332]/20 font-bold text-[#1b4332] cursor-pointer flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#1b4332] text-white font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function StaffBillingView({
  session,
}: {
  session: ReturnType<typeof useAuth>["session"];
}) {
  const isManager = session?.role === "ADMIN";
  const [managerHospital, setManagerHospitalState] = useState<string>(() =>
    getManagerHospital(session?.uid, session?.email)
  );

  const loadBills = useCallback(
    (hospital?: string) => getAllHospitalBills(hospital),
    []
  );

  const [bills, setBills] = useState<HospitalBill[]>(() =>
    loadBills(isManager ? managerHospital : undefined)
  );

  const syncBills = useCallback(() => {
    const hospital = isManager ? getManagerHospital(session?.uid, session?.email) : undefined;
    if (hospital) setManagerHospitalState(hospital);
    setBills(loadBills(hospital));
  }, [isManager, session?.uid, session?.email, loadBills]);

  useStorageSync(
    [
      SHARED_BILLS_KEY,
      "ayursutra_schedules",
      getManagerHospitalStorageKey(session?.uid || "", session?.email),
    ],
    syncBills
  );

  const [lookupInput, setLookupInput] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | "PAID" | "PENDING_ON_VISIT">("ALL");
  const [viewingBill, setViewingBill] = useState<HospitalBill | null>(null);
  const [editingBill, setEditingBill] = useState<HospitalBill | null>(null);
  const [newMedName, setNewMedName] = useState("");
  const [newMedQty, setNewMedQty] = useState(1);
  const [newMedPrice, setNewMedPrice] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Lookup any patient's bill directly by Bill Number
  const handleLookupByBillNumber = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const q = lookupInput.trim().toUpperCase();
    if (!q) return;

    const match = bills.find(
      (b) => b.billNumber.toUpperCase() === q || b.billNumber.toUpperCase().includes(q)
    );
    if (!match) {
      setLookupError(`No bill found matching "${lookupInput.trim()}" in ${isManager ? managerHospital : "the billing registry"}.`);
      return;
    }
    setViewingBill(match);
  };

  const filteredBills = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return bills.filter((b) => {
      const matchPay = paymentFilter === "ALL" || b.paymentStatus === paymentFilter;
      const matchSearch =
        !q ||
        b.billNumber.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.patientPhone.toLowerCase().includes(q) ||
        b.therapyName.toLowerCase().includes(q) ||
        b.doctorName.toLowerCase().includes(q);
      return matchPay && matchSearch;
    });
  }, [bills, searchQuery, paymentFilter]);

  const stats = useMemo(() => {
    const totalBilled = bills.reduce((acc, b) => acc + b.totalAmount, 0);
    const paidTotal = bills
      .filter((b) => b.paymentStatus === "PAID")
      .reduce((acc, b) => acc + b.totalAmount, 0);
    const pendingTotal = Math.max(0, totalBilled - paidTotal);
    return { count: bills.length, totalBilled, paidTotal, pendingTotal };
  }, [bills]);

  const handleOpenEdit = (bill: HospitalBill) => {
    setEditingBill({ ...bill, medicines: [...(bill.medicines || [])] });
    setNewMedName("");
    setNewMedQty(1);
    setNewMedPrice(0);
  };

  const handleCreateCustomBill = () => {
    const defaultTherapy = "Shirodhara (Taila Dhara)";
    const meta = THERAPY_META[defaultTherapy];
    const billNumber = generateBillNumber(`M-${Date.now()}`);
    const draft = recomputeBillTotals({
      billNumber,
      bookingId: "",
      patientName: "",
      patientId: `PAT-${Date.now().toString().slice(-4)}`,
      patientPhone: "",
      hospitalName: isManager ? managerHospital : DEFAULT_HOSPITAL,
      doctorName: "Hospital Assigned Vaidya",
      date: new Date().toISOString().split("T")[0],
      therapyName: defaultTherapy,
      suiteName: "Suite 2 - Shirodhara Droni",
      durationMins: 45,
      therapistName: "Assigned Therapist",
      baseTherapyFee: meta.fee,
      durationDays: 1,
      dailyRoomTariff: 0,
      medicines: [],
      discountAmount: 0,
      taxRate: 18,
      paymentMethod: "PAY_ON_VISIT" as const,
      paymentStatus: "PENDING_ON_VISIT" as const,
      notes: "",
      editedByManager: true,
      updatedAt: new Date().toISOString(),
    });
    setEditingBill(draft);
  };

  const handleAddMedToEdit = () => {
    if (!editingBill || !newMedName.trim()) return;
    const nextMeds: HospitalBillLineItem[] = [
      ...editingBill.medicines,
      {
        id: `M-${Date.now()}`,
        name: newMedName.trim(),
        quantity: Math.max(1, Number(newMedQty) || 1),
        unitPrice: Math.max(0, Number(newMedPrice) || 0),
      },
    ];
    setEditingBill(recomputeBillTotals({ ...editingBill, medicines: nextMeds }));
    setNewMedName("");
    setNewMedQty(1);
    setNewMedPrice(0);
  };

  const handleSaveEditedBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    if (!editingBill.patientName.trim()) return;

    const saved = upsertHospitalBill(editingBill, {
      notifyPatient: Boolean(editingBill.ownerUid),
      editedByManager: true,
    });
    syncBills();
    setEditingBill(null);
    setViewingBill(saved);
    setFeedback(
      `Bill ${saved.billNumber} saved${saved.ownerUid ? " & synced directly to the patient's Billing Portal" : ""}.`
    );
    setTimeout(() => setFeedback(null), 4500);
  };

  const editedPreview = editingBill ? recomputeBillTotals(editingBill) : null;

  return (
    <div className="min-h-screen bg-[#faf6f1] text-[#1b4332] flex flex-col font-sans selection:bg-[#d4a373]/30">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-6 rounded-3xl border-2 border-[#1b4332]/15 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-[#b45309] uppercase">
              <Receipt className="w-4 h-4 text-[#d4a373]" />
              <span>AyurSutra Billing & Invoicing Registry</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#1b4332] tracking-tight">
              Patient Bills, Bill Lookup & Live Editor
            </h1>
            <p className="text-xs text-gray-600 font-medium">
              Bills auto-generate per patient therapy choice with unique Bill Numbers. Search any bill by number, view or edit it, and sync updates directly to the patient portal.
            </p>
            {isManager && (
              <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold">
                <Building2 className="w-3.5 h-3.5 text-[#b45309] shrink-0" />
                <span>{managerHospital}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-amber-200 text-[10px] font-black uppercase text-[#b45309]">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Hospital Only</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleCreateCustomBill}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider shadow-md cursor-pointer border-2 border-[#1b4332]"
            >
              <Plus className="w-4 h-4 text-[#d4a373]" />
              <span>Create Bill</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-gray-50 text-[#1b4332] text-xs font-bold border-2 border-[#1b4332]/20 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#b45309]" />
              <span>Print List</span>
            </button>
          </div>
        </div>

        {/* Lookup Any Patient Bill By Bill Number */}
        <form
          onSubmit={handleLookupByBillNumber}
          className="bg-white p-5 rounded-3xl border-2 border-[#d4a373]/40 shadow-sm space-y-2"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-[#b45309] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => {
                  setLookupInput(e.target.value);
                  setLookupError(null);
                }}
                placeholder="Enter Bill Number (e.g. INV-2027-48210) to view patient bill..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-gray-200 focus:border-[#1b4332] focus:outline-none text-xs font-mono font-bold text-[#1b4332]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white text-xs font-black uppercase tracking-wider cursor-pointer shrink-0"
            >
              Find Bill
            </button>
          </div>
          {lookupError && (
            <p className="text-xs text-rose-700 font-semibold">{lookupError}</p>
          )}
        </form>

        {feedback && (
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-950 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15">
            <p className="text-[10px] font-bold uppercase text-gray-500">Generated Bills</p>
            <p className="text-2xl font-serif font-black text-[#1b4332] mt-1">{stats.count}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15">
            <p className="text-[10px] font-bold uppercase text-gray-500">Total Billed</p>
            <p className="text-2xl font-serif font-black text-[#1b4332] mt-1 font-mono">
              ₹{stats.totalBilled.toLocaleString()}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-emerald-200">
            <p className="text-[10px] font-bold uppercase text-emerald-800">Paid Online</p>
            <p className="text-2xl font-serif font-black text-emerald-900 mt-1 font-mono">
              ₹{stats.paidTotal.toLocaleString()}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-amber-200">
            <p className="text-[10px] font-bold uppercase text-amber-800">Pending on Visit</p>
            <p className="text-2xl font-serif font-black text-amber-900 mt-1 font-mono">
              ₹{stats.pendingTotal.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Search & Payment Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border-2 border-[#1b4332]/15">
          <div className="flex items-center gap-2 flex-wrap">
            {(["ALL", "PAID", "PENDING_ON_VISIT"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setPaymentFilter(status)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 cursor-pointer transition-all ${
                  paymentFilter === status
                    ? "bg-[#1b4332] text-white border-[#1b4332]"
                    : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                }`}
              >
                {status === "ALL" ? "All Bills" : status === "PAID" ? "Paid Online" : "Pay on Visit"}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter patient, doctor, bill #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 focus:border-[#1b4332] focus:outline-none w-full sm:w-60 font-medium"
            />
          </div>
        </div>

        {/* Bills Table */}
        <div className="bg-white rounded-3xl border-2 border-[#1b4332]/15 shadow-sm overflow-hidden p-6 space-y-4">
          <h2 className="font-serif font-bold text-base text-[#1b4332] border-b border-gray-100 pb-3">
            Auto-Generated Patient Bills ({filteredBills.length})
          </h2>

          {filteredBills.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Receipt className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="font-serif font-bold text-base text-[#1b4332]">No Bills Found</p>
              <p className="text-xs text-gray-500">
                Bills are automatically created whenever a patient books a therapy session.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                    <th className="py-3 px-3">Bill Number</th>
                    <th className="py-3 px-3">Patient Details</th>
                    <th className="py-3 px-3">Therapy & Doctor</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3 text-right">Amount (₹)</th>
                    <th className="py-3 px-3">Payment Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredBills.map((bill) => (
                    <tr key={bill.billNumber} className="hover:bg-[#faf6f1]/70 transition-colors align-top">
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="font-mono font-black text-[#1b4332] bg-[#faf6f1] border border-[#1b4332]/20 px-2.5 py-1 rounded-lg inline-block">
                          {bill.billNumber}
                        </span>
                        {bill.editedByManager && (
                          <span className="block mt-1 text-[10px] font-bold text-amber-800">
                            Edited & Synced
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-sm text-[#1b4332]">{bill.patientName}</div>
                        <div className="text-[11px] text-gray-500">
                          {bill.patientId} • {bill.patientPhone || "No phone"}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-[#1b4332]">{bill.therapyName}</div>
                        <div className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1 mt-0.5">
                          <Stethoscope className="w-3 h-3 shrink-0" />
                          <span>{bill.doctorName}</span>
                        </div>
                        <div className="text-[10px] text-gray-500">{bill.suiteName}</div>
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap">{bill.date}</td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="font-mono font-black text-sm text-[#1b4332]">
                          ₹{bill.totalAmount.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-gray-500">incl. {bill.taxRate}% GST</div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase border ${
                            bill.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : "bg-amber-50 text-amber-800 border-amber-300"
                          }`}
                        >
                          {bill.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingBill(bill)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1b4332]/20 hover:border-[#1b4332] bg-[#faf6f1] text-[#1b4332] font-bold text-[11px] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#b45309]" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(bill)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-bold text-[11px] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3 text-[#d4a373]" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* VIEW BILL MODAL */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-start border-b-2 border-gray-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/images/ayursutra_logo.png"
                    alt="AyurSutra"
                    className="w-9 h-9 rounded-full object-cover bg-white shadow shrink-0 ring-1 ring-[#d4a373]/60"
                  />
                  <h2 className="font-serif font-black text-2xl text-[#1b4332]">AyurSutra</h2>
                </div>
                <p className="text-[11px] text-gray-500 font-medium">{viewingBill.hospitalName}</p>
              </div>
              <div className="text-right space-y-1">
                <span className="text-[10px] font-black px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 uppercase">
                  Tax Invoice
                </span>
                <p className="font-mono font-black text-sm text-[#1b4332]">{viewingBill.billNumber}</p>
                <p className="text-[10px] text-gray-500">Date: {viewingBill.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10">
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Patient</span>
                <p className="font-bold text-[#1b4332] text-sm">{viewingBill.patientName}</p>
                <p className="text-[10px] text-gray-600">{viewingBill.patientId} • {viewingBill.patientPhone || "N/A"}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Appointed Doctor</span>
                <p className="font-bold text-[#1b4332]">{viewingBill.doctorName}</p>
                <p className="text-[10px] text-gray-600">Therapist: {viewingBill.therapistName}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-gray-500 uppercase block">Payment Status</span>
                <p className="font-bold text-emerald-900">
                  {viewingBill.paymentStatus === "PAID" ? "Paid Online" : "Pay on Visit"}
                </p>
                <p className="text-[10px] text-gray-600">{viewingBill.suiteName}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b-2 border-gray-200 text-gray-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-2">Description</th>
                  <th className="py-2 text-center">Qty / Days</th>
                  <th className="py-2 text-right">Rate (₹)</th>
                  <th className="py-2 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr>
                  <td className="py-2.5 font-bold text-[#1b4332]">{viewingBill.therapyName}</td>
                  <td className="py-2.5 text-center">1</td>
                  <td className="py-2.5 text-right font-mono">₹{viewingBill.baseTherapyFee.toLocaleString()}</td>
                  <td className="py-2.5 text-right font-mono font-bold">₹{viewingBill.baseTherapyFee.toLocaleString()}</td>
                </tr>
                {viewingBill.durationDays * viewingBill.dailyRoomTariff > 0 && (
                  <tr>
                    <td className="py-2.5">{viewingBill.suiteName} Occupancy</td>
                    <td className="py-2.5 text-center">{viewingBill.durationDays}</td>
                    <td className="py-2.5 text-right font-mono">₹{viewingBill.dailyRoomTariff.toLocaleString()}</td>
                    <td className="py-2.5 text-right font-mono font-bold">
                      ₹{(viewingBill.durationDays * viewingBill.dailyRoomTariff).toLocaleString()}
                    </td>
                  </tr>
                )}
                {viewingBill.medicines.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5">{m.name}</td>
                    <td className="py-2.5 text-center">{m.quantity}</td>
                    <td className="py-2.5 text-right font-mono">₹{m.unitPrice.toLocaleString()}</td>
                    <td className="py-2.5 text-right font-mono font-bold">
                      ₹{(m.quantity * m.unitPrice).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="pt-3 border-t-2 border-gray-100 space-y-1.5">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-mono font-bold">₹{viewingBill.subtotal.toLocaleString()}</span>
              </div>
              {viewingBill.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-800 font-bold">
                  <span>Discount / Concession</span>
                  <span className="font-mono">- ₹{viewingBill.discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span>GST ({viewingBill.taxRate}%)</span>
                <span className="font-mono font-bold">₹{viewingBill.taxAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t-2 border-[#1b4332] text-[#1b4332]">
                <span className="font-serif font-black text-lg">Total Payable</span>
                <span className="font-mono font-black text-2xl text-emerald-900">
                  ₹{viewingBill.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {viewingBill.notes && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950">
                <strong className="text-[10px] uppercase block">Notes</strong>
                {viewingBill.notes}
              </div>
            )}

            <div className="flex justify-between items-center gap-2 pt-3 border-t border-gray-100">
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Synced with Patient Portal</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const b = viewingBill;
                    setViewingBill(null);
                    handleOpenEdit(b);
                  }}
                  className="px-4 py-2 rounded-xl border-2 border-[#1b4332]/20 hover:border-[#1b4332] text-[#1b4332] font-bold cursor-pointer flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit Bill
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#d4a373] text-[#1b4332] font-bold cursor-pointer flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => setViewingBill(null)}
                  className="px-4 py-2 rounded-xl bg-[#1b4332] text-white font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT BILL MODAL */}
      {editingBill && editedPreview && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedBill}
            className="bg-white max-w-2xl w-full p-6 sm:p-8 rounded-3xl border-2 border-[#1b4332]/20 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-xs"
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#b45309]">
                  Hospital Manager Bill Editor (Syncs to Patient Portal)
                </p>
                <h3 className="font-mono font-black text-xl text-[#1b4332]">
                  {editingBill.billNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Patient Name *</label>
                <input
                  type="text"
                  required
                  value={editingBill.patientName}
                  onChange={(e) => setEditingBill({ ...editingBill, patientName: e.target.value })}
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Appointed Doctor</label>
                <input
                  type="text"
                  value={editingBill.doctorName}
                  onChange={(e) => setEditingBill({ ...editingBill, doctorName: e.target.value })}
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-bold text-gray-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Therapy Protocol</label>
                <select
                  value={editingBill.therapyName}
                  onChange={(e) => {
                    const nextTherapy = e.target.value;
                    const meta = THERAPY_META[nextTherapy];
                    setEditingBill({
                      ...editingBill,
                      therapyName: nextTherapy,
                      baseTherapyFee: meta ? meta.fee : editingBill.baseTherapyFee,
                    });
                  }}
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                >
                  {Object.keys(THERAPY_META).map((t) => (
                    <option key={t} value={t}>
                      {t} (₹{THERAPY_META[t].fee.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Base Therapy Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editingBill.baseTherapyFee}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, baseTherapyFee: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold text-gray-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Suite Days</label>
                <input
                  type="number"
                  min={0}
                  value={editingBill.durationDays}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, durationDays: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Room / Day ₹</label>
                <input
                  type="number"
                  min={0}
                  value={editingBill.dailyRoomTariff}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, dailyRoomTariff: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Discount ₹</label>
                <input
                  type="number"
                  min={0}
                  value={editingBill.discountAmount}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, discountAmount: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-mono font-bold text-emerald-800"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">GST (%)</label>
                <select
                  value={editingBill.taxRate}
                  onChange={(e) =>
                    setEditingBill({ ...editingBill, taxRate: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-bold"
                >
                  <option value={18}>18%</option>
                  <option value={12}>12%</option>
                  <option value={5}>5%</option>
                  <option value={0}>0%</option>
                </select>
              </div>
            </div>

            {/* Medicines / Add-ons */}
            <div className="p-3.5 bg-[#faf6f1] rounded-2xl border border-[#1b4332]/10 space-y-2.5">
              <label className="block font-bold text-[#1b4332]">Medicines / Add-on Charges</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Medicine or service name"
                  value={newMedName}
                  onChange={(e) => setNewMedName(e.target.value)}
                  className="flex-1 min-w-[160px] px-3 py-1.5 border-2 border-gray-200 rounded-xl bg-white"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={newMedQty}
                  onChange={(e) => setNewMedQty(Number(e.target.value) || 1)}
                  className="w-16 px-2 py-1.5 border-2 border-gray-200 rounded-xl bg-white font-mono font-bold"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Unit ₹"
                  value={newMedPrice}
                  onChange={(e) => setNewMedPrice(Number(e.target.value) || 0)}
                  className="w-24 px-2 py-1.5 border-2 border-gray-200 rounded-xl bg-white font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={handleAddMedToEdit}
                  className="px-3 py-1.5 rounded-xl bg-[#1b4332] text-white font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>

              {editingBill.medicines.length > 0 && (
                <div className="space-y-1 pt-1">
                  {editingBill.medicines.map((med) => (
                    <div
                      key={med.id}
                      className="flex items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-gray-200"
                    >
                      <span>
                        <strong>{med.name}</strong> ({med.quantity} × ₹{med.unitPrice.toLocaleString()})
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">
                          ₹{(med.quantity * med.unitPrice).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingBill({
                              ...editingBill,
                              medicines: editingBill.medicines.filter((m) => m.id !== med.id),
                            })
                          }
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Payment Status</label>
                <select
                  value={editingBill.paymentStatus}
                  onChange={(e) => {
                    const status = e.target.value as "PAID" | "PENDING_ON_VISIT";
                    setEditingBill({
                      ...editingBill,
                      paymentStatus: status,
                      paymentMethod: status === "PAID" ? "ONLINE" : "PAY_ON_VISIT",
                    });
                  }}
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-bold text-[#1b4332]"
                >
                  <option value="PENDING_ON_VISIT">Pay on Visit (Pending)</option>
                  <option value="PAID">Paid Online / Settled</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Billing Note</label>
                <input
                  type="text"
                  placeholder="Optional note shown to patient"
                  value={editingBill.notes || ""}
                  onChange={(e) => setEditingBill({ ...editingBill, notes: e.target.value })}
                  className="w-full px-3 py-2 border-2 border-gray-200 rounded-xl font-medium"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#1b4332] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase text-[#d4a373] font-bold">Revised Total Payable</p>
                <p className="text-[11px] text-white/80">
                  Subtotal ₹{editedPreview.subtotal.toLocaleString()} • GST ₹{editedPreview.taxAmount.toLocaleString()}
                </p>
              </div>
              <span className="font-mono font-black text-2xl">
                ₹{editedPreview.totalAmount.toLocaleString()}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="px-5 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-bold hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#2d6a4f] text-white font-black uppercase tracking-wider shadow-lg cursor-pointer"
              >
                Save & Sync to Patient
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
