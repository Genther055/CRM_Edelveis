import { STAFF_ROSTER, type StaffMemberRecord } from '../data/staffRoster';

export type KanbanDepartmentId =
  | 'design'
  | 'managers'
  | 'logistics'
  | 'technologist'
  | 'production'
  | 'roll-label'
  | 'accounting'
  | 'warehouse';

export interface KanbanDepartment {
  id: KanbanDepartmentId;
  name: string;
  shortName: string;
  color: string;
  badgeBg: string;
  badgeText: string;
}

export const KANBAN_DEPARTMENTS: KanbanDepartment[] = [
  { id: 'design', name: 'Дизайн', shortName: 'Дизайн', color: '#8b5cf6', badgeBg: 'bg-violet-100', badgeText: 'text-violet-800' },
  { id: 'managers', name: 'Менеджери', shortName: 'Менеджери', color: '#2563eb', badgeBg: 'bg-blue-100', badgeText: 'text-blue-800' },
  { id: 'logistics', name: 'Логістика', shortName: 'Логістика', color: '#0891b2', badgeBg: 'bg-cyan-100', badgeText: 'text-cyan-800' },
  { id: 'technologist', name: 'Технолог', shortName: 'Технолог', color: '#d97706', badgeBg: 'bg-amber-100', badgeText: 'text-amber-800' },
  { id: 'production', name: 'Виробництво', shortName: 'Виробництво', color: '#059669', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-800' },
  { id: 'roll-label', name: 'Рулонна етикетка', shortName: 'Рулонна етик.', color: '#e11d48', badgeBg: 'bg-rose-100', badgeText: 'text-rose-800' },
  { id: 'accounting', name: 'Бухгалтерія', shortName: 'Бухгалтерія', color: '#475569', badgeBg: 'bg-slate-200', badgeText: 'text-slate-800' },
  { id: 'warehouse', name: 'Склад', shortName: 'Склад', color: '#ea580c', badgeBg: 'bg-orange-100', badgeText: 'text-orange-800' },
];

export const KANBAN_DEPARTMENT_MAP: Record<KanbanDepartmentId, KanbanDepartment> =
  KANBAN_DEPARTMENTS.reduce((acc, d) => {
    acc[d.id] = d;
    return acc;
  }, {} as Record<KanbanDepartmentId, KanbanDepartment>);

export type KanbanTaskStatus = 'todo' | 'in_progress' | 'done';
export type KanbanTaskPriority = 'normal' | 'urgent';

export interface KanbanColumnDef {
  id: KanbanTaskStatus;
  title: string;
  dotColor: string;
}

export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { id: 'todo', title: 'Виконати', dotColor: 'bg-slate-500' },
  { id: 'in_progress', title: 'В роботі', dotColor: 'bg-blue-500' },
  { id: 'done', title: 'Готово', dotColor: 'bg-emerald-500' },
];

export interface KanbanDirectoryUser {
  id: string;
  full_name: string;
  position: string;
  department: KanbanDepartmentId;
  secondary_department: KanbanDepartmentId | null;
}

export interface CrmKanbanLink {
  type: 'order' | 'job_ticket' | 'calculation';
  orderId?: string | number;
  label: string;
  clientName?: string;
  quantity?: number;
  specSummary?: string;
  targetTab: 'production' | 'deals' | 'calculator' | 'designer';
}

export interface CrmKanbanTask {
  id: string;
  title: string;
  description: string;
  department: KanbanDepartmentId;
  status: KanbanTaskStatus;
  priority: KanbanTaskPriority;
  created_by: string;
  creator_name: string;
  creator_department: KanbanDepartmentId;
  assigned_to: string;
  assignee_name: string;
  assignee_department: KanbanDepartmentId;
  source_task_id: string | null;
  created_at: string;
  due_at?: string | null;
  seen_at?: string | null;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string;
  crmLink?: CrmKanbanLink;
}

export interface CrmKanbanActivity {
  id: string;
  task_id: string;
  task_title: string;
  department: KanbanDepartmentId;
  actor_name: string;
  action: 'created' | 'moved' | 'updated' | 'transferred' | 'deleted';
  details: string;
  created_at: string;
}

