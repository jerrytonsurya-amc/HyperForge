
import type { LucideIcon } from 'lucide-react';
import {
  PenSquare,
  FileText,
  Users, 
  ShieldCheck,
  TextQuote,
  BookText,
  LayoutList,
  BarChart3,
  Link as LinkIcon,
  TrendingUp,
  Search,
  Briefcase,
  ClipboardList,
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
  allowedEmails?: string[];
}

export const navItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: BarChart3,
    allowedRoles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.WRITER, ROLES.COMPLIANCE],
  },
  {
    title: 'My Work',
    href: '/dashboard/my-work',
    icon: Briefcase,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Team Dashboard',
    href: '/dashboard/team-dashboard',
    icon: Users,
    allowedRoles: [ROLES.ADMIN, ROLES.REVIEWER, ROLES.WRITER, ROLES.COMPLIANCE],
  },
  {
    title: 'Team Performance',
    href: '/dashboard/team-performance',
    icon: ClipboardList,
    allowedRoles: [ROLES.ADMIN, ROLES.REVIEWER],
  },
  {
    title: 'Brief Writer',
    href: '/dashboard/briefs/create',
    icon: ClipboardList,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'AI Blog Writer',
    href: '/dashboard/ai-blog-writer',
    icon: PenSquare,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Prompt Blog Writer',
    href: '/dashboard/prompt-writer',
    icon: TextQuote,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Bulk Generator',
    href: '/dashboard/bulk-generator',
    icon: LayoutList,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'My Blogs',
    href: '/dashboard/blogs',
    icon: FileText,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Knowledge Base',
    href: '/dashboard/knowledge-base',
    icon: BookText,
    allowedRoles: [ROLES.WRITER, ROLES.ADMIN],
  },
  {
    title: 'Workspaces',
    href: '/dashboard/workspaces',
    icon: Users,
    allowedRoles: [ROLES.REVIEWER, ROLES.ADMIN, ROLES.COMPLIANCE, ROLES.WRITER], 
  },
  {
    title: 'Google Integrations',
    href: '/dashboard/ga4-integration',
    icon: LinkIcon,
    allowedRoles: [ROLES.ADMIN],
    allowedEmails: ['jerryton.s@shriramfinance.in'],
  },
  {
    title: 'GA4 Data',
    href: '/dashboard/ga4-analytics',
    icon: TrendingUp,
    allowedRoles: [ROLES.ADMIN],
    allowedEmails: ['jerryton.s@shriramfinance.in'],
  },
  {
    title: 'GSC Data',
    href: '/dashboard/gsc-analytics',
    icon: Search,
    allowedRoles: [ROLES.ADMIN],
    allowedEmails: ['jerryton.s@shriramfinance.in'],
  },
];
