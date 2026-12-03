'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckSquare,
  ListTodo,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { EmployeeItem } from '@/features/employees/types';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { ApiError, formatApiErrorMessage } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import { assignTaskEmployee, createTask, createTaskSubTask } from '../api';
import type {
  CreateSubTaskPayload,
  CreateTaskPayload,
  SubTaskItem,
  TaskAssignmentType,
  TaskItem,
  TaskPriority,
} from '../types';


interface CreateTaskModalProps {
  open: boolean;
  canAssignOthers: boolean;
  employees: EmployeeItem[];
  onClose: () => void;
  onCreated: (task: TaskItem) => void;
}

function getLocalIsoDate(offsetYears = 0): string {
  const d = new Date();
  if (offsetYears !== 0) {
    d.setFullYear(d.getFullYear() + offsetYears);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableIsoDate(isoDate: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function CreateTaskModal({
  open,
  canAssignOthers,
  employees,
  onClose,
  onCreated,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assignmentType, setAssignmentType] = useState<TaskAssignmentType>(
    canAssignOthers ? 'individual' : 'self',
  );
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [subTaskDraftTitle, setSubTaskDraftTitle] = useState('');
  const [queuedSubTasks, setQueuedSubTasks] = useState<CreateSubTaskPayload[]>([]);
  const [requiresReview, setRequiresReview] = useState(canAssignOthers);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const minDueDate = getLocalIsoDate(0);
  const maxDueDate = getLocalIsoDate(2);
  const readableDueDate = dueDate ? formatReadableIsoDate(dueDate) : null;

  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.employmentStatus === 'active'),
    [employees],
  );

  const filteredEmployees = useMemo(() => {
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return activeEmployees;
    return activeEmployees.filter(
      (emp) =>
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.department.name.toLowerCase().includes(q),
    );
  }, [activeEmployees, assigneeSearch]);

  const selectedEmployees = useMemo(() => {
    const selectedSet = new Set(assigneeIds);
    return activeEmployees.filter((emp) => selectedSet.has(emp.id));
  }, [activeEmployees, assigneeIds]);

  function toggleAssignee(empId: string) {
    setAssigneeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  }

  function addDraftSubTask() {
    const cleanTitle = subTaskDraftTitle.trim();
    if (!cleanTitle || queuedSubTasks.length >= 50) return;
    setQueuedSubTasks((prev) => [...prev, { title: cleanTitle, status: 'PENDING' }]);
    setSubTaskDraftTitle('');
  }

  function removeDraftSubTask(index: number) {
    setQueuedSubTasks((prev) => prev.filter((_, idx) => idx !== index));
  }

  function resetForm() {
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate('');
    setAssignmentType(canAssignOthers ? 'individual' : 'self');
    setAssigneeIds([]);
    setAssigneeSearch('');
    setSubTaskDraftTitle('');
    setQueuedSubTasks([]);
    setRequiresReview(canAssignOthers);
    setErrorMessage(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    setErrorMessage(null);

    if (canAssignOthers && assignmentType === 'individual' && assigneeIds.length === 0) {
      setErrorMessage('Please select at least one employee to assign, or choose Self Task.');
      return;
    }

    if (dueDate) {
      if (dueDate < minDueDate) {
        setErrorMessage(
          `Due Date (${readableDueDate ?? dueDate}) cannot be in the past. Please choose today or a future date.`,
        );
        return;
      }
      if (dueDate > maxDueDate) {
        setErrorMessage('Due Date cannot be more than 2 years ahead.');
        return;
      }
    }

    const effectiveAssignmentType: TaskAssignmentType =
      canAssignOthers && assignmentType === 'individual' && assigneeIds.length > 0
        ? 'individual'
        : 'self';

    const basePayload: CreateTaskPayload = {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueDate: dueDate || undefined,
      assignmentType: effectiveAssignmentType,
      requiresReview,
    };

    const payloadWithAssignees: CreateTaskPayload =
      effectiveAssignmentType === 'individual' && assigneeIds.length === 1
        ? { ...basePayload, assigneeId: assigneeIds[0] }
        : effectiveAssignmentType === 'individual' && assigneeIds.length > 1
          ? { ...basePayload, assigneeIds }
          : basePayload;

    const payload: CreateTaskPayload =
      queuedSubTasks.length > 0
        ? { ...payloadWithAssignees, subTasks: queuedSubTasks }
        : payloadWithAssignees;

    setIsSubmitting(true);

    try {
      const makeKey = () =>
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : undefined;

      let created: TaskItem;
      try {
        created = await createTask(payload, makeKey());
      } catch (err) {
        const hasExtendedFields =
          (effectiveAssignmentType === 'individual' && assigneeIds.length > 1) ||
          queuedSubTasks.length > 0;
        const canFallback =
          hasExtendedFields &&
          err instanceof ApiError &&
          err.status === 400 &&
          !err.details.some(
            (d) => d.field === 'dueDate' || d.field === 'title' || d.field === 'priority',
          );

        if (!canFallback) {
          throw err;
        }

        // Fallback when target backend deployment rejects `assigneeIds` or `subTasks` on POST /tasks
        let latest = await createTask(
          effectiveAssignmentType === 'individual'
            ? { ...basePayload, assigneeId: assigneeIds[0] }
            : basePayload,
          makeKey(),
        );
        try {
          for (const extraAssigneeId of assigneeIds.slice(1)) {
            latest = await assignTaskEmployee(latest.id, extraAssigneeId);
          }
          const createdSubTasks: SubTaskItem[] = [];
          for (const sub of queuedSubTasks) {
            const createdSub = await createTaskSubTask(latest.id, sub);
            createdSubTasks.push(createdSub);
            latest = {
              ...latest,
              subTasks: [...createdSubTasks],
              subTaskProgress: createdSub.progress,
            };
          }
        } catch (fallbackErr) {
          onCreated(latest);
          throw fallbackErr;
        }
        created = latest;
      }

      onCreated(created);
      resetForm();
      onClose();
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to create task. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-task-modal-title"
        >
          <motion.div
            initial={MODAL_INITIAL}
            animate={MODAL_ANIMATE}
            exit={MODAL_EXIT}
            transition={MODAL_TRANSITION}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#23302B] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
                  <CheckSquare className="h-4 w-4" />
                </span>
                <h2
                  id="create-task-modal-title"
                  className="font-heading text-lg font-bold text-[#F0F5F2]"
                >
                  Create Task
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5"
            >
              <div>
                <label
                  htmlFor="task-title-input"
                  className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                >
                  Task Name
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter task title"
                  required
                  maxLength={150}
                  className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                />
              </div>

              <div>
                <label
                  htmlFor="task-description-input"
                  className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                >
                  Description
                </label>
                <textarea
                  id="task-description-input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe task objectives and expectations..."
                  maxLength={4000}
                  className="w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] p-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="task-priority-select"
                    className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                  >
                    Priority
                  </label>
                  <select
                    id="task-priority-select"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-duedate-input"
                    className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                  >
                    Due Date
                  </label>
                  <BangladeshDateInput
                    id="task-duedate-input"
                    min={minDueDate}
                    max={maxDueDate}
                    value={dueDate}
                    onChange={setDueDate}
                    className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                  />
                  {readableDueDate && (
                    <p className="mt-1 text-[12.5px] text-[#A3B3AC]">
                      Selected: <span className="font-medium text-[#F0F5F2]">{readableDueDate}</span>
                    </p>
                  )}
                </div>
              </div>

              {canAssignOthers && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#A3B3AC]">
                      Assignment Scope
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'self', label: 'Self Task' },
                          { id: 'individual', label: 'Assign Employee' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAssignmentType(opt.id);
                            setRequiresReview(opt.id === 'individual');
                          }}
                          className={cn(
                            'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                            assignmentType === opt.id
                              ? 'border-[#2E8B57] bg-[#1F5C3A]/40 text-[#4CAF7D]'
                              : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:text-[#F0F5F2]',
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {assignmentType === 'individual' && (
                    <div className="space-y-2.5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]">
                          <Users className="h-3.5 w-3.5 text-[#4CAF7D]" />
                          <span>Assign To Employees ({assigneeIds.length} selected)</span>
                        </span>
                        {assigneeIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAssigneeIds([])}
                            className="text-[12.5px] font-medium text-[#A3B3AC] hover:text-[#F0F5F2]"
                          >
                            Clear all
                          </button>
                        )}
                      </div>

                      {selectedEmployees.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedEmployees.map((emp) => (
                            <span
                              key={emp.id}
                              className="inline-flex items-center gap-1 rounded-full border border-[#2E8B57]/45 bg-[#1F5C3A]/35 px-2.5 py-0.5 text-[12.5px] font-medium text-[#4CAF7D]"
                            >
                              <span>
                                {emp.fullName} ({emp.employeeCode})
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${emp.fullName}`}
                                onClick={() => toggleAssignee(emp.id)}
                                className="rounded-full p-0.5 hover:bg-[#1F5C3A] hover:text-[#F0F5F2]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {activeEmployees.length > 5 && (
                        <div className="relative">
                          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6E8078]" />
                          <input
                            type="search"
                            value={assigneeSearch}
                            onChange={(e) => setAssigneeSearch(e.target.value)}
                            placeholder="Search active employees..."
                            aria-label="Search employees to assign"
                            className="h-8 w-full rounded-xl border border-[#23302B] bg-[#131A17] pr-2.5 pl-8 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                          />
                        </div>
                      )}

                      <div
                        role="group"
                        aria-label="Assign To Employees"
                        className="max-h-40 space-y-1 overflow-y-auto pr-1"
                      >
                        {filteredEmployees.length === 0 ? (
                          <p className="py-2 text-center text-xs text-[#6E8078]">
                            No active employees match your search.
                          </p>
                        ) : (
                          filteredEmployees.map((emp) => {
                            const checked = assigneeIds.includes(emp.id);
                            return (
                              <label
                                key={emp.id}
                                className={cn(
                                  'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition-colors',
                                  checked
                                    ? 'border-[#2E8B57]/60 bg-[#1F5C3A]/25 text-[#F0F5F2]'
                                    : 'border-transparent bg-[#131A17]/70 text-[#A3B3AC] hover:border-[#23302B] hover:text-[#F0F5F2]',
                                )}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleAssignee(emp.id)}
                                    className="h-3.5 w-3.5 shrink-0 rounded border-[#23302B] accent-[#2E8B57]"
                                  />
                                  <span className="truncate font-medium">
                                    {emp.fullName} ({emp.employeeCode}) — {emp.department.name}
                                  </span>
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Initial Sub-Tasks Builder */}
              <div className="space-y-2 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#A3B3AC]">
                    <ListTodo className="h-3.5 w-3.5 text-[#4CAF7D]" />
                    <span>Initial Sub-Tasks ({queuedSubTasks.length})</span>
                  </span>
                  <span className="text-[12.5px] text-[#6E8078]">Optional checklist items</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={subTaskDraftTitle}
                    onChange={(e) => setSubTaskDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDraftSubTask();
                      }
                    }}
                    placeholder="Add a sub-task item..."
                    aria-label="New initial sub-task title"
                    maxLength={200}
                    className="h-9 flex-1 rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                  />
                  <button
                    type="button"
                    onClick={addDraftSubTask}
                    disabled={!subTaskDraftTitle.trim()}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#2E8B57]/50 bg-[#1F5C3A]/35 px-3 text-xs font-medium text-[#4CAF7D] transition-colors hover:bg-[#2E8B57] hover:text-[#F0F5F2] disabled:opacity-45"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {queuedSubTasks.length > 0 && (
                  <ul className="max-h-32 space-y-1.5 overflow-y-auto pt-1">
                    {queuedSubTasks.map((sub, idx) => (
                      <li
                        key={`${sub.title}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-1.5 text-xs text-[#F0F5F2]"
                      >
                        <span className="truncate">{sub.title}</span>
                        <button
                          type="button"
                          onClick={() => removeDraftSubTask(idx)}
                          aria-label={`Remove sub-task ${sub.title}`}
                          className="rounded-lg p-1 text-[#6E8078] hover:bg-[#1A2420] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#23302B] bg-[#0B0F0E]/75 px-3.5 py-2.5 text-xs text-[#F0F5F2]">
                <input
                  type="checkbox"
                  checked={requiresReview}
                  onChange={(e) => setRequiresReview(e.target.checked)}
                  className="h-4 w-4 rounded border-[#23302B] accent-[#2E8B57]"
                />
                <span>Review required before final completion</span>
              </label>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#23302B] px-4 py-2 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 py-2 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Create Task</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