function mapStaffToKanbanDept(member: StaffMemberRecord): {
  department: KanbanDepartmentId;
  secondary_department: KanbanDepartmentId | null;
} {
  let department: KanbanDepartmentId = 'production';
  let secondary: KanbanDepartmentId | null = null;

  if (member.department === 'Дизайн') {
    department = 'design';
  } else if (member.department === 'Менеджери та юрист') {
    department = 'managers';
  } else if (member.department === 'Технологи') {
    department = 'technologist';
  } else if (member.department === 'Бухгалтерія') {
    department = 'accounting';
  } else if (member.department === 'Склад і логістика') {
    if (member.position.toLowerCase().includes('водій')) {
      department = 'logistics';
      secondary = 'warehouse';
    } else {
      department = 'warehouse';
      secondary = 'logistics';
    }
  } else if (member.department === 'Виробництво (друк / різка / рулонка)') {
    if (member.extraDepartment === 'рулонка') {
      department = 'roll-label';
      secondary = 'production';
    } else {
      department = 'production';
    }
  } else if (member.department === 'Палітурниця') {
    department = 'production';
  }

  if (member.extraDepartment === 'рулонка' && department !== 'roll-label') {
    secondary = 'roll-label';
  } else if (member.extraDepartment === 'логістика' && department !== 'logistics') {
    secondary = 'logistics';
  }

  return { department, secondary_department: secondary };
}

export const KANBAN_DIRECTORY: KanbanDirectoryUser[] = [
  {
    id: 'admin',
    full_name: 'Адміністратор',
    position: 'Керівництво',
    department: 'managers',
    secondary_department: 'production',
  },
  ...STAFF_ROSTER.map((m) => {
    const mapped = mapStaffToKanbanDept(m);
    return {
      id: m.id,
      full_name: m.fullName,
      position: m.position,
      department: mapped.department,
      secondary_department: mapped.secondary_department,
    };
  }),
];

export const CRM_KANBAN_TASKS_KEY = 'crm_isolated_kanban_tasks_v1';
export const CRM_KANBAN_ACTIVITY_KEY = 'crm_isolated_kanban_activity_v1';
export const CRM_KANBAN_EVENT = 'crm-kanban-updated';

function createInitialSeedTasks(): CrmKanbanTask[] {
  const now = Date.now();
  const isoAgo = (mins: number) => new Date(now - mins * 60_000).toISOString();
  const isoAhead = (hours: number) => new Date(now + hours * 3600_000).toISOString();

  return [
    {
      id: 'kb-crm-1',
      title: 'Підготувати спуск та перевірити вильоти для меню кафе «Капучино»',
      description: 'Крейдований 300 г/м², 4+4, А4, перевірити 2 мм під обрізку перед передачею на друк.',
      department: 'design',
      status: 'in_progress',
      priority: 'urgent',
      created_by: 'admin',
      creator_name: 'Адміністратор',
      creator_department: 'managers',
      assigned_to: 'emp-01',
      assignee_name: 'Бабій Владислав',
      assignee_department: 'design',
      source_task_id: null,
      created_at: isoAgo(95),
      due_at: isoAhead(3),
      seen_at: isoAgo(80),
      started_at: isoAgo(72),
      completed_at: null,
      updated_at: isoAgo(72),
      crmLink: {
        type: 'job_ticket',
        orderId: 8,
        label: 'Наряд №8 · Меню «Капучино»',
        clientName: 'Кафе «Капучино»',
        quantity: 50,
        specSummary: 'А4 · Крейдований 300г · 4+4',
        targetTab: 'production',
      },
    },
    {
      id: 'kb-crm-2',
      title: 'Прорахувати тираж 5 000 шт рулонної етикетки Fresh Cotton 240×150',
      description: 'Перевірити розкладку 330 мм (2 струмки × 4 ряди), узгодити запас +5% та відправити КП клієнту.',
      department: 'roll-label',
      status: 'todo',
      priority: 'normal',
      created_by: 'emp-08',
      creator_name: 'Пилипенко Ярослава',
      creator_department: 'managers',
      assigned_to: 'emp-19',
      assignee_name: 'Шиндирук В.Д.',
      assignee_department: 'roll-label',
      source_task_id: null,
      created_at: isoAgo(40),
      due_at: isoAhead(5),
      seen_at: null,
      started_at: null,
      completed_at: null,
      updated_at: isoAgo(40),
      crmLink: {
        type: 'calculation',
        label: 'Прорахунок · Рулонна етикетка',
        quantity: 5000,
        specSummary: '240×150 мм · Полотно 330 мм',
        targetTab: 'calculator',
      },
    },
    {
      id: 'kb-crm-3',
      title: 'Порізка аркушів А1 у формат В2 (700×500) під наклад Performa',
      description: 'Видати зі складу крейдований 150 г/м² з урахуванням приладки 150 арк., передати на дільницю друку.',
      department: 'production',
      status: 'todo',
      priority: 'normal',
      created_by: 'emp-13',
      creator_name: 'Іванюк Вадим Олександрович',
      creator_department: 'technologist',
      assigned_to: 'emp-27',
      assignee_name: 'Маркович Олександр Михайлович',
      assignee_department: 'production',
      source_task_id: null,
      created_at: isoAgo(55),
      due_at: isoAhead(4),
      seen_at: isoAgo(30),
      started_at: null,
      completed_at: null,
      updated_at: isoAgo(30),
      crmLink: {
        type: 'job_ticket',
        label: 'Наряд · Перформа 5 фарб',
        specSummary: 'Порізка А1 → 700×500 мм',
        targetTab: 'production',
      },
    },
  ];
}

