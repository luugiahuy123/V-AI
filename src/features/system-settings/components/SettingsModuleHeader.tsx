import React from 'react';

export const ADMIN_PAGE_CONTAINER_CLASS = 'w-full space-y-5';
export const ADMIN_TOOLBAR_CARD_CLASS = 'p-3 sm:p-3.5';
export const ADMIN_TABLE_CLASS = 'w-full border-collapse text-left text-[13px]';
export const ADMIN_THEAD_ROW_CLASS =
  'border-b border-border bg-background/70 text-[11px] font-semibold uppercase tracking-wider text-content-secondary';
export const ADMIN_TBODY_ROW_CLASS =
  'transition-colors hover:bg-primary-light/20 dark:hover:bg-background/60';
export const ADMIN_PAGINATION_FOOTER_CLASS = 'border-t border-border bg-background/30 px-4 py-2.5';

export interface SettingsModuleHeaderProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export const SettingsModuleHeader: React.FC<SettingsModuleHeaderProps> = ({
  title,
  description,
  actions,
}) => {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h2 className="text-base font-semibold text-content-primary sm:text-lg">{title}</h2>
        <p className="text-sm leading-relaxed text-content-secondary whitespace-normal break-words">
          {description}
        </p>
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};
