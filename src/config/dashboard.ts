
import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
  Users, 
  ShieldCheck,
  FileSearch,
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
    // Writers, Admins, and Reviewers can see the general Workspaces link.
    // Compliance officers access compliance features via the Compliance link,
    // which has its own workspace selector.
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN, ROLES.REVIEWER], 
  },
  {
    title: 'Compliance',
    href: '/dashboard/compliance',
    icon: ShieldCheck,
    // Admins, Writers, Reviewers, and Compliance officers can access the Compliance page link.
    allowedRoles: [ROLES.COMPLIANCE, ROLES.ADMIN, ROLES.REVIEWER, ROLES.WRITER],
  },
  {
    title: 'Competitor Research',
    href: '/dashboard/competitor-research',
    icon: FileSearch,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
];
