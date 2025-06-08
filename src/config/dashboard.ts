import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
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
];
