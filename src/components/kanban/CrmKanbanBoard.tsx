import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Sun,
  History,
  BarChart3,
  Send,
  Mic,
  MicOff,
  Search,
  X,
  RefreshCw,
  Flame,
  Check,
  CheckCheck,
  Clock,
  CalendarClock,
  Pencil,
  Trash2,
  ArrowRightLeft,
  FileSpreadsheet,
  Type,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  KANBAN_DEPARTMENTS,
  KANBAN_DEPARTMENT_MAP,
  KANBAN_COLUMNS,
  KANBAN_DIRECTORY,
  CRM_KANBAN_EVENT,
  loadCrmKanbanTasks,
  saveCrmKanbanTasks,
  loadCrmKanbanActivities,
  appendCrmKanbanActivity,
  formatTimeShort,
  isTodayIso,
  type KanbanDepartmentId,
  type KanbanTaskStatus,
  type KanbanTaskPriority,
  type CrmKanbanTask,
  type CrmKanbanActivity,
  type CrmKanbanLink,
} from '../../utils/crmKanbanStore';
import { CrmKanbanCard } from './CrmKanbanCard';
import './kanban-crm.css';

interface CrmKanbanBoardProps {
  onNavigateTab?: (tab: string) => void;
}

export const CrmKanbanBoard: React.FC<CrmKanbanBoardProps> = ({ onNavigateTab }) => {
  const { currentUser, orders } = useApp();

  const currentActorId = 'admin';
  const currentActorName = currentUser?.name || 'Адміністратор';

  const [tasks, setTasks] = useState<CrmKanbanTask[]>(() => loadCrmKanbanTasks());
  const [activities, setActivities] = useState<CrmKanbanActivity[]>(() =>
    loadCrmKanbanActivities()
  );
  const [selectedDept, setSelectedDept] = useState<KanbanDepartmentId>('design');
  const [viewMode, setViewMode] = useState<'board' | 'sent'>('board');
  const [mobileColumn, setMobileColumn] = useState<KanbanTaskStatus>('todo');
  const [dateFilter, setDateFilter] = useState<'all' | 'today'>('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyLinked, setOnlyLinked] = useState(false);
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [largeMode, setLargeMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('crm_kanban_large_mode') === '1';
    } catch {
      return false;
    }
  });
  const [dragOverCol, setDragOverCol] = useState<KanbanTaskStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Inline quick-add
  const [quickTitle, setQuickTitle] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Modals
  const [taskModal, setTaskModal] = useState<{
    mode: 'create' | 'edit';
    task?: CrmKanbanTask;
  } | null>(null);
  const [showMorningModal, setShowMorningModal] = useState(false);
  const [morningText, setMorningText] = useState('');
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Task Modal Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formDept, setFormDept] = useState<KanbanDepartmentId>('design');
  const [formAssigneeId, setFormAssigneeId] = useState<string>('emp-01');
  const [formPriority, setFormPriority] = useState<KanbanTaskPriority>('normal');
  const [formDueAt, setFormDueAt] = useState('');
  const [formLinkedOrderId, setFormLinkedOrderId] = useState<string>('');
  const [showTransferBox, setShowTransferBox] = useState(false);
  const [transferDept, setTransferDept] = useState<KanbanDepartmentId>('production');
  const [transferAssigneeId, setTransferAssigneeId] = useState<string>('emp-21');
  const [transferNote, setTransferNote] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Sync with external pushes (e.g. from Production job tickets or Calculator)
  useEffect(() => {
    const sync = () => {
      setTasks(loadCrmKanbanTasks());
      setActivities(loadCrmKanbanActivities());
    };
    window.addEventListener(CRM_KANBAN_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CRM_KANBAN_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggleLargeMode = () => {
    const next = !largeMode;
    setLargeMode(next);
    try {
      localStorage.setItem('crm_kanban_large_mode', next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const persistTasks = (next: CrmKanbanTask[]) => {
    setTasks(next);
    saveCrmKanbanTasks(next);
  };

  const recordActivity = (entry: Omit<CrmKanbanActivity, 'id' | 'created_at'>) => {
    appendCrmKanbanActivity(entry);
    setActivities(loadCrmKanbanActivities());
  };

  // Populate task modal form on open
  useEffect(() => {
    if (!taskModal) return;
    setShowTransferBox(false);
    setTransferNote('');

    if (taskModal.mode === 'edit' && taskModal.task) {
      const t = taskModal.task;
      setFormTitle(t.title);
      setFormDesc(t.description);
      setFormDept(t.department);
      setFormAssigneeId(t.assigned_to);
      setFormPriority(t.priority);
      setFormDueAt(t.due_at ? t.due_at.slice(0, 16) : '');
      setFormLinkedOrderId(t.crmLink?.orderId ? String(t.crmLink.orderId) : '');
    } else {
      setFormTitle('');
      setFormDesc('');
      setFormDept(selectedDept);
      const firstInDept =
        KANBAN_DIRECTORY.find(
          (u) => u.department === selectedDept || u.secondary_department === selectedDept
        ) || KANBAN_DIRECTORY[0];
      setFormAssigneeId(firstInDept.id);
      setFormPriority('normal');
      setFormDueAt('');
      setFormLinkedOrderId('');
    }
  }, [taskModal, selectedDept]);

  // Voice dictation (Web Speech API)
  const toggleVoice = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Голосове введення не підтримується в цьому браузері');
      return;
    }
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'uk-UA';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuickTitle((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListening(false);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  // Counts per department (active tasks: todo + in_progress)
  const deptCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of KANBAN_DEPARTMENTS) counts[d.id] = 0;
    for (const t of tasks) {
      if (t.status !== 'done') {
        counts[t.department] = (counts[t.department] || 0) + 1;
      }
    }
    return counts;
  }, [tasks]);

  const deptStaffCount = useMemo(() => {
    return KANBAN_DIRECTORY.filter(
      (u) => u.department === selectedDept || u.secondary_department === selectedDept
    ).length;
  }, [selectedDept]);

  const sentTasks = useMemo(() => {
    return tasks
      .filter((t) => t.created_by === currentActorId && t.assigned_to !== currentActorId)
      .filter((t) => (dateFilter === 'today' ? isTodayIso(t.created_at) : true))
      .filter((t) =>
        search.trim()
          ? `${t.title} ${t.description} ${t.assignee_name} ${t.crmLink?.label || ''}`
              .toLowerCase()
              .includes(search.trim().toLowerCase())
          : true
      )
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [tasks, dateFilter, search]);

  const sentActiveCount = useMemo(
    () => sentTasks.filter((t) => t.status !== 'done').length,
    [sentTasks]
  );

  const filteredDeptTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.department !== selectedDept) return false;
      if (dateFilter === 'today' && !isTodayIso(t.created_at)) return false;
      if (onlyMine && t.assigned_to !== currentActorId) return false;
      if (onlyLinked && !t.crmLink) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.assignee_name} ${t.creator_name} ${t.crmLink?.label || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, selectedDept, dateFilter, onlyMine, onlyLinked, search]);

  const tasksByStatus = useMemo(() => {
    const map: Record<KanbanTaskStatus, CrmKanbanTask[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };
    for (const t of filteredDeptTasks) {
      map[t.status].push(t);
    }
    for (const key of ['todo', 'in_progress', 'done'] as KanbanTaskStatus[]) {
      map[key].sort((a, b) => {
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      });
    }
    return map;
  }, [filteredDeptTasks]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title) return;
    const nowIso = new Date().toISOString();
    const assignee =
      KANBAN_DIRECTORY.find(
        (u) => u.department === selectedDept || u.secondary_department === selectedDept
      ) || KANBAN_DIRECTORY[0];

    const newTask: CrmKanbanTask = {
      id: `kb-crm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description: '',
      department: selectedDept,
      status: 'todo',
      priority: 'normal',
      created_by: currentActorId,
      creator_name: currentActorName,
      creator_department: 'managers',
      assigned_to: assignee.id,
      assignee_name: assignee.full_name,
      assignee_department: assignee.department,
      source_task_id: null,
      created_at: nowIso,
      due_at: null,
      seen_at: null,
      started_at: null,
      completed_at: null,
      updated_at: nowIso,
    };

    persistTasks([newTask, ...tasks]);
    recordActivity({
      task_id: newTask.id,
      task_title: newTask.title,
      department: selectedDept,
      actor_name: currentActorName,
      action: 'created',
      details: `Швидке додавання → ${assignee.full_name}`,
    });
    setQuickTitle('');
    showToast('Задачу додано у «Виконати»');
  };

  const handleMoveTask = (taskId: string, newStatus: KanbanTaskStatus) => {
    const nowIso = new Date().toISOString();
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === newStatus) return;

    const updated = tasks.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        status: newStatus,
        seen_at: t.seen_at || nowIso,
        started_at:
          newStatus === 'in_progress'
            ? t.started_at || nowIso
            : newStatus === 'todo'
              ? null
              : t.started_at,
        completed_at: newStatus === 'done' ? nowIso : null,
        updated_at: nowIso,
      };
    });

    persistTasks(updated);
    const colLabel = KANBAN_COLUMNS.find((c) => c.id === newStatus)?.title || newStatus;
    recordActivity({
      task_id: target.id,
      task_title: target.title,
      department: target.department,
      actor_name: currentActorName,
      action: 'moved',
      details: `Переміщено у «${colLabel}»`,
    });
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDrop = (e: React.DragEvent, colId: KanbanTaskStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) handleMoveTask(taskId, colId);
  };

  const handleSaveTaskModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const nowIso = new Date().toISOString();
    const assignee =
      KANBAN_DIRECTORY.find((u) => u.id === formAssigneeId) || KANBAN_DIRECTORY[0];

    let crmLink: CrmKanbanLink | undefined =
      taskModal?.mode === 'edit' ? taskModal.task?.crmLink : undefined;

    if (formLinkedOrderId) {
      const ord = orders.find((o) => String(o.id) === formLinkedOrderId);
      if (ord) {
        crmLink = {
          type: 'job_ticket',
          orderId: ord.id,
          label: `Наряд №${ord.id} · ${ord.name}`,
          clientName: ord.name,
          quantity: ord.quantity,
          specSummary: `${ord.format || '—'} · ${ord.paperName || ord.paperType || '—'} · ${ord.quantity} шт`,
          targetTab: 'production',
        };
      }
    } else if (formLinkedOrderId === '') {
      crmLink = undefined;
    }

    if (taskModal?.mode === 'edit' && taskModal.task) {
      const updated = tasks.map((t) =>
        t.id === taskModal.task!.id
          ? {
              ...t,
              title: formTitle.trim(),
              description: formDesc.trim(),
              department: formDept,
              assigned_to: assignee.id,
              assignee_name: assignee.full_name,
              assignee_department: assignee.department,
              priority: formPriority,
              due_at: formDueAt ? new Date(formDueAt).toISOString() : null,
              crmLink,
              updated_at: nowIso,
            }
          : t
      );
      persistTasks(updated);
      recordActivity({
        task_id: taskModal.task.id,
        task_title: formTitle.trim(),
        department: formDept,
        actor_name: currentActorName,
        action: 'updated',
        details: `Оновлено задачу (${assignee.full_name})`,
      });
      showToast('Зміни збережено');
    } else {
      const newTask: CrmKanbanTask = {
        id: `kb-crm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: formTitle.trim(),
        description: formDesc.trim(),
        department: formDept,
        status: 'todo',
        priority: formPriority,
        created_by: currentActorId,
        creator_name: currentActorName,
        creator_department: 'managers',
        assigned_to: assignee.id,
        assignee_name: assignee.full_name,
        assignee_department: assignee.department,
        source_task_id: null,
        created_at: nowIso,
        due_at: formDueAt ? new Date(formDueAt).toISOString() : null,
        seen_at: null,
        started_at: null,
        completed_at: null,
        updated_at: nowIso,
        crmLink,
      };
      persistTasks([newTask, ...tasks]);
      recordActivity({
        task_id: newTask.id,
        task_title: newTask.title,
        department: formDept,
        actor_name: currentActorName,
        action: 'created',
        details: `Призначено: ${assignee.full_name}`,
      });
      setSelectedDept(formDept);
      showToast('Задачу створено');
    }
    setTaskModal(null);
  };

  const handleTransferTask = () => {
    if (!taskModal?.task) return;
    const src = taskModal.task;
    const nowIso = new Date().toISOString();
    const targetUser =
      KANBAN_DIRECTORY.find((u) => u.id === transferAssigneeId) ||
      KANBAN_DIRECTORY.find((u) => u.department === transferDept) ||
      KANBAN_DIRECTORY[0];

    const handoffTask: CrmKanbanTask = {
      id: `kb-crm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: src.title,
      description: transferNote.trim()
        ? `${transferNote.trim()}\n\n— Передано з «${KANBAN_DEPARTMENT_MAP[src.department].name}»: ${src.description}`
        : src.description,
      department: transferDept,
      status: 'todo',
      priority: src.priority,
      created_by: currentActorId,
      creator_name: currentActorName,
      creator_department: src.department,
      assigned_to: targetUser.id,
      assignee_name: targetUser.full_name,
      assignee_department: targetUser.department,
      source_task_id: src.id,
      created_at: nowIso,
      due_at: src.due_at,
      seen_at: null,
      started_at: null,
      completed_at: null,
      updated_at: nowIso,
      crmLink: src.crmLink,
    };

    persistTasks([handoffTask, ...tasks]);
    recordActivity({
      task_id: handoffTask.id,
      task_title: handoffTask.title,
      department: transferDept,
      actor_name: currentActorName,
      action: 'transferred',
      details: `Передано у «${KANBAN_DEPARTMENT_MAP[transferDept].name}» → ${targetUser.full_name}`,
    });
    setTaskModal(null);
    setSelectedDept(transferDept);
    showToast(`Передано у відділ «${KANBAN_DEPARTMENT_MAP[transferDept].name}»`);
  };

  const handleDeleteTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    persistTasks(tasks.filter((t) => t.id !== taskId));
    recordActivity({
      task_id: target.id,
      task_title: target.title,
      department: target.department,
      actor_name: currentActorName,
      action: 'deleted',
      details: 'Задачу видалено',
    });
    setTaskModal(null);
    showToast('Задачу видалено');
  };

  const handleSaveMorningPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = morningText
      .split('\n')
      .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const nowIso = new Date().toISOString();
    const assignee =
      KANBAN_DIRECTORY.find(
        (u) => u.department === selectedDept || u.secondary_department === selectedDept
      ) || KANBAN_DIRECTORY[0];

    const created: CrmKanbanTask[] = lines.map((line, i) => ({
      id: `kb-crm-${Date.now()}-${i}`,
      title: line,
      description: 'Ранковий план на день',
      department: selectedDept,
      status: 'todo',
      priority: 'normal',
      created_by: currentActorId,
      creator_name: currentActorName,
      creator_department: 'managers',
      assigned_to: assignee.id,
      assignee_name: assignee.full_name,
      assignee_department: assignee.department,
      source_task_id: null,
      created_at: nowIso,
      due_at: null,
      seen_at: null,
      started_at: null,
      completed_at: null,
      updated_at: nowIso,
    }));

    persistTasks([...created, ...tasks]);
    recordActivity({
      task_id: created[0].id,
      task_title: `План на день (${created.length} задач)`,
      department: selectedDept,
      actor_name: currentActorName,
      action: 'created',
      details: `Додано ${created.length} задач у «${KANBAN_DEPARTMENT_MAP[selectedDept].name}»`,
    });
    setMorningText('');
    setShowMorningModal(false);
    showToast(`Додано ${created.length} задач у «Виконати»`);
  };

  const activeDeptInfo = KANBAN_DEPARTMENT_MAP[selectedDept];

  const deptUsersForForm = useMemo(() => {
    const primary = KANBAN_DIRECTORY.filter(
      (u) => u.department === formDept || u.secondary_department === formDept
    );
    const others = KANBAN_DIRECTORY.filter(
      (u) => u.department !== formDept && u.secondary_department !== formDept
    );
    return { primary, others };
  }, [formDept]);

  return (
    <div className={`crm-kanban-root flex flex-col pb-12 ${largeMode ? 'kb-large-mode' : ''}`}>
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[1200] px-4 py-2.5 rounded-full bg-zinc-900 text-white text-xs font-medium shadow-xl">
          {toast}
        </div>
      )}

      {/* Sticky Frosted Glass Header (identical to Kanban_desktop) */}
      <header className="sticky top-0 z-30 kb-glass-bar">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-base text-zinc-900 tracking-tight truncate">
                {viewMode === 'sent' ? 'Від мене' : activeDeptInfo?.name ?? 'Канбан'}
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-900/8 text-zinc-600">
                CRM · окрема база
              </span>
            </div>
            <div className="text-[11px] text-zinc-500 truncate">{currentActorName}</div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowMorningModal(true)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-500/25 text-amber-900 text-xs font-medium transition shrink-0"
              title="Внести список задач на день (кілька задач)"
            >
              <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>План на день</span>
            </button>

            <button
              type="button"
              onClick={() => setTaskModal({ mode: 'create' })}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition shadow-sm shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Створити задачу</span>
            </button>

            <button
              type="button"
              onClick={() => setShowActivityLog(true)}
              className="p-1.5 sm:p-2 rounded-full text-zinc-600 hover:bg-white/70 transition shrink-0"
              title="Журнал активності"
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowAnalytics(true)}
              className="p-1.5 sm:p-2 rounded-full text-zinc-700 hover:bg-white/70 transition shrink-0"
              title="Статистика команди"
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleLargeMode}
              className={`p-1.5 sm:p-2 rounded-full transition shrink-0 ${
                largeMode
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-600 hover:bg-white/70'
              }`}
              title="Великий режим (збільшений шрифт і кнопки)"
            >
              <Type className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Department Switcher + «Від мене» */}
        <div className="border-t border-white/50">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto kb-no-scrollbar">
            {KANBAN_DEPARTMENTS.map((dept) => {
              const active = viewMode === 'board' && selectedDept === dept.id;
              const count = deptCounts[dept.id] || 0;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => {
                    setSelectedDept(dept.id);
                    setViewMode('board');
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition ${
                    active
                      ? 'bg-zinc-900 text-white shadow-sm'
                      : 'bg-white/60 text-zinc-700 hover:bg-white/85 border border-white/80'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: dept.color }}
                  />
                  <span>{dept.name}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 rounded-full ${
                        active ? 'bg-white/20 text-white' : 'bg-zinc-900/10 text-zinc-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setViewMode('sent')}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition ${
                viewMode === 'sent'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-blue-50/80 text-blue-800 hover:bg-blue-100/80 border border-blue-200/70'
              }`}
              title="Задачі, які ви призначили іншим працівникам"
            >
              <Send className="w-3 h-3 shrink-0" />
              <span>Від мене</span>
              {sentActiveCount > 0 && (
                <span
                  className={`text-[10px] font-semibold px-1.5 rounded-full ${
                    viewMode === 'sent'
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-600/15 text-blue-800'
                  }`}
                >
                  {sentActiveCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Inline Quick-Add + Compact Filter Row */}
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 pt-3.5 pb-2 space-y-2.5">
        {viewMode === 'board' && (
          <form
            onSubmit={handleQuickAdd}
            className="kb-glass-surface rounded-2xl p-1.5 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                isListening ? 'Слухаю... Говоріть зараз' : '+ 1 задача у відділ...'
              }
              className="flex-1 bg-transparent px-3 py-2 text-sm sm:text-[15px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={toggleVoice}
              title="Надиктувати задачу голосом"
              className={`p-2.5 rounded-xl transition shrink-0 ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-white/75 hover:bg-white text-zinc-600'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              title="Додати у «Виконати»"
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1 transition disabled:opacity-35 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Додати</span>
            </button>
          </form>
        )}

        {/* Filter Chips */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === 'today' ? 'all' : 'today')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                dateFilter === 'today'
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white/60 text-zinc-600 hover:bg-white/85 border border-white/80'
              }`}
            >
              {dateFilter === 'today' ? 'Сьогодні' : 'Усі дні'}
            </button>

            {viewMode === 'board' && (
              <>
                <button
                  type="button"
                  onClick={() => setOnlyMine((v) => !v)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                    onlyMine
                      ? 'bg-zinc-900 text-white'
                      : 'bg-white/60 text-zinc-600 hover:bg-white/85 border border-white/80'
                  }`}
                >
                  Тільки мої
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyLinked((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition ${
                    onlyLinked
                      ? 'bg-zinc-900 text-white'
                      : 'bg-white/60 text-zinc-700 hover:bg-white/85 border border-white/80'
                  }`}
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span>З нарядів CRM</span>
                </button>

                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/60 text-zinc-700 border border-white/80"
                  title="Кількість працівників у відділі"
                >
                  <Users className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{deptStaffCount}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {showSearch ? (
              <div className="flex items-center bg-white/85 border border-white rounded-full px-2.5 py-1">
                <Search className="w-3.5 h-3.5 text-zinc-400 mr-1.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Пошук..."
                  autoFocus
                  className="w-28 sm:w-44 bg-transparent text-xs text-zinc-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setShowSearch(false);
                  }}
                  className="text-zinc-400 hover:text-zinc-700 ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSearch(true)}
                className="p-1.5 rounded-full bg-white/60 hover:bg-white/85 border border-white/80 text-zinc-600 transition"
                title="Пошук"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTasks(loadCrmKanbanTasks());
                showToast('Дошку оновлено');
              }}
              title="Оновити"
              className="p-1.5 rounded-full bg-white/60 hover:bg-white/85 border border-white/80 text-zinc-600 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Glass Column Switcher */}
      {viewMode === 'board' && (
        <div className="lg:hidden px-3 py-1.5">
          <div className="grid grid-cols-3 gap-1 kb-glass-surface p-1 rounded-2xl">
            {KANBAN_COLUMNS.map((col) => {
              const active = mobileColumn === col.id;
              const count = tasksByStatus[col.id].length;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setMobileColumn(col.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                    active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${col.dotColor}`} />
                  <span className="truncate">{col.title}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 rounded-full ${
                      active ? 'bg-zinc-100 text-zinc-700' : 'bg-zinc-900/10 text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Board Area */}
      <main className="max-w-7xl w-full mx-auto px-3 sm:px-6 flex-1">
        {viewMode === 'sent' ? (
          <div className="max-w-3xl mx-auto pt-2 space-y-3">
            {sentTasks.length === 0 ? (
              <div className="kb-glass-surface rounded-2xl p-8 text-center text-sm text-zinc-400">
                Ви ще не призначали задач іншим працівникам.
              </div>
            ) : (
              sentTasks.map((task) => {
                const dept = KANBAN_DEPARTMENT_MAP[task.department];
                const statusBadge =
                  task.status === 'done'
                    ? { label: 'Готово', cls: 'bg-emerald-600 text-white' }
                    : task.status === 'in_progress'
                      ? { label: 'В роботі', cls: 'bg-sky-600 text-white' }
                      : { label: 'Виконати', cls: 'bg-zinc-800 text-white' };

                return (
                  <div
                    key={task.id}
                    onClick={() => setTaskModal({ mode: 'edit', task })}
                    className={`kb-glass-card rounded-2xl p-4 cursor-pointer space-y-2.5 transition ${
                      task.priority === 'urgent' ? 'ring-1 ring-rose-400/70' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-xl ${statusBadge.cls}`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
                          {statusBadge.label}
                        </span>
                        {task.priority === 'urgent' && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-xl bg-rose-600 text-white">
                            <Flame className="w-3.5 h-3.5 fill-current" />
                            ТЕРМІНОВО
                          </span>
                        )}
                        {dept && (
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-xl ${dept.badgeBg} ${dept.badgeText}`}
                          >
                            {dept.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                        <span
                          className={`inline-flex items-center gap-0.5 ${
                            task.seen_at || task.status !== 'todo'
                              ? 'text-sky-600 font-medium'
                              : 'text-zinc-400'
                          }`}
                        >
                          {task.seen_at || task.status !== 'todo' ? (
                            <CheckCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTimeShort(task.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="text-[15px] font-semibold text-zinc-900">{task.title}</div>
                    {task.description && (
                      <p className="text-xs text-zinc-500 line-clamp-2">{task.description}</p>
                    )}

                    <div className="pt-2 border-t border-zinc-900/5 flex items-center justify-between gap-2 flex-wrap text-xs">
                      <div className="flex items-center gap-2 flex-wrap text-zinc-600">
                        <span>
                          Кому: <strong className="text-zinc-900">{task.assignee_name}</strong>
                        </span>
                        {task.due_at && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-indigo-700 bg-indigo-500/10 px-2 py-0.5 rounded-full">
                            <CalendarClock className="w-3 h-3" />
                            До {formatTimeShort(task.due_at)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTaskModal({ mode: 'edit', task });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-zinc-200/80 text-xs font-medium text-zinc-700 transition"
                      >
                        <Pencil className="w-3 h-3" />
                        Змінити
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <>
            {/* Mobile Single Column */}
            <div className="lg:hidden space-y-3 pt-2">
              {tasksByStatus[mobileColumn].length === 0 ? (
                <div className="kb-glass-surface rounded-2xl p-8 text-center text-sm text-zinc-400">
                  У колонці «{KANBAN_COLUMNS.find((c) => c.id === mobileColumn)?.title}» поки
                  порожньо
                </div>
              ) : (
                tasksByStatus[mobileColumn].map((task) => (
                  <CrmKanbanCard
                    key={task.id}
                    task={task}
                    currentUserId={currentActorId}
                    onMove={handleMoveTask}
                    onOpen={(t) => setTaskModal({ mode: 'edit', task: t })}
                    onNavigateTab={onNavigateTab}
                  />
                ))
              )}
            </div>

            {/* Desktop 3-Column Glass Board */}
            <div className="hidden lg:grid lg:grid-cols-3 gap-4 pt-2 items-start">
              {KANBAN_COLUMNS.map((col) => {
                const colTasks = tasksByStatus[col.id];
                const isOver = dragOverCol === col.id;
                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCol(col.id);
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => handleDrop(e, col.id)}
                    className={`kb-glass-surface rounded-3xl transition min-h-[62vh] flex flex-col ${
                      isOver ? 'ring-2 ring-zinc-900/25 bg-white/75' : ''
                    }`}
                  >
                    <div className="px-4 py-3.5 flex items-center justify-between border-b border-white/60">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${col.dotColor}`} />
                        <h2 className="font-semibold text-sm text-zinc-800">{col.title}</h2>
                      </div>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/80 text-zinc-600">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="p-3 space-y-3 flex-1">
                      {colTasks.length === 0 ? (
                        <div className="p-6 text-center text-xs text-zinc-400 border border-dashed border-zinc-300/70 rounded-2xl">
                          Перетягніть задачу сюди
                        </div>
                      ) : (
                        colTasks.map((task) => (
                          <CrmKanbanCard
                            key={task.id}
                            task={task}
                            currentUserId={currentActorId}
                            onMove={handleMoveTask}
                            onOpen={(t) => setTaskModal({ mode: 'edit', task: t })}
                            onNavigateTab={onNavigateTab}
                            onDragStart={handleDragStart}
                          />
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Task Create / Edit / Handoff Modal */}
      {taskModal && (
        <div
          className="fixed inset-0 z-[1100] bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTaskModal(null)}
        >
          <div
            className="kb-glass-modal w-full max-w-lg rounded-3xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-zinc-900">
                {taskModal.mode === 'create' ? 'Нова задача' : 'Редагування задачі'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="p-1.5 rounded-full hover:bg-zinc-900/5 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskModal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">
                  Назва задачі *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Наприклад: Зробити спуск для накладу 3 000 шт..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">
                  Опис / коментар
                </label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Параметри, папір, терміни, зауваження..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Відділ</label>
                  <select
                    value={formDept}
                    onChange={(e) => {
                      const d = e.target.value as KanbanDepartmentId;
                      setFormDept(d);
                      const first = KANBAN_DIRECTORY.find(
                        (u) => u.department === d || u.secondary_department === d
                      );
                      if (first) setFormAssigneeId(first.id);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white/85 border border-zinc-200 text-sm text-zinc-900"
                  >
                    {KANBAN_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">
                    Виконавець
                  </label>
                  <select
                    value={formAssigneeId}
                    onChange={(e) => setFormAssigneeId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white/85 border border-zinc-200 text-sm text-zinc-900"
                  >
                    <optgroup label={`Відділ «${KANBAN_DEPARTMENT_MAP[formDept].name}»`}>
                      {deptUsersForForm.primary.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.position})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Інші працівники">
                      {deptUsersForForm.others.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} · {KANBAN_DEPARTMENT_MAP[u.department].shortName}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* CRM Order / Job Ticket Link */}
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">
                  Прив&apos;язка до замовлення / наряду CRM
                </label>
                <select
                  value={formLinkedOrderId}
                  onChange={(e) => setFormLinkedOrderId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/85 border border-zinc-200 text-sm text-zinc-900"
                >
                  <option value="">Без прив&apos;язки</option>
                  {orders.map((ord) => (
                    <option key={ord.id} value={String(ord.id)}>
                      Наряд №{ord.id} — {ord.name} ({ord.quantity} шт)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">
                    Пріоритет
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFormPriority('normal')}
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${
                        formPriority === 'normal'
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white/80 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      Звичайна
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormPriority('urgent')}
                      className={`py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1 transition ${
                        formPriority === 'urgent'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white/80 text-rose-700 border-rose-200'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      ТЕРМІНОВО
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">
                    Дедлайн (необов&apos;язково)
                  </label>
                  <input
                    type="datetime-local"
                    value={formDueAt}
                    onChange={(e) => setFormDueAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/85 border border-zinc-200 text-xs text-zinc-900"
                  />
                </div>
              </div>

              {/* Handoff / Transfer to another department */}
              {taskModal.mode === 'edit' && taskModal.task && (
                <div className="pt-2 border-t border-zinc-200/70">
                  {!showTransferBox ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowTransferBox(true);
                        const nextDept =
                          taskModal.task!.department === 'design' ? 'production' : 'logistics';
                        setTransferDept(nextDept);
                        const first =
                          KANBAN_DIRECTORY.find((u) => u.department === nextDept) ||
                          KANBAN_DIRECTORY[0];
                        setTransferAssigneeId(first.id);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Передати задачу іншому відділу (ланцюжок виробництва)
                    </button>
                  ) : (
                    <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/70 space-y-2.5">
                      <div className="text-xs font-bold text-blue-900">
                        Передати в інший відділ
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={transferDept}
                          onChange={(e) => {
                            const d = e.target.value as KanbanDepartmentId;
                            setTransferDept(d);
                            const first = KANBAN_DIRECTORY.find(
                              (u) => u.department === d || u.secondary_department === d
                            );
                            if (first) setTransferAssigneeId(first.id);
                          }}
                          className="px-2.5 py-2 rounded-xl bg-white border border-blue-200 text-xs"
                        >
                          {KANBAN_DEPARTMENTS.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={transferAssigneeId}
                          onChange={(e) => setTransferAssigneeId(e.target.value)}
                          className="px-2.5 py-2 rounded-xl bg-white border border-blue-200 text-xs"
                        >
                          {KANBAN_DIRECTORY.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        type="text"
                        value={transferNote}
                        onChange={(e) => setTransferNote(e.target.value)}
                        placeholder="Коментар при передачі..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowTransferBox(false)}
                          className="px-3 py-1.5 rounded-lg text-xs text-zinc-600 bg-white border border-zinc-200"
                        >
                          Скасувати
                        </button>
                        <button
                          type="button"
                          onClick={handleTransferTask}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
                        >
                          Передати
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-zinc-200/70">
                {taskModal.mode === 'edit' && taskModal.task ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(taskModal.task!.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Видалити
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskModal(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 bg-white/80 border border-zinc-200"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 shadow-sm"
                  >
                    {taskModal.mode === 'create' ? 'Створити' : 'Зберегти'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Morning Plan Modal */}
      {showMorningModal && (
        <div
          className="fixed inset-0 z-[1100] bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowMorningModal(false)}
        >
          <div
            className="kb-glass-modal w-full max-w-md rounded-3xl p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sun className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-zinc-900">
                  План на день · {activeDeptInfo.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMorningModal(false)}
                className="p-1.5 rounded-full hover:bg-zinc-900/5 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 mb-3">
              Впишіть кожну задачу з нового рядка — вони миттєво з&apos;являться у колонці «Виконати».
            </p>
            <form onSubmit={handleSaveMorningPlan} className="space-y-3">
              <textarea
                rows={6}
                autoFocus
                value={morningText}
                onChange={(e) => setMorningText(e.target.value)}
                placeholder={'1. Перевірити макети від клієнта\n2. Вивести пластини під Performa\n3. Узгодити відвантаження'}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white/90 border border-zinc-200 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMorningModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 bg-white border border-zinc-200"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={!morningText.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40"
                >
                  Додати у план
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Log Modal */}
      {showActivityLog && (
        <div
          className="fixed inset-0 z-[1100] bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowActivityLog(false)}
        >
          <div
            className="kb-glass-modal w-full max-w-lg rounded-3xl p-5 sm:p-6 max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-zinc-900">Журнал активності</h3>
              <button
                type="button"
                onClick={() => setShowActivityLog(false)}
                className="p-1.5 rounded-full hover:bg-zinc-900/5 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {activities.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Поки немає записів активності.
                </div>
              ) : (
                activities.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-2xl bg-white/80 border border-zinc-200/70 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900 truncate">{a.task_title}</span>
                      <span className="text-[10px] text-zinc-400 shrink-0">
                        {formatTimeShort(a.created_at)}
                      </span>
                    </div>
                    <div className="text-zinc-600">{a.details}</div>
                    <div className="text-[10px] text-zinc-400">
                      {a.actor_name} · {KANBAN_DEPARTMENT_MAP[a.department]?.name}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Analytics Modal */}
      {showAnalytics && (
        <div
          className="fixed inset-0 z-[1100] bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAnalytics(false)}
        >
          <div
            className="kb-glass-modal w-full max-w-2xl rounded-3xl p-5 sm:p-6 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-zinc-900">Статистика Канбану по відділах</h3>
              <button
                type="button"
                onClick={() => setShowAnalytics(false)}
                className="p-1.5 rounded-full hover:bg-zinc-900/5 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
              <div className="p-3 rounded-2xl bg-white/80 border border-zinc-200/70">
                <div className="text-[11px] text-zinc-500">Усього задач</div>
                <div className="text-xl font-bold text-zinc-900">{tasks.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 border border-zinc-200/70">
                <div className="text-[11px] text-zinc-500">В роботі</div>
                <div className="text-xl font-bold text-sky-700">
                  {tasks.filter((t) => t.status === 'in_progress').length}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 border border-zinc-200/70">
                <div className="text-[11px] text-zinc-500">Готово</div>
                <div className="text-xl font-bold text-emerald-700">
                  {tasks.filter((t) => t.status === 'done').length}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 border border-zinc-200/70">
                <div className="text-[11px] text-zinc-500">З нарядів CRM</div>
                <div className="text-xl font-bold text-zinc-900">
                  {tasks.filter((t) => Boolean(t.crmLink)).length}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {KANBAN_DEPARTMENTS.map((dept) => {
                const dt = tasks.filter((t) => t.department === dept.id);
                const todo = dt.filter((t) => t.status === 'todo').length;
                const prog = dt.filter((t) => t.status === 'in_progress').length;
                const done = dt.filter((t) => t.status === 'done').length;
                return (
                  <div
                    key={dept.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/80 border border-zinc-200/70 text-xs"
                  >
                    <div className="flex items-center gap-2 font-semibold text-zinc-800">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: dept.color }}
                      />
                      {dept.name}
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-zinc-600">Черга: {todo}</span>
                      <span className="text-sky-700 font-semibold">В роботі: {prog}</span>
                      <span className="text-emerald-700 font-semibold">Готово: {done}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
