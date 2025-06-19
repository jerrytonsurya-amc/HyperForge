
import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
  Users, 
  ShieldCheck,
} from 'lucide-react';
import { ROLES, type UserRole } from '@/contexts/AuthContext';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
  external?: boolean;
  label?: string;
  allowedRoles?: UserRole[]; 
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
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN, ROLES.REVIEWER, ROLES.COMPLIANCE],
  },
  {
    title: 'Compliance',
    href: '/dashboard/compliance',
    icon: ShieldCheck,
    // Admins, Compliance officers, Reviewers, and Writers can access the Compliance page link.
    // Visibility for Compliance and Reviewer roles (showing *only* Workspaces and Compliance)
    // is handled by other items NOT including their roles.
    allowedRoles: [ROLES.COMPLIANCE, ROLES.ADMIN, ROLES.REVIEWER, ROLES.WRITER],
  },
];

