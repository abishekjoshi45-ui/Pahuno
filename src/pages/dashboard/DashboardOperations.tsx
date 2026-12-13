import React, { useCallback, useEffect, useState } from 'react';
import {
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
  Languages,
  Plus,
  Send,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout.tsx';
import { useApp } from '../../context/AppContext.tsx';
import { apiFetch } from '../../lib/firebase.ts';
import { formatNpr, t } from '../../lib/i18n.ts';

interface RoomTypeRow {
  id: string;
  name: string;
  baseRateNpr: number;
  maxGuests: number;
  bedConfiguration: string;
}

interface RoomRow {
  id: string;
  roomTypeId: string;
  roomNumber: string;
  floor: number;
  occupancyStatus: string;
  housekeepingStatus: string;
  qrToken: string;
  qrActive: boolean;
  notes: string;
}

interface ReservationRow {
  id: string;
  reservationCode: string;
  roomTypeId: string;
  assignedRoomId: string | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  adults: number;
  children: number;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  totalAmountNpr: number;
  status: string;
  paymentStatus: string;
  bookingSource: string;
  digitalCheckInStatus: string;
  checkoutRequested: boolean;
  stayPin: string;
  specialRequests: string;
}

interface ServiceRequestRow {
  id: string;
  roomId: string | null;
  category: string;
  priority: string;
  department: string;
  originalMessage: string;
  originalLanguage: string;
  translatedMessage: string;
  staffReply: string;
  translatedReply: string;
  assignedStaffName: string;
  status: string;
  createdAt: string;
}

interface HousekeepingTaskRow {
  id: string;
  roomId: string;
  taskType: string;
  priority: string;
  assignedStaffName: string;
  status: string;
  notes: string;
  checklist: { item: string; done: boolean }[];
}

interface MaintenanceTicketRow {
  id: string;
  roomId: string | null;
  issueType: string;
  description: string;
  priority: string;
  assignedTechnician: string;
  markOutOfService: boolean;
  status: string;
  repairNotes: string;
}

// ================= 1. RESERVATIONS VIEW =================

export const ReservationsView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomTypeRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);

  // New booking form
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [roomTypeId, setRoomTypeId] = useState('');
  const [checkInDate, setCheckInDate] = useState(today);
  const [checkOutDate, setCheckOutDate] = useState(tomorrow);
  const [bookingSource, setBookingSource] = useState('manual');
  const [specialRequests, setSpecialRequests] = useState('');

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const [rRes, rmRes] = await Promise.all([
      apiFetch(`/api/properties/${activeProperty.id}/reservations`),
      apiFetch(`/api/properties/${activeProperty.id}/rooms`),
    ]);
    if (rRes.ok) {
      const d = await rRes.json();
      setReservations(d.reservations || []);
    }
    if (rmRes.ok) {
      const d = await rmRes.json();
      setRoomTypes(d.roomTypes || []);
      setRooms(d.rooms || []);
      if (d.roomTypes?.[0] && !roomTypeId) setRoomTypeId(d.roomTypes[0].id);
    }
  }, [activeProperty, roomTypeId]);

  useEffect(() => {
    load();
  }, [load]);

  const roomNumById = new Map(rooms.map((r) => [r.id, r.roomNumber]));
  const typeNameById = new Map(roomTypes.map((rt) => [rt.id, rt.name]));

  const createReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations`, {
      method: 'POST',
      body: JSON.stringify({
        roomTypeId,
        guestName,
        guestEmail,
        guestPhone,
        checkInDate,
        checkOutDate,
        bookingSource,
        specialRequests,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || 'Unable to create booking', 'error');
      return;
    }
    toast(`Reservation ${data.reservation.reservationCode} confirmed (PIN: ${data.reservation.stayPin})`, 'success');
    setShowCreate(false);
    setGuestName('');
    setGuestEmail('');
    setGuestPhone('');
    setSpecialRequests('');
    load();
  };

  const handleCheckIn = async (resId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${resId}/check-in`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      toast('Guest checked in — Room marked Occupied', 'success');
      load();
    } else {
      toast('Check-in failed', 'error');
    }
  };

  const handleCheckOut = async (resId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${resId}/check-out`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      toast('Checked out — Stay PIN rotated & Housekeeping turnover created', 'success');
      load();
    } else {
      toast('Check-out failed', 'error');
    }
  };

  const handleCancel = async (resId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${resId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled' }),
    });
    if (res.ok) {
      toast('Reservation cancelled', 'info');
      load();
    }
  };

  const filtered = reservations.filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter));

  return (
    <DashboardLayout title={t(lang, 'reservations')}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'confirmed', 'checked_in', 'checked_out', 'cancelled'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors ${
                  statusFilter === s
                    ? 'bg-[#123D32] text-[#FAF7F0] border-[#123D32]'
                    : 'bg-white dark:bg-[#181B1A] border-[#E7E3DB] dark:border-neutral-800'
                }`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Manual / Walk-In Booking
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={createReservation}
            className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-3 gap-4"
          >
            <input
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest full name"
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <input
              required
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="Guest email"
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <input
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="Phone (+977...)"
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <select
              value={roomTypeId}
              onChange={(e) => setRoomTypeId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
            >
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({formatNpr(rt.baseRateNpr)}/night)
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={checkInDate}
              onChange={(e) => setCheckInDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <input
              type="date"
              required
              value={checkOutDate}
              onChange={(e) => setCheckOutDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <select
              value={bookingSource}
              onChange={(e) => setBookingSource(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
            >
              <option value="manual">Manual / Phone</option>
              <option value="walk_in">Walk-in</option>
              <option value="direct_website">Direct Website</option>
              <option value="pahuno_stay">PAHUNO Stay</option>
            </select>
            <input
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="Special requests (optional)"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs">
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
              >
                Confirm Reservation
              </button>
            </div>
          </form>
        )}

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E7E3DB] dark:border-neutral-800 text-xs uppercase text-neutral-500">
              <tr>
                <th className="px-4 py-3">Code & Guest</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Stay PIN</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAF7F0]/50 dark:hover:bg-neutral-900/40">
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.guestName}</div>
                    <div className="text-xs text-neutral-500 font-mono">
                      {r.reservationCode} · {r.bookingSource.replace('_', ' ')}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium">
                      {r.assignedRoomId ? `Room ${roomNumById.get(r.assignedRoomId) || '—'}` : 'Unassigned'}
                    </div>
                    <div className="text-neutral-500">{typeNameById.get(r.roomTypeId) || 'Suite'}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">
                    {r.checkInDate} → {r.checkOutDate} ({r.nights}n)
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#123D32] dark:text-[#D4B477]">
                    {r.stayPin}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                    <div>{formatNpr(r.totalAmountNpr)}</div>
                    <div className="text-[11px] text-neutral-500 capitalize">{r.paymentStatus}</div>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize">
                    <span className="font-medium">{r.status.replace('_', ' ')}</span>
                    {r.checkoutRequested && (
                      <div className="text-[11px] text-[#D97706] font-semibold">Checkout requested</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {r.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleCheckIn(r.id)}
                        className="px-2.5 py-1 rounded bg-[#123D32] text-[#FAF7F0] text-xs font-medium"
                      >
                        Check In
                      </button>
                    )}
                    {r.status === 'checked_in' && (
                      <button
                        type="button"
                        onClick={() => handleCheckOut(r.id)}
                        className="px-2.5 py-1 rounded bg-[#D4B477] text-[#171717] text-xs font-semibold"
                      >
                        Check Out
                      </button>
                    )}
                    {['pending', 'confirmed'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => handleCancel(r.id)}
                        className="px-2 py-1 rounded border border-[#E7E3DB] dark:border-neutral-700 text-xs text-neutral-500 hover:text-[#DC2626]"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-500">
                    No reservations match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 2. CALENDAR VIEW =================

export const CalendarView: React.FC = () => {
  const { activeProperty, lang } = useApp();
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [daysCount, setDaysCount] = useState(14);

  useEffect(() => {
    if (!activeProperty) return;
    Promise.all([
      apiFetch(`/api/properties/${activeProperty.id}/rooms`).then((r) => r.json()),
      apiFetch(`/api/properties/${activeProperty.id}/reservations`).then((r) => r.json()),
    ]).then(([rmData, resData]) => {
      setRooms(rmData.rooms || []);
      setReservations(resData.reservations || []);
    });
  }, [activeProperty]);

  const dateCols = Array.from({ length: daysCount }, (_, i) => {
    const d = new Date(Date.now() + (i - 1) * 86400000);
    return {
      iso: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  });

  return (
    <DashboardLayout title={t(lang, 'calendar')}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <CalendarDays className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />
            Visual Room Availability Matrix
          </div>
          <div className="flex gap-2">
            {[7, 14, 21].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDaysCount(n)}
                className={`px-3 py-1 rounded-lg text-xs border ${
                  daysCount === n
                    ? 'bg-[#123D32] text-[#FAF7F0] border-[#123D32]'
                    : 'bg-white dark:bg-[#181B1A] border-[#E7E3DB] dark:border-neutral-800'
                }`}
              >
                {n} Days
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E7E3DB] dark:border-neutral-800">
                <th className="p-3 text-left font-semibold sticky left-0 bg-white dark:bg-[#181B1A] min-w-[120px]">
                  Room
                </th>
                {dateCols.map((d) => (
                  <th key={d.iso} className="p-2 text-center font-mono min-w-[82px] border-l border-[#E7E3DB] dark:border-neutral-800">
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
              {rooms.map((room) => (
                <tr key={room.id}>
                  <td className="p-3 font-medium sticky left-0 bg-white dark:bg-[#181B1A]">
                    Room {room.roomNumber}
                    <div className="text-[10px] text-neutral-500 capitalize">{room.occupancyStatus.replace('_', ' ')}</div>
                  </td>
                  {dateCols.map((d) => {
                    const match = reservations.find(
                      (r) =>
                        r.assignedRoomId === room.id &&
                        !['cancelled', 'no_show'].includes(r.status) &&
                        r.checkInDate <= d.iso &&
                        r.checkOutDate > d.iso,
                    );
                    return (
                      <td key={d.iso} className="p-1.5 border-l border-[#E7E3DB] dark:border-neutral-800">
                        {room.occupancyStatus === 'out_of_service' ? (
                          <div className="px-1.5 py-1 rounded bg-[#DC2626]/15 text-[#DC2626] text-[10px] text-center">
                            Maint.
                          </div>
                        ) : match ? (
                          <div
                            title={`${match.guestName} (${match.reservationCode})`}
                            className={`px-1.5 py-1 rounded text-[10px] font-medium truncate ${
                              match.status === 'checked_in'
                                ? 'bg-[#123D32] text-[#FAF7F0]'
                                : 'bg-[#D4B477]/35 text-[#171717] dark:text-[#FAF7F0]'
                            }`}
                          >
                            {match.guestName.split(' ')[0]}
                          </div>
                        ) : (
                          <div className="text-center text-neutral-300 dark:text-neutral-700">·</div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 3. ROOMS VIEW =================

export const RoomsView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [roomTypes, setRoomTypes] = useState<RoomTypeRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [catName, setCatName] = useState('');
  const [catRate, setCatRate] = useState(6500);
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomTypeId, setNewRoomTypeId] = useState('');
  const [newFloor, setNewFloor] = useState(1);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/rooms`);
    if (res.ok) {
      const d = await res.json();
      setRoomTypes(d.roomTypes || []);
      setRooms(d.rooms || []);
      if (d.roomTypes?.[0] && !newRoomTypeId) setNewRoomTypeId(d.roomTypes[0].id);
    }
  }, [activeProperty, newRoomTypeId]);

  useEffect(() => {
    load();
  }, [load]);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !catName.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/room-types`, {
      method: 'POST',
      body: JSON.stringify({ name: catName.trim(), baseRateNpr: Number(catRate) }),
    });
    if (res.ok) {
      toast('Room category added', 'success');
      setCatName('');
      load();
    }
  };

  const addRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !newRoomNum.trim() || !newRoomTypeId) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/rooms`, {
      method: 'POST',
      body: JSON.stringify({ roomTypeId: newRoomTypeId, roomNumber: newRoomNum.trim(), floor: Number(newFloor) }),
    });
    if (res.ok) {
      toast(`Room ${newRoomNum} created with unique QR code`, 'success');
      setNewRoomNum('');
      load();
    }
  };

  const updateRoomStatus = async (roomId: string, patch: Record<string, string>) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/rooms/${roomId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      toast('Room status updated', 'success');
      load();
    }
  };

  const typeMap = new Map(roomTypes.map((t) => [t.id, t]));

  return (
    <DashboardLayout title={t(lang, 'rooms')}>
      <div className="space-y-6">
        <div className="grid md:grid-cols-2 gap-4">
          <form
            onSubmit={addCategory}
            className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Add Room Category</div>
            <div className="flex gap-2">
              <input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., Executive Panorama Suite"
                className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
              <input
                type="number"
                value={catRate}
                onChange={(e) => setCatRate(Number(e.target.value))}
                className="w-28 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
              />
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
                Add
              </button>
            </div>
          </form>

          <form
            onSubmit={addRoom}
            className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Add Individual Room</div>
            <div className="flex flex-wrap gap-2">
              <select
                value={newRoomTypeId}
                onChange={(e) => setNewRoomTypeId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name}
                  </option>
                ))}
              </select>
              <input
                value={newRoomNum}
                onChange={(e) => setNewRoomNum(e.target.value)}
                placeholder="Room #"
                className="w-24 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
              />
              <input
                type="number"
                value={newFloor}
                onChange={(e) => setNewFloor(Number(e.target.value))}
                className="w-16 px-2 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                title="Floor"
              />
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
                Add Room
              </button>
            </div>
          </form>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((room) => {
            const rt = typeMap.get(room.roomTypeId);
            return (
              <div
                key={room.id}
                className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <BedDouble className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />
                      <span className="font-serif text-lg font-semibold">Room {room.roomNumber}</span>
                    </div>
                    <div className="text-xs text-neutral-500">
                      {rt?.name || 'Room'} · Floor {room.floor} · {formatNpr(rt?.baseRateNpr)}/night
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] uppercase text-neutral-500 mb-1">Occupancy</label>
                    <select
                      value={room.occupancyStatus}
                      onChange={(e) => updateRoomStatus(room.id, { occupancyStatus: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-xs"
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="occupied">Occupied</option>
                      <option value="out_of_service">Out of Service</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-neutral-500 mb-1">Housekeeping</label>
                    <select
                      value={room.housekeepingStatus}
                      onChange={(e) => updateRoomStatus(room.id, { housekeepingStatus: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-xs"
                    >
                      <option value="clean">Clean</option>
                      <option value="inspected">Inspected</option>
                      <option value="cleaning">Cleaning</option>
                      <option value="dirty">Dirty</option>
                      <option value="maintenance">Maintenance</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 4. GUESTS & CHECK-IN / CHECKOUT VIEW =================

export const GuestsAndCheckInView: React.FC<{ mode: 'guests' | 'checkin' }> = ({ mode }) => {
  const { activeProperty, lang, toast } = useApp();
  const [reservations, setReservations] = useState<ReservationRow[]>([]);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations`);
    if (res.ok) {
      const d = await res.json();
      setReservations(d.reservations || []);
    }
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (resId: string, action: 'check-in' | 'check-out') => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reservations/${resId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      toast(action === 'check-in' ? 'Guest checked in' : 'Guest checked out & Stay PIN rotated', 'success');
      load();
    }
  };

  return (
    <DashboardLayout title={mode === 'guests' ? t(lang, 'guests') : t(lang, 'checkInOut')}>
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reservations.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-2.5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />
                    {r.guestName}
                  </div>
                  <div className="text-xs text-neutral-500">{r.guestEmail}</div>
                  {r.guestPhone && <div className="text-xs text-neutral-500">{r.guestPhone}</div>}
                </div>
                <span className="text-xs font-mono font-semibold text-[#123D32] dark:text-[#D4B477]">
                  PIN {r.stayPin}
                </span>
              </div>
              <div className="text-xs text-neutral-500 font-mono">
                {r.reservationCode} · {r.checkInDate} → {r.checkOutDate}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E7E3DB] dark:border-neutral-800 text-xs">
                <span className="capitalize text-neutral-600 dark:text-neutral-300">
                  Digital Check-In: <strong>{r.digitalCheckInStatus}</strong>
                </span>
                {r.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => act(r.id, 'check-in')}
                    className="px-3 py-1 rounded-lg bg-[#123D32] text-[#FAF7F0] font-semibold"
                  >
                    Approve & Check In
                  </button>
                )}
                {r.status === 'checked_in' && (
                  <button
                    type="button"
                    onClick={() => act(r.id, 'check-out')}
                    className="px-3 py-1 rounded-lg bg-[#D4B477] text-[#171717] font-semibold"
                  >
                    Complete Checkout
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 5. MULTILINGUAL GUEST REQUESTS VIEW =================

export const GuestRequestsView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [requests, setRequests] = useState<ServiceRequestRow[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/requests`);
    if (res.ok) {
      const d = await res.json();
      setRequests(d.requests || []);
    }
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (reqId: string, status: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/requests/${reqId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(`Request marked ${status.replace('_', ' ')}`, 'success');
      load();
    }
  };

  const sendTranslatedReply = async (item: ServiceRequestRow) => {
    if (!activeProperty) return;
    const staffReply = (replyDrafts[item.id] || '').trim();
    if (!staffReply) return;
    setTranslatingId(item.id);
    try {
      let translatedReply = staffReply;
      if (item.originalLanguage && item.originalLanguage !== 'en') {
        const trRes = await apiFetch('/api/ai/translate', {
          method: 'POST',
          body: JSON.stringify({
            text: staffReply,
            targetLanguage: item.originalLanguage,
            propertyId: activeProperty.id,
          }),
        });
        if (trRes.ok) {
          const trData = await trRes.json();
          translatedReply = `${trData.translatedText} (Machine translated)`;
        }
      }
      const patchRes = await apiFetch(`/api/properties/${activeProperty.id}/requests/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ staffReply, translatedReply, status: 'in_progress' }),
      });
      if (patchRes.ok) {
        toast('Reply sent to guest in their preferred language', 'success');
        setReplyDrafts((prev) => ({ ...prev, [item.id]: '' }));
        load();
      }
    } finally {
      setTranslatingId(null);
    }
  };

  return (
    <DashboardLayout title={t(lang, 'guestRequests')}>
      <div className="space-y-4">
        <p className="text-xs text-neutral-500">
          Multilingual Service Bridge: Non-English guest requests are shown with original text and machine translation. Staff replies automatically translate back into the guest&apos;s language.
        </p>
        <div className="space-y-4">
          {requests.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#123D32] dark:text-[#D4B477]">
                  {item.category.replace('_', ' ')} · {item.department} · Priority: {item.priority} · Lang: {item.originalLanguage.toUpperCase()}
                </div>
                <div className="flex items-center gap-1.5">
                  {['new', 'accepted', 'in_progress', 'completed'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateStatus(item.id, st)}
                      className={`px-2.5 py-1 rounded text-[11px] capitalize font-medium border ${
                        item.status === st
                          ? 'bg-[#123D32] text-[#FAF7F0] border-[#123D32]'
                          : 'border-[#E7E3DB] dark:border-neutral-700'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
                  <div className="text-[11px] font-medium text-neutral-500 mb-1">Original Guest Message</div>
                  <div>{item.originalMessage}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
                  <div className="text-[11px] font-medium text-neutral-500 mb-1 flex items-center gap-1">
                    <Languages className="w-3.5 h-3.5" /> Staff Translation
                  </div>
                  <div>{item.translatedMessage || item.originalMessage}</div>
                </div>
              </div>

              {item.staffReply && (
                <div className="p-3 rounded-lg border border-[#123D32]/20 bg-[#123D32]/5 text-xs space-y-1">
                  <div>
                    <strong>Staff Reply:</strong> {item.staffReply}
                  </div>
                  {item.translatedReply && item.translatedReply !== item.staffReply && (
                    <div className="text-neutral-600 dark:text-neutral-400">
                      <strong>Sent to Guest ({item.originalLanguage}):</strong> {item.translatedReply}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={replyDrafts[item.id] || ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder={`Reply in English (auto-translates to ${item.originalLanguage.toUpperCase()})...`}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs"
                />
                <button
                  type="button"
                  disabled={translatingId === item.id}
                  onClick={() => sendTranslatedReply(item)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> {translatingId === item.id ? 'Translating...' : 'Send Reply'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 6. HOUSEKEEPING VIEW =================

export const HousekeepingView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [tasks, setTasks] = useState<HousekeepingTaskRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [taskNotes, setTaskNotes] = useState('');

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/housekeeping`);
    if (res.ok) {
      const d = await res.json();
      setTasks(d.tasks || []);
      setRooms(d.rooms || []);
      if (d.rooms?.[0] && !selectedRoomId) setSelectedRoomId(d.rooms[0].id);
    }
  }, [activeProperty, selectedRoomId]);

  useEffect(() => {
    load();
  }, [load]);

  const roomMap = new Map(rooms.map((r) => [r.id, r.roomNumber]));

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !selectedRoomId) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/housekeeping`, {
      method: 'POST',
      body: JSON.stringify({ roomId: selectedRoomId, taskType: 'stayover', notes: taskNotes }),
    });
    if (res.ok) {
      toast('Housekeeping task assigned', 'success');
      setTaskNotes('');
      load();
    }
  };

  const updateTask = async (taskId: string, patch: Record<string, unknown>) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/housekeeping/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      toast('Housekeeping updated', 'success');
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'housekeeping')}>
      <div className="space-y-6">
        <form
          onSubmit={createTask}
          className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex flex-wrap gap-3 items-center"
        >
          <select
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.roomNumber} ({r.housekeepingStatus})
              </option>
            ))}
          </select>
          <input
            value={taskNotes}
            onChange={(e) => setTaskNotes(e.target.value)}
            placeholder="Cleaning instructions..."
            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            + Assign Cleaning Task
          </button>
        </form>

        <div className="grid md:grid-cols-2 gap-4">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="font-serif text-lg flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />
                  Room {roomMap.get(task.roomId) || '—'} · <span className="capitalize text-sm">{task.taskType}</span>
                </div>
                <span className="text-xs uppercase font-semibold text-[#123D32] dark:text-[#D4B477]">
                  {task.status.replace('_', ' ')}
                </span>
              </div>
              {task.notes && <p className="text-xs text-neutral-600 dark:text-neutral-400">{task.notes}</p>}
              <div className="space-y-1.5">
                {(task.checklist || []).map((c, idx) => (
                  <label key={c.item} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.done}
                      onChange={() => {
                        const next = task.checklist.map((item, i) => (i === idx ? { ...item, done: !item.done } : item));
                        updateTask(task.id, { checklist: next });
                      }}
                      className="accent-[#123D32]"
                    />
                    <span className={c.done ? 'line-through text-neutral-400' : ''}>{c.item}</span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E7E3DB] dark:border-neutral-800">
                {['pending', 'in_progress', 'ready_for_inspection', 'completed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateTask(task.id, { status: st })}
                    className={`px-2.5 py-1 rounded text-[11px] capitalize border ${
                      task.status === st
                        ? 'bg-[#123D32] text-[#FAF7F0] border-[#123D32]'
                        : 'border-[#E7E3DB] dark:border-neutral-700'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 7. MAINTENANCE VIEW =================

export const MaintenanceView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [tickets, setTickets] = useState<MaintenanceTicketRow[]>([]);
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [roomId, setRoomId] = useState('');
  const [issueType, setIssueType] = useState('ac');
  const [description, setDescription] = useState('');
  const [markOutOfService, setMarkOutOfService] = useState(false);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const [mRes, rRes] = await Promise.all([
      apiFetch(`/api/properties/${activeProperty.id}/maintenance`),
      apiFetch(`/api/properties/${activeProperty.id}/rooms`),
    ]);
    if (mRes.ok) setTickets((await mRes.json()).tickets || []);
    if (rRes.ok) setRooms((await rRes.json()).rooms || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const roomMap = new Map(rooms.map((r) => [r.id, r.roomNumber]));

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !description.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/maintenance`, {
      method: 'POST',
      body: JSON.stringify({ roomId: roomId || null, issueType, description, markOutOfService }),
    });
    if (res.ok) {
      toast('Maintenance ticket opened', 'success');
      setDescription('');
      setMarkOutOfService(false);
      load();
    }
  };

  const resolveTicket = async (ticketId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/maintenance/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved', repairNotes: 'Inspected and resolved by Engineering.' }),
    });
    if (res.ok) {
      toast('Maintenance resolved — Room returned to housekeeping queue', 'success');
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'maintenance')}>
      <div className="space-y-6">
        <form
          onSubmit={createTicket}
          className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 grid sm:grid-cols-4 gap-3 items-center"
        >
          <select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            <option value="">General Property Area</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.roomNumber}
              </option>
            ))}
          </select>
          <select
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
          >
            <option value="ac">AC / Heating</option>
            <option value="plumbing">Plumbing / Hot Water</option>
            <option value="electrical">Electrical / Lighting</option>
            <option value="wifi">Wi-Fi / Network</option>
            <option value="furniture">Furniture / Lock</option>
          </select>
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe repair issue..."
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <label className="sm:col-span-2 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={markOutOfService}
              onChange={(e) => setMarkOutOfService(e.target.checked)}
              className="accent-[#DC2626]"
            />
            Block room as Out of Service until resolved
          </label>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
              + Report Maintenance Issue
            </button>
          </div>
        </form>

        <div className="grid md:grid-cols-2 gap-4">
          {tickets.map((tk) => (
            <div
              key={tk.id}
              className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#123D32] dark:text-[#D4B477]">
                  <Wrench className="w-3.5 h-3.5" />
                  {tk.roomId ? `Room ${roomMap.get(tk.roomId) || '—'}` : 'Common Area'} · {tk.issueType}
                </div>
                <div className="text-sm font-medium">{tk.description}</div>
                <div className="text-xs text-neutral-500">
                  Technician: {tk.assignedTechnician} · Status: <span className="capitalize">{tk.status}</span>
                </div>
              </div>
              {tk.status !== 'resolved' ? (
                <button
                  type="button"
                  onClick={() => resolveTicket(tk.id)}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#238B57] text-white text-xs font-semibold"
                >
                  <Check className="w-3.5 h-3.5" /> Resolve
                </button>
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#238B57] shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};
