import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  FileText,
  Search,
  Users,
  Volume2,
  Smartphone,
  Palette,
  BarChart3,
  Mic,
  FlaskConical,
  Settings,
  PenSquare,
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
    title: 'SEO Research',
    href: '/dashboard/seo-research',
    icon: Search,
  },
  {
    title: 'Competitor Research',
    href: '/dashboard/competitor-research',
    icon: Users,
  },
  {
    title: 'AD Copies',
    href: '/dashboard/ad-copies',
    icon: Volume2,
  },
  {
    title: 'SMS Marketing',
    href: '/dashboard/sms-marketing',
    icon: Smartphone,
  },
  {
    title: 'Landing Page Creator',
    href: '/dashboard/landing-page-creator',
    icon: Palette,
  },
  {
    title: 'Analytics Insights',
    href: '/dashboard/analytics-insights',
    icon: BarChart3,
    disabled: true, // Marked as skipped for now
  },
  {
    title: 'Meeting Assistant',
    href: '/dashboard/meeting-assistant',
    icon: Mic,
    disabled: true, // Marked as skipped for now
  },
  {
    title: 'Deep Research',
    href: '/dashboard/research',
    icon: FlaskConical,
  },
];
