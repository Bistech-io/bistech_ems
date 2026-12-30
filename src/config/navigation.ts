import type { LucideIcon } from 'lucide-react';
import {
  Building2,
  CalendarCheck,
  CheckSquare,
  Clock,
  Crown,
  IdCard,
  Laptop,
  LayoutGrid,
  Pin,
  ShieldCheck,
  UserCircle,
  Users,
  Workflow,
} from 'lucide-react';
import {
  isAuthorizedForRule,
  type PermissionKey,
  type RoleName,
  type ScopeLevel,
  type UserAuthContext,
} from '@/lib/auth/permissions';

export interface NavSubItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionKey;
  minScope?: ScopeLevel;
  allowedRoles?: RoleName[];
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string | number;
  hasDot?: boolean;
  permission?: PermissionKey;
  minScope?: ScopeLevel;
  allowedRoles?: RoleName[];
  children?: NavSubItem[];
  /** Other paths that belong to this entry, and so not to a shorter one such as /tasks. */
  alsoActiveOn?: string[];
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

/**
 * Active navigation items — strictly limited to implemented routes.
 * Add new entries here only when their corresponding page is implemented.
 */
export const NAVIGATION_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutGrid,
        permission: 'dashboard.read',
        minScope: 'own',
      },
      {
        id: 'board',
        label: 'Public Board',
        href: '/board',
        icon: Pin,
        permission: 'feedback.read',
        minScope: 'own',
      },
      {
        id: 'remote-workspace',
        label: 'Remote Workspace',
        href: '/remote-workspace',
        icon: Laptop,
        permission: 'dashboard.read',
        minScope: 'own',
      },
    ],
  },
  {
    id: 'attendance-zone',
    label: 'Attendance',
    items: [
      {
        id: 'attendance',
        label: 'Own Attendance',
        href: '/attendance',
        icon: Clock,
        permission: 'attendance.self',
        minScope: 'own',
        allowedRoles: ['hr_manager', 'dept_head', 'employee'],
      },
      {
        id: 'employee-attendance',
        label: 'Employee Attendance',
        href: '/attendance/employees',
        icon: CalendarCheck,
        permission: 'attendance.read',
        minScope: 'org',
        allowedRoles: ['super_admin', 'hr_manager'],
      },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      {
        id: 'tasks',
        label: 'Tasks',
        href: '/tasks',
        icon: CheckSquare,
      },
      {
        id: 'task-board',
        label: 'Task Board',
        href: '/tasks/board',
        icon: Workflow,
        permission: 'task.board.org',
        minScope: 'org',
        alsoActiveOn: ['/tasks/kanban', '/tasks/history'],
      },
      {
        id: 'my-team',
        label: 'My Team',
        href: '/team',
        icon: Users,
        permission: 'team.read',
        minScope: 'department',
        allowedRoles: ['dept_head'],
      },
      {
        id: 'employees',
        label: 'Employees',
        href: '/employees',
        icon: IdCard,
        permission: 'employee.read',
        minScope: 'org',
        allowedRoles: ['super_admin', 'hr_manager'],
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      {
        id: 'admin-organization',
        label: 'Organization',
        href: '/admin/organization',
        icon: Building2,
        permission: 'org.settings.manage',
        minScope: 'org',
        allowedRoles: ['super_admin', 'admin', 'hr_manager'],
      },
      {
        id: 'admin-leadership',
        label: 'HR & Dept Heads',
        href: '/admin/leadership',
        icon: Crown,
        permission: 'role.manage',
        minScope: 'org',
        allowedRoles: ['super_admin'],
      },
      {
        id: 'admin-access-control',
        label: 'Access Control',
        href: '/admin/access-control',
        icon: ShieldCheck,
        permission: 'role.manage',
        minScope: 'org',
        allowedRoles: ['super_admin'],
      },
    ],
  },
];

/**
 * Bottom utility navigation items pinned directly above the Sign Out button.
 */
export const ACCOUNT_NAV_ITEMS: NavItem[] = [
  {
    id: 'account-profile',
    label: 'My Profile',
    href: '/account/profile',
    icon: UserCircle,
  },
];

function isAuthorized(
  user: UserAuthContext | null | undefined,
  rule: { permission?: PermissionKey; minScope?: ScopeLevel; allowedRoles?: RoleName[] },
): boolean {
  return isAuthorizedForRule(user, rule);
}

/**
 * Returns only the navigation groups, items, and sub-items permitted for the authenticated user's RBAC context.
 */
export function getFilteredNavigation(user: UserAuthContext | null | undefined): NavGroup[] {
  return NAVIGATION_GROUPS.map((group) => {
    const visibleItems = group.items
      .filter((item) => isAuthorized(user, item))
      .map((item) => {
        if (!item.children) return item;
        const visibleChildren = item.children.filter((child) => isAuthorized(user, child));
        return {
          ...item,
          children: visibleChildren.length > 0 ? visibleChildren : undefined,
        };
      });

    return {
      ...group,
      items: visibleItems,
    };
  }).filter((group) => group.items.length > 0);
}
