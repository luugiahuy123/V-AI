import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Cpu,
  Layers,
  ListTodo,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Tabs } from '@/components/ui';
import {
  ADMIN_PAGE_CONTAINER_CLASS,
  SettingsModuleHeader,
} from '../components/SettingsModuleHeader';
import { EmbeddingOverviewTab } from '../embedding-sync/EmbeddingOverviewTab';
import { EmbeddingCollectionsTab } from '../embedding-sync/EmbeddingCollectionsTab';
import { EmbeddingJobsTab } from '../embedding-sync/EmbeddingJobsTab';
import { EmbeddingOutboxTab } from '../embedding-sync/EmbeddingOutboxTab';
import { EmbeddingAuditTab } from '../embedding-sync/EmbeddingAuditTab';
import { EmbeddingTestTab } from '../embedding-sync/EmbeddingTestTab';

type EmbeddingSyncTab = 'overview' | 'collections' | 'jobs' | 'outbox' | 'audit' | 'test';

const VALID_TABS: EmbeddingSyncTab[] = [
  'overview',
  'collections',
  'jobs',
  'outbox',
  'audit',
  'test',
];

export const AiEmbeddingSyncPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jumpKeyword, setJumpKeyword] = useState<string>('');
  const [auditSystemId, setAuditSystemId] = useState<string | undefined>(undefined);

  const rawTab = searchParams.get('tab') as EmbeddingSyncTab | null;
  const activeTab: EmbeddingSyncTab =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview';

  const handleTabChange = (nextTab: string) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleJumpToJobs = (keyword: string) => {
    setJumpKeyword(keyword);
    handleTabChange('jobs');
  };

  const handleJumpToAudit = (systemPublicId: string) => {
    setAuditSystemId(systemPublicId);
    handleTabChange('audit');
  };

  return (
    <div className={ADMIN_PAGE_CONTAINER_CLASS}>
      <SettingsModuleHeader
        icon={<Cpu className="h-5 w-5" />}
        title="Embedding & Vector Database"
        description="Giám sát dịch vụ chuyển văn bản thành vector và Qdrant, quản lý kho vector theo từng hệ thống nghiệp vụ, theo dõi đồng bộ dữ liệu, hàng đợi xử lý và đối soát tính nhất quán."
      />

      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          { key: 'overview', label: 'Tổng quan', icon: <BarChart3 className="h-4 w-4" /> },
          {
            key: 'collections',
            label: 'Kho vector theo hệ thống',
            icon: <Layers className="h-4 w-4" />,
          },
          { key: 'jobs', label: 'Đồng bộ dữ liệu', icon: <Activity className="h-4 w-4" /> },
          { key: 'outbox', label: 'Hàng đợi xử lý', icon: <ListTodo className="h-4 w-4" /> },
          { key: 'audit', label: 'Đối soát dữ liệu', icon: <ShieldCheck className="h-4 w-4" /> },
          {
            key: 'test',
            label: 'Thử nghiệm Embedding',
            icon: <Sparkles className="h-4 w-4" />,
          },
        ]}
      />

      {activeTab === 'overview' && <EmbeddingOverviewTab />}
      {activeTab === 'collections' && (
        <EmbeddingCollectionsTab onJumpToAudit={handleJumpToAudit} />
      )}
      {activeTab === 'jobs' && <EmbeddingJobsTab initialKeyword={jumpKeyword} />}
      {activeTab === 'outbox' && <EmbeddingOutboxTab />}
      {activeTab === 'audit' && (
        <EmbeddingAuditTab
          initialSystemPublicId={auditSystemId}
          onJumpToJobs={handleJumpToJobs}
        />
      )}
      {activeTab === 'test' && <EmbeddingTestTab />}
    </div>
  );
};
