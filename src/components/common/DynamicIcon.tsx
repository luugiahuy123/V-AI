import React from 'react';
import {
  Bot,
  Users,
  Factory,
  TrendingUp,
  FileSignature,
  CheckSquare,
  Server,
  Briefcase,
  Sparkles,
  Database,
  Shield,
  Wrench,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Users,
  Factory,
  TrendingUp,
  FileSignature,
  CheckSquare,
  Server,
  Briefcase,
  Bot,
  Database,
  Shield,
  Wrench,
};

export interface DynamicIconProps {
  name: string;
  className?: string;
}

export const DynamicIcon: React.FC<DynamicIconProps> = ({ name, className = 'h-5 w-5' }) => {
  const IconComponent = ICON_MAP[name] || Bot;
  return <IconComponent className={className} />;
};

export const BrandLogo: React.FC<{ collapsed?: boolean; subtitle?: string }> = ({
  collapsed = false,
  subtitle = 'Vinh Gia AI Hub',
}) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-white shadow-sm">
        <span className="text-base tracking-tight">V</span>
        <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-sky-300" />
      </div>
      {!collapsed && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-content-primary">V-AI</div>
          <div className="text-[11px] font-medium text-content-secondary">{subtitle}</div>
        </div>
      )}
    </div>
  );
};
