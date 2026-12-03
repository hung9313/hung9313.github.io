import {
  ClipboardList,
  FileText,
  Home,
  Laptop,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import type { Tab } from '@/lib/schema';

interface TabIconProps {
  icon: Tab['icon'];
  className?: string;
}

export function TabIcon({ icon, className = 'h-4 w-4' }: TabIconProps) {
  switch (icon) {
    case 'home':
      return <Home className={className} />;
    case 'workflow':
      return <ClipboardList className={className} />;
    case 'contracts':
      return <FileText className={className} />;
    case 'transition':
      return <RefreshCw className={className} />;
    case 'guide':
      return <Laptop className={className} />;
    case 'marketing':
      return <Megaphone className={className} />;
  }
}