export function loadCrmKanbanTasks(): CrmKanbanTask[] {
  try {
    const raw = localStorage.getItem(CRM_KANBAN_TASKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const seed = createInitialSeedTasks();
  saveCrmKanbanTasks(seed);
  return seed;
}

export function saveCrmKanbanTasks(tasks: CrmKanbanTask[]): void {
  try {
    localStorage.setItem(CRM_KANBAN_TASKS_KEY, JSON.stringify(tasks));
    window.dispatchEvent(new CustomEvent(CRM_KANBAN_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function loadCrmKanbanActivities(): CrmKanbanActivity[] {
  try {
    const raw = localStorage.getItem(CRM_KANBAN_ACTIVITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function appendCrmKanbanActivity(entry: Omit<CrmKanbanActivity, 'id' | 'created_at'>): void {
  const list = loadCrmKanbanActivities();
  const next: CrmKanbanActivity[] = [
    {
      ...entry,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    },
    ...list,
  ].slice(0, 200);
  try {
    localStorage.setItem(CRM_KANBAN_ACTIVITY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function pushOrderToCrmKanban(params: {
  title: string;
  description: string;
  department: KanbanDepartmentId;
  assigneeName?: string;
  priority?: KanbanTaskPriority;
  creatorName?: string;
  crmLink: CrmKanbanLink;
}): CrmKanbanTask {
  const tasks = loadCrmKanbanTasks();
  const nowIso = new Date().toISOString();

  const matchedAssignee =
    (params.assigneeName
      ? KANBAN_DIRECTORY.find((u) =>
          u.full_name.toLowerCase().includes(params.assigneeName!.toLowerCase())
        )
      : undefined) ||
    KANBAN_DIRECTORY.find(
      (u) => u.department === params.department || u.secondary_department === params.department
    ) ||
    KANBAN_DIRECTORY[0];

  const newTask: CrmKanbanTask = {
    id: `kb-crm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: params.title,
    description: params.description,
    department: params.department,
    status: 'todo',
    priority: params.priority || 'normal',
    created_by: 'admin',
    creator_name: params.creatorName || 'Адміністратор',
    creator_department: 'managers',
    assigned_to: matchedAssignee.id,
    assignee_name: matchedAssignee.full_name,
    assignee_department: matchedAssignee.department,
    source_task_id: null,
    created_at: nowIso,
    due_at: null,
    seen_at: null,
    started_at: null,
    completed_at: null,
    updated_at: nowIso,
    crmLink: params.crmLink,
  };

  saveCrmKanbanTasks([newTask, ...tasks]);
  appendCrmKanbanActivity({
    task_id: newTask.id,
    task_title: newTask.title,
    department: newTask.department,
    actor_name: newTask.creator_name,
    action: 'created',
    details: `Створено з CRM (${params.crmLink.label}) → ${matchedAssignee.full_name}`,
  });

  return newTask;
}

// Time formatting helpers (identical to Kanban_desktop)
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isTodayIso(iso: string): boolean {
  return isSameDay(new Date(iso), new Date());
}

export function formatTimeShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const time = d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  if (isSameDay(d, now)) return time;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) return `Вчора ${time}`;

  const date = d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
  return `${date} ${time}`;
}

export function formatDuration(startIso: string | null | undefined, endIso?: string | null): string {
  if (!startIso) return '';
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  const diffMin = Math.max(0, Math.round((end - start) / 60_000));
  if (diffMin < 1) return '< 1 хв';
  if (diffMin < 60) return `${diffMin} хв`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `${hours} год ${mins} хв` : `${hours} год`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} д ${remHours} год` : `${days} д`;
}
