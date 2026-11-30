"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, UserMinus, X } from "lucide-react";
import { formatDateInTimezone, formatTimeInTimezone } from "@/lib/timezone";
import { formatDateTimeRu, roleLabel } from "@/lib/i18n/labels";
import { isValidUuid } from "@/lib/uuid";
import type { DeliveryPoint } from "@/lib/delivery-points";

interface RoleAssignee {
  assignmentId: string;
  userId: string;
  name: string;
  takenAt: string;
  status: string;
}

interface StaffUser {
  id: string;
  full_name: string;
  role: string;
}

interface SubShift {
  clientKey: string;
  serverId?: string;
  roleName: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  capacity: number;
  assignees?: RoleAssignee[];
}

/** Данные слота при открытии модалки на редактирование (из API / календаря). */
type InitialEventSubShift = {
  id: string;
  roleName: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  capacity: number;
  assignees?: RoleAssignee[];
};

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (eventData: any) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  initialDate?: Date;
  initialEvent?: {
    id: string;
    title: string;
    location?: string;
    start: Date;
    end: Date;
    subShifts: InitialEventSubShift[];
  };
  timezone: string;
  deliveryPoints?: DeliveryPoint[];
  isSaving?: boolean;
  onAssignmentsUpdated?: () => void | Promise<void>;
}

