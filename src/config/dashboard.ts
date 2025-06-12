
import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
  Users, // Icon for Workspaces
  ShieldCheck, // Icon for Compliance
} from 'lucide-react';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
  external?: boolean;
  label?: string;
}

export const navItems: NavItem[] = [
  {
    title: 'AI Blog Writer',
    href: '/dashboard',
    icon: PenSquare,
  },
  {
    title: 'My Blogs',
    href: '/dashboard/blogs',
    icon: FileText,
  },
  {
    title: 'Workspaces',
    href: '/dashboard/workspaces',
    icon: Users,
  },
  {
    title: 'Compliance',
    href: '/dashboard/compliance',
    icon: ShieldCheck,
  },
];

