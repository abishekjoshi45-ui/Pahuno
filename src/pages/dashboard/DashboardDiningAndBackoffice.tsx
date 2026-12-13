import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChefHat,
  Clock,
  Download,
  Printer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardLayout } from '../../components/DashboardLayout.tsx';
import { useApp } from '../../context/AppContext.tsx';
import { apiFetch } from '../../lib/firebase.ts';
import { formatNpr, t } from '../../lib/i18n.ts';

// ================= 1. RESTAURANT MENU MANAGEMENT =================

export const RestaurantMenuView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<
    Array<{
      id: string;
      categoryId: string;
      name: string;
      description: string;
      priceNpr: number;
      isVegetarian: boolean;
      isVegan: boolean;
      allergens: string[];
      prepTimeMinutes: number;
      isAvailable: boolean;
    }>
  >([]);
  const [newCat, setNewCat] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState(450);
  const [itemCatId, setItemCatId] = useState('');
  const [isVeg, setIsVeg] = useState(true);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/menu`);
    if (res.ok) {
      const d = await res.json();
      setCategories(d.categories || []);
      setItems(d.items || []);
      if (d.categories?.[0] && !itemCatId) setItemCatId(d.categories[0].id);
    }
  }, [activeProperty, itemCatId]);

  useEffect(() => {
    load();
  }, [load]);

  const addCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !newCat.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/menu/categories`, {
      method: 'POST',
      body: JSON.stringify({ name: newCat.trim() }),
    });
    if (res.ok) {
      setNewCat('');
      toast('Menu category created', 'success');
      load();
    }
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !itemName.trim() || !itemCatId) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/menu/items`, {
      method: 'POST',
      body: JSON.stringify({
        categoryId: itemCatId,
        name: itemName.trim(),
        description: itemDesc.trim(),
        priceNpr: Number(itemPrice),
        isVegetarian: isVeg,
      }),
    });
    if (res.ok) {
      setItemName('');
      setItemDesc('');
      toast('Dish added to live QR menu', 'success');
      load();
    }
  };

  const toggleAvailability = async (id: string, isAvailable: boolean) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/menu/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: !isAvailable }),
    });
    if (res.ok) load();
  };

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <DashboardLayout title={t(lang, 'restaurant')}>
      <div className="space-y-6">
        <div className="grid lg:grid-cols-3 gap-4">
          <form
            onSubmit={addCat}
            className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
          >
            <div className="text-xs font-semibold uppercase text-neutral-500">New Menu Category</div>
            <div className="flex gap-2">
              <input
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="e.g., Himalayan Thali"
                className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
                Add
              </button>
            </div>
          </form>

          <form
            onSubmit={addItem}
            className="lg:col-span-2 p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-4 gap-2.5 items-center"
          >
            <select
              value={itemCatId}
              onChange={(e) => setItemCatId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Dish name"
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <input
              type="number"
              required
              value={itemPrice}
              onChange={(e) => setItemPrice(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
            />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isVeg} onChange={(e) => setIsVeg(e.target.checked)} className="accent-[#123D32]" />
              Vegetarian
            </label>
            <input
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              placeholder="Short description & ingredients"
              className="sm:col-span-3 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
              + Add Dish
            </button>
          </form>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-neutral-500">{catMap.get(item.categoryId) || 'Menu'}</div>
                    <h3 className="font-medium text-base">{item.name}</h3>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#123D32] dark:text-[#D4B477]">
                    {formatNpr(item.priceNpr)}
                  </span>
                </div>
                {item.description && <p className="text-xs text-neutral-500 mt-1">{item.description}</p>}
                <div className="text-[11px] text-neutral-500 mt-2">
                  {item.isVegetarian ? 'Vegetarian' : 'Non-Veg'} · ~{item.prepTimeMinutes} min prep
                  {item.allergens?.length > 0 && ` · Allergens: ${item.allergens.join(', ')}`}
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E7E3DB] dark:border-neutral-800">
                <span className={`text-xs font-medium ${item.isAvailable ? 'text-[#238B57]' : 'text-[#DC2626]'}`}>
                  {item.isAvailable ? 'Available on QR Menu' : 'Marked Sold Out'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleAvailability(item.id, item.isAvailable)}
                  className="px-2.5 py-1 rounded border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                >
                  Toggle
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 2. PAHUNO KITCHEN DISPLAY SYSTEM (KDS) =================

interface FoodOrderRow {
  id: string;
  orderCode: string;
  roomOrTableLabel: string;
  guestName: string;
  totalNpr: number;
  paymentMethod: string;
  status: string;
  specialInstructions: string;
  createdAt: string;
  items: Array<{ id: string; itemNameSnapshot: string; quantity: number; notes: string }>;
}

const ORDER_NEXT: Record<string, string> = {
  pending: 'accepted',
  accepted: 'preparing',
  preparing: 'ready',
  ready: 'delivered',
};

export const KitchenDisplayView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [orders, setOrders] = useState<FoodOrderRow[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [nowTs, setNowTs] = useState(Date.now());
  const prevCountRef = useRef(0);

  const playChime = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch {
      // AudioContext requires user gesture
    }
  }, []);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/orders`);
    if (res.ok) {
      const d = await res.json();
      const list: FoodOrderRow[] = d.orders || [];
      const activeCount = list.filter((o) => o.status === 'pending').length;
      if (soundEnabled && activeCount > prevCountRef.current) {
        playChime();
      }
      prevCountRef.current = activeCount;
      setOrders(list);
    }
  }, [activeProperty, soundEnabled, playChime]);

  useEffect(() => {
    load();
    const poll = setInterval(load, 10000);
    const tick = setInterval(() => setNowTs(Date.now()), 15000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  const advance = async (orderId: string, nextStatus: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast(`Order moved to ${nextStatus}`, 'success');
      load();
    }
  };

  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const completedOrders = orders.filter((o) => o.status === 'delivered').slice(0, 6);

  return (
    <DashboardLayout title={`PAHUNO Kitchen · ${t(lang, 'kitchen')}`}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#123D32] text-[#FAF7F0]">
          <div className="flex items-center gap-3">
            <ChefHat className="w-6 h-6 text-[#D4B477]" />
            <div>
              <div className="font-serif text-lg">Live Kitchen Display System (KDS)</div>
              <div className="text-xs text-white/75">
                Auto-refreshes every 10s · {activeOrders.length} active ticket(s) in queue
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSoundEnabled((s) => !s);
                if (!soundEnabled) playChime();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium hover:bg-white/20"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#D4B477]" /> : <VolumeX className="w-4 h-4" />}
              {soundEnabled ? 'Chime On' : 'Chime Off'}
            </button>
            <button
              type="button"
              onClick={load}
              className="px-3 py-1.5 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold"
            >
              Refresh Now
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeOrders.map((order) => {
            const elapsedMin = Math.max(1, Math.round((nowTs - new Date(order.createdAt).getTime()) / 60000));
            const nextStatus = ORDER_NEXT[order.status];
            return (
              <div
                key={order.id}
                className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border-2 border-[#E7E3DB] dark:border-neutral-700 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-mono text-lg font-bold">{order.roomOrTableLabel}</div>
                      <div className="text-xs text-neutral-500">
                        {order.orderCode} · {order.guestName} · {order.paymentMethod.replace('_', ' ')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#D97706]">
                        <Clock className="w-3.5 h-3.5" /> {elapsedMin}m
                      </div>
                      <div className="text-[11px] uppercase font-bold text-[#123D32] dark:text-[#D4B477]">
                        {order.status}
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 border-y border-[#E7E3DB] dark:border-neutral-800 py-2">
                    {order.items.map((it) => (
                      <div key={it.id} className="py-1.5 flex items-baseline justify-between text-sm">
                        <span className="font-medium">
                          <span className="font-mono font-bold text-[#123D32] dark:text-[#D4B477] mr-1.5">
                            {it.quantity}×
                          </span>
                          {it.itemNameSnapshot}
                        </span>
                        {it.notes && <span className="text-xs text-[#D97706] italic">{it.notes}</span>}
                      </div>
                    ))}
                  </div>

                  {order.specialInstructions && (
                    <div className="p-2.5 rounded-lg bg-[#D97706]/10 text-xs text-[#D97706] font-medium flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Note / Allergy: {order.specialInstructions}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums">{formatNpr(order.totalNpr)}</span>
                  {nextStatus && (
                    <button
                      type="button"
                      onClick={() => advance(order.id, nextStatus)}
                      className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold capitalize hover:bg-[#0D2E25]"
                    >
                      Mark {nextStatus}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {activeOrders.length === 0 && (
            <div className="md:col-span-2 xl:col-span-3 p-10 text-center rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-sm text-neutral-500">
              No active kitchen orders right now. Orders placed from Room QR portals appear here automatically.
            </div>
          )}
        </div>

        {completedOrders.length > 0 && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
            <h3 className="font-serif text-base mb-2">Recently Delivered</h3>
            <div className="grid sm:grid-cols-3 gap-2 text-xs text-neutral-500">
              {completedOrders.map((o) => (
                <div key={o.id} className="p-2.5 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
                  <div className="font-medium text-[#171717] dark:text-[#FAF7F0]">
                    {o.roomOrTableLabel} · {o.orderCode}
                  </div>
                  <div className="font-mono">{formatNpr(o.totalNpr)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

// ================= 3. INVENTORY VIEW =================

export const InventoryView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [items, setItems] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      quantity: number;
      unit: string;
      minThreshold: number;
      purchasePriceNpr: number;
      supplierName: string;
    }>
  >([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Housekeeping Supplies');
  const [quantity, setQuantity] = useState(20);
  const [unit, setUnit] = useState('pcs');
  const [price, setPrice] = useState(120);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/inventory`);
    if (res.ok) setItems((await res.json()).items || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !name.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/inventory`, {
      method: 'POST',
      body: JSON.stringify({ name, category, quantity: Number(quantity), unit, purchasePriceNpr: Number(price) }),
    });
    if (res.ok) {
      setName('');
      toast('Inventory item added', 'success');
      load();
    }
  };

  const adjust = async (itemId: string, type: 'stock_in' | 'stock_out') => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/inventory/${itemId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ type, amount: 5, notes: type === 'stock_in' ? 'Restock (+5)' : 'Daily usage (-5)' }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast(d.error || 'Adjustment failed', 'error');
      return;
    }
    toast('Stock updated', 'success');
    load();
  };

  return (
    <DashboardLayout title={t(lang, 'inventory')}>
      <div className="space-y-5">
        <form
          onSubmit={addItem}
          className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-6 gap-2.5"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Item name"
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            <option>Housekeeping Supplies</option>
            <option>Kitchen Ingredients</option>
            <option>Beverages</option>
            <option>Linen & Amenities</option>
          </select>
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
            placeholder="Qty"
          />
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
            placeholder="NPR/unit"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            + Add Stock
          </button>
        </form>

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E7E3DB] dark:border-neutral-800 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Unit Value</th>
                <th className="px-4 py-3 text-right">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
              {items.map((it) => {
                const low = it.quantity <= it.minThreshold;
                return (
                  <tr key={it.id}>
                    <td className="px-4 py-3 font-medium">
                      {it.name}
                      {low && <span className="ml-2 text-xs text-[#DC2626] font-semibold">Low Stock</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">{it.category}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {it.quantity} {it.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                      {formatNpr(it.purchasePriceNpr)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => adjust(it.id, 'stock_in')}
                        className="px-2.5 py-1 rounded bg-[#123D32] text-[#FAF7F0] text-xs"
                      >
                        +5 In
                      </button>
                      <button
                        type="button"
                        onClick={() => adjust(it.id, 'stock_out')}
                        className="px-2.5 py-1 rounded border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                      >
                        -5 Out
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 4. STAFF MANAGEMENT VIEW =================

export const StaffView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [staff, setStaff] = useState<
    Array<{ id: string; fullName: string; email: string; role: string; department: string; shiftSchedule: string; status: string }>
  >([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('receptionist');
  const [department, setDepartment] = useState('Front Desk');

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/staff`);
    if (res.ok) setStaff((await res.json()).staff || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !fullName.trim() || !email.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/staff`, {
      method: 'POST',
      body: JSON.stringify({ fullName, email, role, department }),
    });
    if (res.ok) {
      setFullName('');
      setEmail('');
      toast('Staff member added to property roster', 'success');
      load();
    } else {
      toast('Manager or Owner role required to add staff', 'error');
    }
  };

  const toggleStatus = async (id: string, current: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/staff/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: current === 'active' ? 'disabled' : 'active' }),
    });
    if (res.ok) load();
  };

  return (
    <DashboardLayout title={t(lang, 'staff')}>
      <div className="space-y-5">
        <form
          onSubmit={invite}
          className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-5 gap-3"
        >
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            <option value="hotel_manager">Hotel Manager</option>
            <option value="receptionist">Receptionist</option>
            <option value="housekeeping">Housekeeping</option>
            <option value="kitchen">Kitchen Staff</option>
            <option value="maintenance">Maintenance</option>
            <option value="accountant">Accountant</option>
          </select>
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Department"
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            + Invite Staff
          </button>
        </form>

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
          {staff.map((m) => (
            <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium">{m.fullName}</div>
                <div className="text-xs text-neutral-500">
                  {m.email} · {m.department} · Shift {m.shiftSchedule}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase font-semibold text-[#123D32] dark:text-[#D4B477]">
                  {m.role.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => toggleStatus(m.id, m.status)}
                  className="px-2.5 py-1 rounded border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                >
                  {m.status === 'active' ? 'Disable' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 5. EXPENSES & FINANCE LEDGER =================

export const ExpensesView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [expenses, setExpenses] = useState<
    Array<{ id: string; category: string; description: string; amountNpr: number; expenseDate: string; vendor: string }>
  >([]);
  const [payments, setPayments] = useState<Array<{ id: string; amountNpr: number; method: string; createdAt: string }>>([]);
  const [category, setCategory] = useState('utilities');
  const [description, setDescription] = useState('');
  const [amountNpr, setAmountNpr] = useState(2500);
  const [vendor, setVendor] = useState('');

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/expenses`);
    if (res.ok) {
      const d = await res.json();
      setExpenses(d.expenses || []);
      setPayments(d.payments || []);
    }
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !description.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/expenses`, {
      method: 'POST',
      body: JSON.stringify({ category, description, amountNpr: Number(amountNpr), vendor }),
    });
    if (res.ok) {
      setDescription('');
      setVendor('');
      toast('Operational expense recorded', 'success');
      load();
    }
  };

  const totalRev = payments.reduce((s, p) => s + p.amountNpr, 0);
  const totalExp = expenses.reduce((s, e) => s + e.amountNpr, 0);
  const chartData = [
    { name: 'Collected Income', amount: totalRev, color: '#123D32' },
    { name: 'Recorded Expenses', amount: totalExp, color: '#D97706' },
  ];

  return (
    <DashboardLayout title={t(lang, 'expenses')}>
      <div className="space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
            <div className="text-xs text-neutral-500">Collected Revenue</div>
            <div className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#123D32] dark:text-[#D4B477]">
              {formatNpr(totalRev)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
            <div className="text-xs text-neutral-500">Recorded Expenses</div>
            <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatNpr(totalExp)}</div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
            <div className="text-xs text-neutral-500">Net Operational Balance</div>
            <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{formatNpr(totalRev - totalExp)}</div>
          </div>
        </div>

        <form
          onSubmit={addExpense}
          className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-5 gap-3"
        >
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            <option value="utilities">Utilities / NEA</option>
            <option value="groceries">Kitchen Groceries</option>
            <option value="salaries">Staff Salaries</option>
            <option value="maintenance">Maintenance</option>
            <option value="housekeeping">Housekeeping Supplies</option>
            <option value="other">Other</option>
          </select>
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Expense description"
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <input
            type="number"
            required
            value={amountNpr}
            onChange={(e) => setAmountNpr(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            + Record Expense
          </button>
        </form>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
            {expenses.map((ex) => (
              <div key={ex.id} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{ex.description}</div>
                  <div className="text-xs text-neutral-500 capitalize">
                    {ex.category} · {ex.expenseDate} {ex.vendor && `· ${ex.vendor}`}
                  </div>
                </div>
                <span className="font-mono font-semibold tabular-nums">{formatNpr(ex.amountNpr)}</span>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatNpr(Number(val))} />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 6. UNIFIED BILLING & GUEST FOLIOS =================

export const BillingView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [reservations, setReservations] = useState<Array<{ id: string; reservationCode: string; guestName: string; status: string }>>([]);
  const [selectedResId, setSelectedResId] = useState('');
  const [folio, setFolio] = useState<{
    reservation?: { reservationCode: string; guestName: string; checkInDate: string; checkOutDate: string };
    charges: Array<{ id: string; chargeType: string; description: string; amountNpr: number }>;
    payments: Array<{ id: string; method: string; amountNpr: number; verifiedBy: string; referenceNote: string }>;
    summary: { totalChargesNpr: number; totalPaidNpr: number; balanceDueNpr: number };
  } | null>(null);

  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeAmount, setChargeAmount] = useState(500);
  const [chargeType, setChargeType] = useState<'laundry' | 'transport' | 'spa' | 'other' | 'discount'>('laundry');
  const [payAmount, setPayAmount] = useState(1000);
  const [payMethod, setPayMethod] = useState<'cash' | 'bank_transfer' | 'external_digital'>('cash');
  const [payRef, setPayRef] = useState('');

  const loadList = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations`);
    if (res.ok) {
      const list = (await res.json()).reservations || [];
      setReservations(list);
      if (list[0] && !selectedResId) setSelectedResId(list[0].id);
    }
  }, [activeProperty, selectedResId]);

  const loadFolio = useCallback(async () => {
    if (!activeProperty || !selectedResId) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${selectedResId}/folio`);
    if (res.ok) {
      const d = await res.json();
      setFolio(d);
      setPayAmount(d.summary?.balanceDueNpr || 1000);
    }
  }, [activeProperty, selectedResId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    loadFolio();
  }, [loadFolio]);

  const addCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !selectedResId || !chargeDesc.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${selectedResId}/folio`, {
      method: 'POST',
      body: JSON.stringify({ chargeType, description: chargeDesc.trim(), amountNpr: Number(chargeAmount) }),
    });
    if (res.ok) {
      setChargeDesc('');
      toast('Folio updated', 'success');
      loadFolio();
    }
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !selectedResId || payAmount <= 0) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${selectedResId}/payments`, {
      method: 'POST',
      body: JSON.stringify({ amountNpr: Number(payAmount), method: payMethod, referenceNote: payRef }),
    });
    if (res.ok) {
      setPayRef('');
      toast('Verified payment recorded', 'success');
      loadFolio();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'billing')}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <select
            value={selectedResId}
            onChange={(e) => setSelectedResId(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm min-w-[260px]"
          >
            {reservations.map((r) => (
              <option key={r.id} value={r.id}>
                {r.reservationCode} — {r.guestName} ({r.status})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-xs font-semibold"
          >
            <Printer className="w-4 h-4" /> Print Invoice
          </button>
        </div>

        {folio && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Printable Folio Invoice */}
            <div className="lg:col-span-2 p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-5">
              <div className="flex items-start justify-between border-b border-[#E7E3DB] dark:border-neutral-800 pb-4">
                <div>
                  <div className="font-serif text-xl font-semibold">{activeProperty?.name}</div>
                  <div className="text-xs text-neutral-500">Unified Guest Folio · Powered by PAHUNO</div>
                </div>
                <div className="text-right text-xs font-mono">
                  <div>{folio.reservation?.reservationCode}</div>
                  <div className="text-neutral-500">{folio.reservation?.guestName}</div>
                </div>
              </div>

              <div>
                <h3 className="text-xs uppercase font-semibold text-neutral-500 mb-2">Itemized Charges</h3>
                <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-sm">
                  {folio.charges.map((c) => (
                    <div key={c.id} className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <span className="capitalize text-xs font-medium text-[#123D32] dark:text-[#D4B477] mr-2">
                          [{c.chargeType}]
                        </span>
                        {c.description}
                      </div>
                      <span className="font-mono tabular-nums font-medium">{formatNpr(c.amountNpr)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs uppercase font-semibold text-neutral-500 mb-2">Verified Payments</h3>
                <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-sm">
                  {folio.payments.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-2">No payments recorded yet.</p>
                  ) : (
                    folio.payments.map((p) => (
                      <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                        <span>
                          {p.method.replace('_', ' ')} {p.referenceNote && `· ${p.referenceNote}`} (by {p.verifiedBy})
                        </span>
                        <span className="font-mono font-semibold text-[#238B57]">- {formatNpr(p.amountNpr)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E7E3DB] dark:border-neutral-800 flex items-center justify-between text-base font-semibold">
                <span>Balance Due at Reception</span>
                <span className="font-mono tabular-nums text-xl text-[#123D32] dark:text-[#D4B477]">
                  {formatNpr(folio.summary.balanceDueNpr)}
                </span>
              </div>
            </div>

            {/* Folio Controls */}
            <div className="space-y-4 no-print">
              <form
                onSubmit={addCharge}
                className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
              >
                <div className="text-xs font-semibold uppercase text-neutral-500">Add Folio Charge / Discount</div>
                <select
                  value={chargeType}
                  onChange={(e) => setChargeType(e.target.value as typeof chargeType)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                >
                  <option value="laundry">Laundry</option>
                  <option value="transport">Airport / Taxi Transfer</option>
                  <option value="spa">Spa & Wellness</option>
                  <option value="other">Other Service</option>
                  <option value="discount">Discount (-)</option>
                </select>
                <input
                  required
                  value={chargeDesc}
                  onChange={(e) => setChargeDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <input
                  type="number"
                  required
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
                  Post to Folio
                </button>
              </form>

              <form
                onSubmit={recordPayment}
                className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
              >
                <div className="text-xs font-semibold uppercase text-neutral-500">Record Verified Payment</div>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                >
                  <option value="cash">Cash at Reception</option>
                  <option value="bank_transfer">Bank / Fonepay Transfer (Verified)</option>
                  <option value="external_digital">External POS / Card Terminal</option>
                </select>
                <input
                  type="number"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                />
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Receipt / Reference note"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold">
                  Record Payment
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

// ================= 7. REPORTS VIEW =================

export const ReportsView: React.FC = () => {
  const { activeProperty, lang } = useApp();
  const [metrics, setMetrics] = useState<Record<string, number | null> | null>(null);

  useEffect(() => {
    if (!activeProperty) return;
    apiFetch(`/api/properties/${activeProperty.id}/dashboard`)
      .then((r) => r.json())
      .then((d) => setMetrics(d.metrics || null));
  }, [activeProperty]);

  const downloadCsv = () => {
    if (!metrics || !activeProperty) return;
    const rows = Object.entries(metrics).map(([k, v]) => `${k},${v ?? ''}`);
    const blob = new Blob([`metric,value\n${rows.join('\n')}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pahuno-report-${activeProperty.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title={t(lang, 'reports')}>
      <div className="space-y-5">
        <div className="flex items-center justify-between no-print">
          <p className="text-xs text-neutral-500">Live hospitality metrics computed directly from PostgreSQL records.</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" /> Print Summary
            </button>
          </div>
        </div>

        {metrics && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Occupancy Rate', value: `${metrics.occupancyPct ?? 0}%`, formula: 'Occupied / Active Rooms' },
              { label: 'ADR (Average Daily Rate)', value: formatNpr(metrics.adrNpr), formula: 'Room Revenue / Room Nights' },
              { label: 'RevPAR', value: formatNpr(metrics.revParNpr), formula: 'ADR × Occupancy %' },
              { label: 'Collected Revenue', value: formatNpr(metrics.monthlyRevenueNpr), formula: 'Verified Folio Payments' },
              { label: 'Recorded Expenses', value: formatNpr(metrics.monthlyExpensesNpr), formula: 'Operational Ledger' },
              { label: 'Estimated Net', value: formatNpr(metrics.estimatedNetNpr), formula: 'Collected Revenue - Expenses' },
              { label: 'Avg Guest Satisfaction', value: metrics.guestSatisfaction ? `${metrics.guestSatisfaction} / 5` : 'No reviews yet', formula: 'Verified Stay Reviews' },
              { label: 'Avg Request Resolution', value: metrics.avgResponseMinutes ? `${metrics.avgResponseMinutes} min` : 'Pending data', formula: 'Request Created → Completed' },
              { label: 'AI Concierge Conversations', value: String(metrics.aiRequestsCount ?? 0), formula: 'Tenant-Isolated Gemini Calls' },
            ].map((card) => (
              <div
                key={card.label}
                className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800"
              >
                <div className="text-xs text-neutral-500">{card.label}</div>
                <div className="font-mono text-2xl font-semibold tabular-nums mt-1.5">{card.value}</div>
                <div className="text-[11px] text-neutral-400 mt-1">{card.formula}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