export default function CreateEventModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialDate,
  initialEvent,
  timezone,
  deliveryPoints = [],
  isSaving = false,
  onAssignmentsUpdated,
}: CreateEventModalProps) {
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(
    initialDate ? initialDate.toISOString().split("T")[0] : ""
  );
  const [endDate, setEndDate] = useState(
    initialDate ? initialDate.toISOString().split("T")[0] : ""
  );
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [subShifts, setSubShifts] = useState<SubShift[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [assignPick, setAssignPick] = useState<Record<string, string>>({});
  const [assignmentBusy, setAssignmentBusy] = useState<string | null>(null);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);

  const isEdit = Boolean(initialEvent);

  useEffect(() => {
    if (!isOpen || !isEdit) return;
    let cancelled = false;
    fetch("/api/admin/volunteers")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        setStaffUsers(
          data.filter((u: StaffUser) =>
            ["volunteer", "admin", "super_admin"].includes(u.role)
          )
        );
      })
      .catch(() => {
        if (!cancelled) setStaffUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit]);

  // Reset form when opening
  useEffect(() => {
    if (!isOpen) return;

    // Editing existing event
    if (initialEvent) {
      setTitle(initialEvent.title);
      // Format the local Date object directly without UTC conversion
      const startYear = initialEvent.start.getFullYear();
      const startMonth = String(initialEvent.start.getMonth() + 1).padStart(2, '0');
      const startDay = String(initialEvent.start.getDate()).padStart(2, '0');
      const startDateStr = `${startYear}-${startMonth}-${startDay}`;
      
      const endYear = initialEvent.end.getFullYear();
      const endMonth = String(initialEvent.end.getMonth() + 1).padStart(2, '0');
      const endDay = String(initialEvent.end.getDate()).padStart(2, '0');
      const endDateStr = `${endYear}-${endMonth}-${endDay}`;
      
      const startHour = String(initialEvent.start.getHours()).padStart(2, '0');
      const startMin = String(initialEvent.start.getMinutes()).padStart(2, '0');
      const startTimeStr = `${startHour}:${startMin}`;
      
      const endHour = String(initialEvent.end.getHours()).padStart(2, '0');
      const endMin = String(initialEvent.end.getMinutes()).padStart(2, '0');
      const endTimeStr = `${endHour}:${endMin}`;
      
      setStartDate(startDateStr);
      setEndDate(endDateStr);
      setStartTime(startTimeStr);
      setEndTime(endTimeStr);
      setSubShifts(
        initialEvent.subShifts
          .sort((a, b) => {
            const aStart = `${a.startDate}T${a.startTime}`;
            const bStart = `${b.startDate}T${b.startTime}`;
            const startCompare = aStart.localeCompare(bStart);
            if (startCompare !== 0) return startCompare;
            const aEnd = `${a.endDate}T${a.endTime}`;
            const bEnd = `${b.endDate}T${b.endTime}`;
            return aEnd.localeCompare(bEnd);
          })
          .map((s) => ({
            clientKey: isValidUuid(s.id) ? s.id! : crypto.randomUUID(),
            serverId: isValidUuid(s.id) ? s.id : undefined,
            roleName: s.roleName,
            startDate: s.startDate,
            startTime: s.startTime,
            endDate: s.endDate,
            endTime: s.endTime,
            capacity: s.capacity,
          }))
      );
      return;
    }

    // Creating new event
    const isoDate = formatDateInTimezone(initialDate ?? new Date(), timezone);
    setTitle("");
    setStartDate(isoDate);
    setEndDate(isoDate);
    setStartTime("09:00");
    setEndTime("17:00");
    setSubShifts([]);
  }, [initialEvent, initialDate, isOpen, timezone]);

  if (!isOpen) return null;

  const pointOptions = (() => {
    const names = new Set(deliveryPoints.map((p) => p.name));
    if (title.trim()) names.add(title.trim());
    return Array.from(names);
  })();

  const resolveLocationForTitle = (pointTitle: string): string => {
    const found = deliveryPoints.find((p) => p.name === pointTitle);
    if (found) return found.address;
    if (initialEvent && pointTitle === initialEvent.title) {
      return initialEvent.location ?? "";
    }
    return "";
  };

  const handleAddSubShift = () => {
    setSubShifts([
      ...subShifts,
      {
        clientKey: crypto.randomUUID(),
        roleName: "",
        startDate: startDate,
        startTime: startTime,
        endDate: endDate,
        endTime: endTime,
        capacity: 1,
      },
    ]);
  };

  const handleRemoveSubShift = (clientKey: string) => {
    setSubShifts(subShifts.filter((s) => s.clientKey !== clientKey));
  };

  const updateSubShift = (clientKey: string, field: keyof SubShift, value: string | number) => {
    setSubShifts(
      subShifts.map((s) => (s.clientKey === clientKey ? { ...s, [field]: value } : s))
    );
  };

  const handleAssignUser = async (subShiftId: string) => {
    const userId = assignPick[subShiftId];
    if (!userId) return;
    setAssignmentError(null);
    setAssignmentBusy(`assign:${subShiftId}`);
    try {
      const res = await fetch("/api/admin/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub_shift_id: subShiftId, user_id: userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось назначить");
      setAssignPick((prev) => ({ ...prev, [subShiftId]: "" }));
      await onAssignmentsUpdated?.();
    } catch (err: unknown) {
      setAssignmentError(err instanceof Error ? err.message : "Не удалось назначить");
    } finally {
      setAssignmentBusy(null);
    }
  };

  const handleUnassignUser = async (assignmentId: string) => {
    if (!confirm("Снять пользователя с этого слота?")) return;
    setAssignmentError(null);
    setAssignmentBusy(`unassign:${assignmentId}`);
    try {
      const res = await fetch(
        `/api/admin/assignments?id=${encodeURIComponent(assignmentId)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Не удалось снять");
      await onAssignmentsUpdated?.();
    } catch (err: unknown) {
      setAssignmentError(err instanceof Error ? err.message : "Не удалось снять");
    } finally {
      setAssignmentBusy(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) return;
    if (new Date(endDate) < new Date(startDate)) {
      alert("End date must be after or equal to start date");
      return;
    }
    
    // Check if editing and nothing changed - skip API call
    if (isEdit && initialEvent) {
      const startYear = initialEvent.start.getFullYear();
      const startMonth = String(initialEvent.start.getMonth() + 1).padStart(2, '0');
      const startDay = String(initialEvent.start.getDate()).padStart(2, '0');
      const initialStartDate = `${startYear}-${startMonth}-${startDay}`;
      
      const endYear = initialEvent.end.getFullYear();
      const endMonth = String(initialEvent.end.getMonth() + 1).padStart(2, '0');
      const endDay = String(initialEvent.end.getDate()).padStart(2, '0');
      const initialEndDate = `${endYear}-${endMonth}-${endDay}`;
      
      const initialStartHour = String(initialEvent.start.getHours()).padStart(2, '0');
      const initialStartMin = String(initialEvent.start.getMinutes()).padStart(2, '0');
      const initialStartTime = `${initialStartHour}:${initialStartMin}`;
      
      const initialEndHour = String(initialEvent.end.getHours()).padStart(2, '0');
      const initialEndMin = String(initialEvent.end.getMinutes()).padStart(2, '0');
      const initialEndTime = `${initialEndHour}:${initialEndMin}`;
      
      // Compare all fields
      const titleChanged = title !== initialEvent.title;
      const startDateChanged = startDate !== initialStartDate;
      const endDateChanged = endDate !== initialEndDate;
      const startTimeChanged = startTime !== initialStartTime;
      const endTimeChanged = endTime !== initialEndTime;
      
      // Compare sub-shifts
      const subShiftsChanged = 
        subShifts.length !== initialEvent.subShifts.length ||
        subShifts.some((s, i) => {
          const initial = initialEvent.subShifts[i];
          return !initial || 
            s.roleName !== initial.roleName ||
            s.startDate !== (initial.startDate || '') ||
            s.startTime !== initial.startTime ||
            s.endDate !== (initial.endDate || '') ||
            s.endTime !== initial.endTime ||
            s.capacity !== initial.capacity;
        });
      
      // If nothing changed, just close without saving
      if (!titleChanged && !startDateChanged && !endDateChanged && !startTimeChanged && !endTimeChanged && !subShiftsChanged) {
        onClose();
        return;
      }
    }
    
    const eventData = {
      id: initialEvent?.id,
      title,
      location: resolveLocationForTitle(title),
      startDate,
      endDate,
      startTime,
      endTime,
      subShifts: subShifts.map((s) => ({
        id: s.serverId,
        roleName: s.roleName,
        startDate: s.startDate,
        startTime: s.startTime,
        endDate: s.endDate,
        endTime: s.endTime,
        capacity: s.capacity,
      })),
    };
    await Promise.resolve(onSave(eventData));
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6 border-b pb-4">
          <h2 className="text-2xl font-bold text-slate-900">{isEdit ? "Редактирование слота" : "Новый слот"}</h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isSaving}
          >
            <X className="h-6 w-6 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* General Info */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Выберите точку
              </label>
              {pointOptions.length === 0 ? (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                  Список точек пуст. Добавьте точки в разделе «Точки доставки».
                </p>
              ) : (
                <select
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isSaving}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
                >
                  <option value="">— выберите точку —</option>
                  {pointOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="col-span-2 space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Дата и время начала
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={isSaving}
                  className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
                />
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  disabled={isSaving}
                  className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="col-span-2 space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Дата и время окончания
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={isSaving}
                  className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
                />
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  disabled={isSaving}
                  className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Sub-shifts Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Слоты
              </h3>
              <button
                type="button"
                onClick={handleAddSubShift}
                disabled={isSaving}
                className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="h-4 w-4" />
                Добавить слот
              </button>
            </div>

            {assignmentError && isEdit && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {assignmentError}
              </p>
            )}

            <div className="space-y-3">
              {subShifts.map((shift) => (
                <div
                  key={shift.clientKey}
                  className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                      Название слота
                    </label>
                    <input
                      type="text"
                      value={shift.roleName}
                      onChange={(e) =>
                        updateSubShift(shift.clientKey, "roleName", e.target.value)
                      }
                      placeholder="Например, бар, охрана"
                      disabled={isSaving}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Дата начала
                      </label>
                      <input
                        type="date"
                        value={shift.startDate}
                        onChange={(e) =>
                          updateSubShift(shift.clientKey, "startDate", e.target.value)
                        }
                        disabled={isSaving}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Время начала
                      </label>
                      <input
                        type="time"
                        value={shift.startTime}
                        onChange={(e) =>
                          updateSubShift(shift.clientKey, "startTime", e.target.value)
                        }
                        disabled={isSaving}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Дата окончания
                      </label>
                      <input
                        type="date"
                        value={shift.endDate}
                        onChange={(e) =>
                          updateSubShift(shift.clientKey, "endDate", e.target.value)
                        }
                        disabled={isSaving}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">
                        Время окончания
                      </label>
                      <input
                        type="time"
                        value={shift.endTime}
                        onChange={(e) =>
                          updateSubShift(shift.clientKey, "endTime", e.target.value)
                        }
                        disabled={isSaving}
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="w-32">
                    <label className="mb-1 block text-xs font-medium text-slate-500">
                      Вместимость
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={shift.capacity}
                      onChange={(e) =>
                        updateSubShift(
                          shift.clientKey,
                          "capacity",
                          parseInt(e.target.value, 10) || 1
                        )
                      }
                      disabled={isSaving}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100 disabled:cursor-not-allowed"
                    />
                  </div>

                  {isEdit &&
                    shift.assignees &&
                    shift.serverId &&
                    isValidUuid(shift.serverId) && (
                    <div className="w-full border-t border-slate-200 pt-3">
                      <p className="text-xs font-medium text-slate-500 mb-2">
                        Назначены на слот
                        {shift.assignees.length > 0 && (
                          <>
                            {" "}
                            ({shift.assignees.length}
                            {shift.capacity > shift.assignees.length
                              ? ` из ${shift.capacity}`
                              : ""}
                            )
                          </>
                        )}
                      </p>
                      {shift.assignees.length === 0 ? (
                        <p className="text-xs text-slate-400">Пока никто не взял</p>
                      ) : (
                        <ul className="space-y-2">
                          {shift.assignees.map((a) => (
                            <li
                              key={a.assignmentId || a.userId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white px-2 py-1.5 text-sm border border-slate-100"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-slate-800">{a.name}</span>
                                <span className="text-xs text-slate-500 ml-2">
                                  {formatDateTimeRu(a.takenAt)}
                                  {a.status === "pending_swap" && (
                                    <span className="ml-2 text-amber-600">· замена</span>
                                  )}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={Boolean(assignmentBusy) || isSaving || !a.assignmentId}
                                onClick={() => a.assignmentId && handleUnassignUser(a.assignmentId)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                              >
                                {assignmentBusy === `unassign:${a.assignmentId}` ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <UserMinus className="h-3 w-3" />
                                )}
                                Снять
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {(shift.assignees.length < shift.capacity) && (
                        <div className="mt-3 flex flex-col sm:flex-row gap-2">
                          <select
                            value={assignPick[shift.serverId] ?? ""}
                            onChange={(e) =>
                              setAssignPick((prev) => ({
                                ...prev,
                                [shift.serverId!]: e.target.value,
                              }))
                            }
                            disabled={Boolean(assignmentBusy) || isSaving}
                            className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm bg-white"
                          >
                            <option value="">Выберите курьера или администратора</option>
                            {staffUsers
                              .filter(
                                (u) => !shift.assignees!.some((a) => a.userId === u.id)
                              )
                              .map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.full_name || "—"} ({roleLabel(u.role)})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={
                              Boolean(assignmentBusy) ||
                              isSaving ||
                              !(assignPick[shift.serverId!] ?? "")
                            }
                            onClick={() => handleAssignUser(shift.serverId!)}
                            className="inline-flex justify-center items-center gap-1 rounded-md bg-slate-900 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                          >
                            {assignmentBusy === `assign:${shift.serverId}` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : null}
                            Назначить
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveSubShift(shift.clientKey)}
                    disabled={isSaving}
                    className="mb-1 rounded-md p-2 text-red-500 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed self-start"
                    title="Удалить слот"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Сохранение…
                </>
              ) : (
                isEdit ? "Сохранить изменения" : "Создать слот"
              )}
            </button>
            {isEdit && onDelete && initialEvent?.id && (
              <button
                type="button"
                onClick={() => onDelete(initialEvent.id!)}
                disabled={isSaving}
                className="rounded-md border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Удалить
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
