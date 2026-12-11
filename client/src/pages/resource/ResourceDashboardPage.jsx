import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Package,
  Plus,
  Send,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import Modal from '../../components/Modal';
import FormField from '../../components/FormField';
import { resourceApi } from '../../api/resourceApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import { formatDateTime } from '../../utils/constants';

const RESOURCE_CATEGORIES = [
  'MEDICAL_SUPPLIES',
  'FOOD_WATER',
  'RESCUE_GEAR',
  'SHELTER',
  'FUEL_POWER',
  'OTHER',
];

export default function ResourceDashboardPage() {
  const toast = useToast();
  const { subscribe } = useSocket();

  const [items, setItems] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busy, setBusy] = useState(false);

  // Add Item Modal
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    category: 'MEDICAL_SUPPLIES',
    quantity: 20,
    unit: 'kits',
    storageLocation: 'SIDCO Central Depot',
    minThreshold: 10,
  });

  // Distribute Modal
  const [distTarget, setDistTarget] = useState(null);
  const [distForm, setDistForm] = useState({
    quantity: 1,
    destination: '',
    notes: '',
  });

  // Restock Modal
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(10);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [invRes, lowRes, txRes] = await Promise.all([
        resourceApi.list({
          search: search || undefined,
          stockStatus: statusFilter || undefined,
          limit: 50,
        }),
        resourceApi.lowStock(),
        resourceApi.transactions({ limit: 15 }),
      ]);
      setItems(invRes.items || []);
      setLowStock(lowRes.items || []);
      setTransactions(txRes.items || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const u1 = subscribe('resource:updated', loadData);
    const u2 = subscribe('resource:low_stock', loadData);
    return () => {
      u1();
      u2();
    };
  }, [subscribe, loadData]);

  const handleAddItem = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await resourceApi.create({
        ...addForm,
        quantity: Number(addForm.quantity),
        minThreshold: Number(addForm.minThreshold),
      });
      toast.success('Inventory item created');
      setAddOpen(false);
      setAddForm({
        name: '',
        category: 'MEDICAL_SUPPLIES',
        quantity: 20,
        unit: 'kits',
        storageLocation: 'SIDCO Central Depot',
        minThreshold: 10,
      });
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDistribute = async (e) => {
    e.preventDefault();
    if (!distTarget) return;
    setBusy(true);
    try {
      await resourceApi.distribute(distTarget._id, {
        quantity: Number(distForm.quantity),
        destination: distForm.destination,
        notes: distForm.notes,
      });
      toast.success(`Distributed ${distForm.quantity} ${distTarget.unit}`);
      setDistTarget(null);
      setDistForm({ quantity: 1, destination: '', notes: '' });
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockTarget) return;
    setBusy(true);
    try {
      await resourceApi.update(restockTarget._id, {
        addQuantity: Number(restockQty),
        notes: 'Manual depot restock',
      });
      toast.success(`Added ${restockQty} ${restockTarget.unit}`);
      setRestockTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const totalUnits = items.reduce((acc, i) => acc + (i.quantity || 0), 0);
  const availableItemsCount = items.filter(
    (i) => i.stockStatus === 'AVAILABLE'
  ).length;

  const inventoryColumns = [
    {
      key: 'name',
      header: 'Item & Unit',
      render: (row) => (
        <div>
          <p className="text-xs font-bold text-slate-900">{row.name}</p>
          <p className="text-[11px] text-slate-500">
            Min threshold: {row.minThreshold} {row.unit}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.category.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900">
          {row.quantity} {row.unit}
        </span>
      ),
    },
    {
      key: 'storageLocation',
      header: 'Storage Location',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.storageLocation}</span>
      ),
    },
    {
      key: 'stockStatus',
      header: 'Stock Status',
      render: (row) => <StatusBadge status={row.stockStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={row.quantity <= 0}
            onClick={() => {
              setDistTarget(row);
              setDistForm({ quantity: 1, destination: '', notes: '' });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40"
          >
            <Send className="w-3 h-3" />
            Distribute
          </button>
          <button
            type="button"
            onClick={() => {
              setRestockTarget(row);
              setRestockQty(10);
            }}
            className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            + Restock
          </button>
        </div>
      ),
    },
  ];

  const txColumns = [
    {
      key: 'item',
      header: 'Item',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-900">
          {row.item?.name || '—'}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <StatusBadge status={row.type} />,
    },
    {
      key: 'quantity',
      header: 'Qty',
      render: (row) => (
        <span className="font-mono text-xs font-bold">
          {row.quantity} {row.item?.unit || ''}
        </span>
      ),
    },
    {
      key: 'destination',
      header: 'Destination',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.destination || '—'}</span>
      ),
    },
    {
      key: 'relatedEmergency',
      header: 'Incident Ref',
      render: (row) => (
        <span className="font-mono text-xs text-brand-700">
          {row.relatedEmergency?.requestId || '—'}
        </span>
      ),
    },
    {
      key: 'at',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-500">{formatDateTime(row.at)}</span>
      ),
    },
  ];

  return (
    <DashboardLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                Emergency Supplies &amp; Equipment
              </h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Demo Data
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Privacy-scoped depot inventory and transactional supply dispatch
              (no citizen personal details exposed).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Inventory Item
          </button>
        </div>

        {/* Low stock banner */}
        {lowStock.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <p className="font-bold">
                {lowStock.length} Item(s) Low or Out of Stock
              </p>
              <p className="mt-0.5">
                {lowStock
                  .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
                  .join(' • ')}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Stock Units"
            value={totalUnits}
            icon={Package}
            accent="blue"
            simulated
          />
          <KpiCard
            label="Available SKUs"
            value={availableItemsCount}
            icon={Package}
            accent="green"
            simulated
          />
          <KpiCard
            label="Low / Out Alerts"
            value={lowStock.length}
            icon={AlertTriangle}
            accent="red"
            simulated
          />
          <KpiCard
            label="Recent Transactions"
            value={transactions.length}
            icon={ArrowUpRight}
            accent="slate"
            simulated
          />
        </div>

        {/* Depot Inventory Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Depot Inventory
            </h2>
            <select
              aria-label="Filter by stock status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Stock Statuses</option>
              <option value="AVAILABLE">Available</option>
              <option value="LOW">Low Stock</option>
              <option value="OUT">Out of Stock</option>
            </select>
          </div>
          <DataTable
            columns={inventoryColumns}
            data={items}
            loading={loading}
            error={error}
            onRetry={loadData}
          />
        </div>

        {/* Transaction History */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Recent Stock Dispatch &amp; Adjustment Records
            </h2>
          </div>
          <DataTable
            columns={txColumns}
            data={transactions}
            loading={loading}
          />
        </div>
      </div>

      {/* Add Item Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Inventory Item"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-resource-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white"
            >
              Create Item
            </button>
          </>
        }
      >
        <form id="add-resource-form" onSubmit={handleAddItem} className="space-y-3">
          <FormField label="Item Name" htmlFor="res-name" required>
            <input
              id="res-name"
              required
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" htmlFor="res-cat" required>
              <select
                id="res-cat"
                value={addForm.category}
                onChange={(e) =>
                  setAddForm({ ...addForm, category: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              >
                {RESOURCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Unit" htmlFor="res-unit" required>
              <input
                id="res-unit"
                required
                value={addForm.unit}
                onChange={(e) =>
                  setAddForm({ ...addForm, unit: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Initial Quantity" htmlFor="res-qty" required>
              <input
                id="res-qty"
                type="number"
                min={0}
                required
                value={addForm.quantity}
                onChange={(e) =>
                  setAddForm({ ...addForm, quantity: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </FormField>
            <FormField label="Min Threshold" htmlFor="res-min" required>
              <input
                id="res-min"
                type="number"
                min={0}
                required
                value={addForm.minThreshold}
                onChange={(e) =>
                  setAddForm({ ...addForm, minThreshold: e.target.value })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </FormField>
          </div>
          <FormField label="Storage Location" htmlFor="res-loc" required>
            <input
              id="res-loc"
              required
              value={addForm.storageLocation}
              onChange={(e) =>
                setAddForm({ ...addForm, storageLocation: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
        </form>
      </Modal>

      {/* Distribute Modal */}
      <Modal
        open={Boolean(distTarget)}
        onClose={() => setDistTarget(null)}
        title={`Distribute: ${distTarget?.name || ''}`}
        subtitle={`Available: ${distTarget?.quantity ?? 0} ${distTarget?.unit || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDistTarget(null)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="dist-resource-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white"
            >
              Confirm Distribution
            </button>
          </>
        }
      >
        <form id="dist-resource-form" onSubmit={handleDistribute} className="space-y-3">
          <FormField label="Quantity to Distribute" htmlFor="dist-qty" required>
            <input
              id="dist-qty"
              type="number"
              min={1}
              max={distTarget?.quantity || 1}
              required
              value={distForm.quantity}
              onChange={(e) =>
                setDistForm({ ...distForm, quantity: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <FormField label="Destination" htmlFor="dist-dest" required>
            <input
              id="dist-dest"
              required
              placeholder="e.g., Peelamedu Field Aid Post"
              value={distForm.destination}
              onChange={(e) =>
                setDistForm({ ...distForm, destination: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <FormField label="Notes (Optional)" htmlFor="dist-notes">
            <input
              id="dist-notes"
              value={distForm.notes}
              onChange={(e) =>
                setDistForm({ ...distForm, notes: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
        </form>
      </Modal>

      {/* Restock Modal */}
      <Modal
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Restock: ${restockTarget?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRestockTarget(null)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="restock-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
            >
              Add Stock
            </button>
          </>
        }
      >
        <form id="restock-form" onSubmit={handleRestock}>
          <FormField label="Quantity to Add" htmlFor="restock-qty" required>
            <input
              id="restock-qty"
              type="number"
              min={1}
              required
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
