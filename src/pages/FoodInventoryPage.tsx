import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Share2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { AppView, FoodCategory, FoodProduct, UserSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface FoodInventoryPageProps {
  user: UserSession;
  categories: FoodCategory[];
  onNavigate: (view: AppView) => void;
}

function getLocalDateInput(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function FoodInventoryPage({ user, categories, onNavigate }: FoodInventoryPageProps) {
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Form Modal state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [productName, setProductName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id || 1);
  const [quantity, setQuantity] = useState<number>(10);
  const [unit, setUnit] = useState('kg');
  const [expiryDate, setExpiryDate] = useState(() => getLocalDateInput(4));
  const [storageCondition, setStorageCondition] = useState<'AMBIENT' | 'REFRIGERATED' | 'FROZEN'>('REFRIGERATED');
  const [allergenInfo, setAllergenInfo] = useState('');
  const [handlingInstructions, setHandlingInstructions] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  async function loadProducts() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (filterCategory) params.set('category_id', filterCategory);
      if (filterStatus) params.set('expiry_status', filterStatus);

      const res = await apiRequest<{ products: FoodProduct[] }>(
        `/api/products?${params.toString()}`
      );
      setProducts(res.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [filterCategory, filterStatus]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  function openCreateForm() {
    setEditingId(null);
    setProductName('');
    setCategoryId(categories[0]?.id || 1);
    setQuantity(10);
    setUnit('kg');
    setExpiryDate(getLocalDateInput(4));
    setStorageCondition('REFRIGERATED');
    setAllergenInfo('');
    setHandlingInstructions('');
    setBatchCode('');
    setShowForm(true);
    setError(null);
  }

  function openEditForm(item: FoodProduct) {
    setEditingId(item.id);
    setProductName(item.product_name);
    setCategoryId(item.category_id);
    setQuantity(Number(item.quantity));
    setUnit(item.unit);
    setExpiryDate(String(item.expiry_date).slice(0, 10));
    setStorageCondition(item.storage_condition);
    setAllergenInfo(item.allergen_info || '');
    setHandlingInstructions(item.handling_instructions || '');
    setBatchCode(item.batch_code || '');
    setShowForm(true);
    setError(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = {
        product_name: productName,
        category_id: categoryId,
        quantity,
        unit,
        expiry_date: expiryDate,
        storage_condition: storageCondition,
        allergen_info: allergenInfo || null,
        handling_instructions: handlingInstructions || null,
        batch_code: batchCode || null,
      };
      if (editingId) {
        await apiRequest(`/api/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('Food product updated in MySQL.');
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('Food product added and expiry status computed.');
      }
      setShowForm(false);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      setSuccessMsg('Product deleted from inventory.');
      await loadProducts();
    } catch (err) {
      setConfirmDeleteId(null);
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            Food Inventory &amp; Expiry Tracking
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            {user.role === 'ADMIN'
              ? 'Monitor all donor food batches, expiry states, and handling safety records.'
              : 'Add, update, and categorize food stock. Expired items are automatically blocked from donation.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Food Product</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-lg bg-[#DDF3E5] border border-[#168653]/30 text-sm text-[#123D2B] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-[#25352D]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadProducts()}
            placeholder="Search by product name, batch code, or category..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg"
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-[#F7F8F3] rounded-lg">
          {(['', 'SAFE', 'EXPIRING_SOON', 'EXPIRED'] as const).map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterStatus === st
                  ? 'bg-white text-[#123D2B] shadow-sm'
                  : 'text-[#25352D]/70 hover:text-[#123D2B]'
              }`}
            >
              {st === '' ? 'All' : st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={loadProducts}
          className="px-4 py-2 text-xs font-medium bg-[#123D2B] text-white rounded-lg hover:bg-[#168653] transition-colors"
        >
          Search
        </button>
      </div>

      {/* Add / Edit Product Modal/Card */}
      {showForm && (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="font-display font-semibold text-base text-[#123D2B]">
              {editingId ? 'Edit Food Product' : 'Log New Food Product'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-[#25352D]/70 hover:text-[#123D2B]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Organic Heirloom Tomatoes"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Food Category *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Quantity *</label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Unit *</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="liters">liters</option>
                  <option value="packs">packs</option>
                  <option value="boxes">boxes</option>
                  <option value="plates">plates</option>
                  <option value="loaves">loaves</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Expiry / Best-Before Date *</label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Storage Condition *</label>
              <select
                value={storageCondition}
                onChange={(e) =>
                  setStorageCondition(e.target.value as 'AMBIENT' | 'REFRIGERATED' | 'FROZEN')
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="AMBIENT">Ambient</option>
                <option value="REFRIGERATED">Refrigerated (2–6 °C)</option>
                <option value="FROZEN">Frozen (-18 °C)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Batch Code</label>
              <input
                type="text"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="e.g. BATCH-2026-01"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Allergen Information</label>
              <input
                type="text"
                value={allergenInfo}
                onChange={(e) => setAllergenInfo(e.target.value)}
                placeholder="e.g. Dairy, Gluten, or None"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Food Handling Instructions</label>
              <input
                type="text"
                value={handlingInstructions}
                onChange={(e) => setHandlingInstructions(e.target.value)}
                placeholder="Cold-chain requirements or packaging instructions"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Product' : 'Save Product'}
            </button>
          </div>
        </form>
      )}

      {/* Inventory Table */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-neutral-100 rounded animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#123D2B]">No food products match the current filters.</p>
            <p className="text-xs text-[#25352D]/70">
              Add your first perishable or packaged batch to track expiry dates and publish eligible surplus.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg"
            >
              Add First Food Product
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                <tr>
                  <th className="py-3 px-4 font-medium">Product &amp; Batch</th>
                  <th className="py-3 px-4 font-medium">Category &amp; Storage</th>
                  <th className="py-3 px-4 font-medium text-right">Qty</th>
                  <th className="py-3 px-4 font-medium">Expiry Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {products.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F7F8F3]/60">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#123D2B]">{item.product_name}</p>
                      <p className="text-xs text-[#25352D]/65 font-mono">
                        {item.batch_code || `ID-${item.id}`}
                        {item.allergen_info ? ` · Allergens: ${item.allergen_info}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#25352D]/80">
                      <p>{item.category_name}</p>
                      <p className="font-mono text-[11px] text-[#25352D]/60">{item.storage_condition}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      <p>{String(item.expiry_date).slice(0, 10)}</p>
                      <p className="text-[#25352D]/65">
                        {item.days_remaining < 0
                          ? `${Math.abs(item.days_remaining)}d overdue`
                          : `${item.days_remaining}d left`}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.expiry_status} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.expiry_status !== 'EXPIRED' ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('surplus')}
                            title="List Surplus for Donation"
                            className="p-1.5 rounded text-[#168653] hover:bg-[#DDF3E5]"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span
                            title="Expired food cannot be listed for donation"
                            className="text-[11px] text-red-700 px-1.5"
                          >
                            Blocked
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          title="Edit product"
                          className="p-1.5 rounded text-[#25352D]/75 hover:bg-neutral-100"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="px-2 py-1 text-[11px] bg-red-600 text-white rounded"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] bg-neutral-200 rounded"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Delete product"
                            className="p-1.5 rounded text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
