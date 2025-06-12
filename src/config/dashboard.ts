
import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
  Users, 
  ShieldCheck,
} from 'lucide-react';
import { ROLES, type UserRole } from '@/contexts/AuthContext'; // Import ROLES

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
  external?: boolean;
  label?: string;
  allowedRoles?: UserRole[]; // Define which roles can see this item
}

export const navItems: NavItem[] = [
  {
    title: 'AI Blog Writer',
    href: '/dashboard',
    icon: PenSquare,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'My Blogs',
    href: '/dashboard/blogs',
    icon: FileText,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Workspaces',
    href: '/dashboard/workspaces',
    icon: Users,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Compliance',
    href: '/dashboard/compliance',
    icon: ShieldCheck,
    allowedRoles: [ROLES.COMPLIANCE, ROLES.ADMIN],
  },
];
