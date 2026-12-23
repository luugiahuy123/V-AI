import React, { useState } from 'react';
import { Database, Layers } from 'lucide-react';
import { Tabs } from '@/components/ui';
import type { BusinessSystemDto } from '@/services/aiSystemsDataSourcesService';
import { BusinessSystemsTab } from '../components/BusinessSystemsTab';
import { DataSourcesTab } from '../components/DataSourcesTab';
import {
  ADMIN_PAGE_CONTAINER_CLASS,
  SettingsModuleHeader,
} from '../components/SettingsModuleHeader';

type ActiveTab = 'systems' | 'data-sources';

export const AiSystemsDataSourcesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('systems');
  const [systemFilter, setSystemFilter] = useState<string>('all');

  const handleSelectSystemDataSources = (system: BusinessSystemDto) => {
    setSystemFilter(system.publicId);
    setActiveTab('data-sources');
  };

  return (
    <div className={ADMIN_PAGE_CONTAINER_CLASS}>
      <SettingsModuleHeader
        icon={<Database className="h-5 w-5" />}
        title="Hệ thống & Nguồn dữ liệu"
        description="Quản lý các hệ thống nghiệp vụ, khai báo nguồn REST API, SQL Server chỉ đọc, kho tài liệu và kiểm tra kết nối trước khi phân bổ cho trợ lý AI."
      />

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as ActiveTab)}
        items={[
          {
            key: 'systems',
            label: 'Hệ thống nghiệp vụ',
            icon: <Layers className="h-4 w-4" />,
          },
          {
            key: 'data-sources',
            label: 'Nguồn dữ liệu',
            icon: <Database className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === 'systems' ? (
        <BusinessSystemsTab onSelectSystemDataSources={handleSelectSystemDataSources} />
      ) : (
        <DataSourcesTab
          systemFilter={systemFilter}
          onSystemFilterChange={setSystemFilter}
        />
      )}
    </div>
  );
};
