import React from 'react';
import { Database, FolderKanban, Globe } from 'lucide-react';
import { Badge } from '@/components/ui';
import {
  CONNECTION_TEST_STATUS_META,
  DATA_SOURCE_TYPE_LABELS,
  type ConnectionTestStatus,
  type DataSourceType,
} from '@/services/aiSystemsDataSourcesService';
import { cn } from '@/utils/cn';

export const DataSourceTypeIcon: React.FC<{
  type: DataSourceType;
  className?: string;
}> = ({ type, className = 'h-4 w-4' }) => {
  switch (type) {
    case 'RestApi':
      return <Globe className={cn(className, 'text-sky-600 dark:text-sky-400')} />;
    case 'SqlServerReadOnly':
      return <Database className={cn(className, 'text-amber-600 dark:text-amber-400')} />;
    case 'DocumentStore':
      return <FolderKanban className={cn(className, 'text-violet-600 dark:text-violet-400')} />;
  }
};

export const DataSourceTypeBadge: React.FC<{ type: DataSourceType }> = ({ type }) => {
  const colorClass =
    type === 'RestApi'
      ? 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
      : type === 'SqlServerReadOnly'
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
        : 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        colorClass,
      )}
    >
      <DataSourceTypeIcon type={type} className="h-3 w-3" />
      <span>{DATA_SOURCE_TYPE_LABELS[type]}</span>
    </span>
  );
};

export const ConnectionTestStatusBadge: React.FC<{ status: ConnectionTestStatus }> = ({
  status,
}) => {
  const meta = CONNECTION_TEST_STATUS_META[status] ?? CONNECTION_TEST_STATUS_META.NotTested;
  return (
    <Badge variant={meta.variant} className="text-[11px] whitespace-normal text-left">
      {meta.label}
    </Badge>
  );
};
