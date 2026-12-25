import type { LucideIcon } from 'lucide-react';
import {
  CalendarRange,
  Camera,
  Dumbbell,
  Home,
  MapPin,
  Settings,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';

export interface NavSubItem {
  id: string;
  label: string;
  path: string;
}

export interface NavSection {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  subItems?: NavSubItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/',
    icon: Home,
  },
  {
    id: 'daily-life',
    label: 'Daily Life',
    path: '/daily-life',
    icon: Sun,
    subItems: [
      { id: 'check-ins', label: 'Check-ins', path: '/daily-life?tab=check-ins' },
      { id: 'activities', label: 'Activities & Timer', path: '/daily-life?tab=activities' },
      { id: 'tasks', label: 'Tasks', path: '/daily-life?tab=tasks' },
      { id: 'habits', label: 'Habits', path: '/daily-life?tab=habits' },
    ],
  },
  {
    id: 'moments',
    label: 'Moments',
    path: '/moments',
    icon: Camera,
    subItems: [
      { id: 'feed', label: 'Chronological', path: '/moments?tab=feed' },
      { id: 'diary', label: 'Daily Video Diary', path: '/moments?tab=diary' },
      { id: 'favourites', label: 'Favourites', path: '/moments?tab=favourites' },
    ],
  },
  {
    id: 'fitness',
    label: 'Fitness',
    path: '/fitness',
    icon: Dumbbell,
    subItems: [
      { id: 'fitness-dashboard', label: 'Dashboard', path: '/fitness?tab=dashboard' },
      { id: 'workouts', label: 'Workouts', path: '/fitness?tab=workouts' },
      { id: 'body-progress', label: 'Body Progress', path: '/fitness?tab=body' },
      { id: 'sleep', label: 'Sleep', path: '/fitness?tab=sleep' },
      { id: 'targets', label: 'Targets & PRs', path: '/fitness?tab=targets' },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    path: '/finance',
    icon: Wallet,
    subItems: [
      { id: 'finance-overview', label: 'Overview', path: '/finance?tab=overview' },
      { id: 'transactions', label: 'Transactions', path: '/finance?tab=transactions' },
      { id: 'accounts', label: 'Accounts', path: '/finance?tab=accounts' },
      { id: 'recurring', label: 'Recurring', path: '/finance?tab=recurring' },
    ],
  },
  {
    id: 'goals',
    label: 'Goals & Bucket List',
    path: '/goals',
    icon: Target,
    subItems: [
      { id: 'annual-goals', label: 'Annual Goals', path: '/goals?tab=annual' },
      { id: 'bucket-list', label: 'Bucket List (100)', path: '/goals?tab=bucket' },
    ],
  },
  {
    id: 'timeline',
    label: 'Timeline',
    path: '/timeline',
    icon: CalendarRange,
  },
  {
    id: 'places',
    label: 'Places',
    path: '/places',
    icon: MapPin,
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    icon: Settings,
  },
];
