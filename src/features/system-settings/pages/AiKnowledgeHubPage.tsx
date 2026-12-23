import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  FileCode2,
  FlaskConical,
  FolderKanban,
  History,
  Info,
  SearchCode,
  Table2,
  UploadCloud,
} from 'lucide-react';
import { Tabs } from '@/components/ui';
import { cn } from '@/utils/cn';
import { KnowledgeOverviewTab } from '../knowledge/KnowledgeOverviewTab';
import { BusinessDomainsTab } from '../knowledge/BusinessDomainsTab';
import { BusinessKnowledgeTab } from '../knowledge/BusinessKnowledgeTab';
import { DataDictionaryTab } from '../knowledge/DataDictionaryTab';
import { QueryPatternsTab } from '../knowledge/QueryPatternsTab';
import { KnowledgeImportTab } from '../knowledge/KnowledgeImportTab';
import { KnowledgeImportHistoryTab } from '../knowledge/KnowledgeImportHistoryTab';
import { KnowledgeTestTab } from '../knowledge/KnowledgeTestTab';
import { QueryContextPreviewTab } from '../knowledge/QueryContextPreviewTab';
import {
  ADMIN_PAGE_CONTAINER_CLASS,
  SettingsModuleHeader,
} from '../components/SettingsModuleHeader';

type MainTab = 'overview' | 'manage' | 'import' | 'test';
type ManageSection = 'domains' | 'knowledge' | 'dictionary' | 'query-patterns';
type ImportSection = 'package' | 'history';
type TestSection = 'sandbox' | 'query-context';

const MANAGE_SECTIONS: Array<{
  key: ManageSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'domains',
    label: 'Danh mục nghiệp vụ',
    description: 'Danh sách các nghiệp vụ mà trợ lý AI có thể nhận diện.',
    icon: FolderKanban,
  },
  {
    key: 'knowledge',
    label: 'Kiến thức nghiệp vụ',
    description: 'Quản lý quy định, công thức, điều kiện và quy trình nghiệp vụ của từng hệ thống.',
    icon: BookOpen,
  },
  {
    key: 'dictionary',
    label: 'Từ điển dữ liệu',
    description: 'Giải thích ý nghĩa bảng, cột và quan hệ dữ liệu trong phần mềm nguồn.',
    icon: Table2,
  },
  {
    key: 'query-patterns',
    label: 'Mẫu truy vấn',
    description: 'Quản lý cách phần mềm nguồn truy xuất và xử lý dữ liệu cho từng nghiệp vụ.',
    icon: FileCode2,
  },
];

const IMPORT_SECTIONS: Array<{
  key: ImportSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'package',
    label: 'Nhập gói kiến thức',
    description: 'Tải lên gói kiến thức đã được phân tích từ mã nguồn của phần mềm.',
    icon: UploadCloud,
  },
  {
    key: 'history',
    label: 'Lịch sử nhập',
    description: 'Theo dõi các lần tải lên, kết quả kiểm tra và trạng thái phê duyệt gói kiến thức.',
    icon: History,
  },
];

const TEST_SECTIONS: Array<{
  key: TestSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'sandbox',
    label: 'Thử nghiệm kiến thức & Sandbox AI',
    description: 'Kiểm tra khớp kiến thức (Dry-Run) và trả lời thử nghiệm với AI (Sandbox).',
    icon: FlaskConical,
  },
  {
    key: 'query-context',
    label: 'Thử nghiệm phân tích truy vấn',
    description:
      'Phân tích câu hỏi, kế thừa ngữ cảnh, bảng/cột, quan hệ JOIN và trạng thái phân quyền (không thực thi SQL).',
    icon: SearchCode,
  },
];

function resolveNavigationState(tabParam: string | null, sectionParam: string | null): {
  mainTab: MainTab;
  manageSection: ManageSection;
  importSection: ImportSection;
  testSection: TestSection;
} {
  if (
    tabParam === 'domains' ||
    tabParam === 'knowledge' ||
    tabParam === 'dictionary' ||
    tabParam === 'query-patterns'
  ) {
    return {
      mainTab: 'manage',
      manageSection: tabParam,
      importSection: 'package',
      testSection: 'sandbox',
    };
  }
  if (tabParam === 'import-history') {
    return {
      mainTab: 'import',
      manageSection: 'knowledge',
      importSection: 'history',
      testSection: 'sandbox',
    };
  }

  const mainTab: MainTab =
    tabParam === 'manage' || tabParam === 'import' || tabParam === 'test' ? tabParam : 'overview';

  const manageSection: ManageSection =
    sectionParam === 'domains' ||
    sectionParam === 'knowledge' ||
    sectionParam === 'dictionary' ||
    sectionParam === 'query-patterns'
      ? sectionParam
      : 'knowledge';

  const importSection: ImportSection = sectionParam === 'history' ? 'history' : 'package';
  const testSection: TestSection = sectionParam === 'query-context' ? 'query-context' : 'sandbox';

  return { mainTab, manageSection, importSection, testSection };
}

export const AiKnowledgeHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { mainTab, manageSection, importSection, testSection } = resolveNavigationState(
    searchParams.get('tab'),
    searchParams.get('section'),
  );

  const handleMainTabChange = (nextTab: string) => {
    if (nextTab === 'manage') {
      setSearchParams({ tab: 'manage', section: manageSection }, { replace: true });
      return;
    }
    if (nextTab === 'import') {
      setSearchParams({ tab: 'import', section: importSection }, { replace: true });
      return;
    }
    if (nextTab === 'test') {
      setSearchParams({ tab: 'test', section: testSection }, { replace: true });
      return;
    }
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleOverviewNavigate = (target: string) => {
    if (
      target === 'domains' ||
      target === 'knowledge' ||
      target === 'dictionary' ||
      target === 'query-patterns'
    ) {
      setSearchParams({ tab: 'manage', section: target }, { replace: true });
      return;
    }
    handleMainTabChange(target);
  };

  const navigateEmbedding = () => {
    navigate('/settings/ai/embedding-sync');
  };

  const activeManageMeta =
    MANAGE_SECTIONS.find((s) => s.key === manageSection) ?? MANAGE_SECTIONS[1];
  const activeImportMeta =
    IMPORT_SECTIONS.find((s) => s.key === importSection) ?? IMPORT_SECTIONS[0];
  const activeTestMeta =
    TEST_SECTIONS.find((s) => s.key === testSection) ?? TEST_SECTIONS[0];

  return (
    <div className={ADMIN_PAGE_CONTAINER_CLASS}>
      <SettingsModuleHeader
        icon={<BookOpen className="h-5 w-5" />}
        title="Kiến thức nghiệp vụ"
        description="Quản trị tập trung danh mục nghiệp vụ, kiến thức nghiệp vụ, từ điển dữ liệu, mẫu truy vấn, nhập gói kiến thức và thử nghiệm AI."
      />

      <Tabs
        activeKey={mainTab}
        onChange={handleMainTabChange}
        items={[
          { key: 'overview', label: 'Tổng quan', icon: <BarChart3 className="h-4 w-4" /> },
          { key: 'manage', label: 'Quản lý kiến thức', icon: <BookOpen className="h-4 w-4" /> },
          { key: 'import', label: 'Nhập kiến thức', icon: <UploadCloud className="h-4 w-4" /> },
          { key: 'test', label: 'Thử nghiệm AI', icon: <FlaskConical className="h-4 w-4" /> },
        ]}
      />

      {mainTab === 'overview' && (
        <KnowledgeOverviewTab
          onNavigateTab={handleOverviewNavigate}
          onNavigateEmbedding={navigateEmbedding}
        />
      )}

      {mainTab === 'manage' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background/80 p-1">
              {MANAGE_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const isActive = manageSection === sec.key;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() =>
                      setSearchParams({ tab: 'manage', section: sec.key }, { replace: true })
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-content-secondary hover:bg-surface hover:text-content-primary',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs text-content-secondary">
              <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{activeManageMeta.description}</span>
            </div>
          </div>

          {manageSection === 'domains' && <BusinessDomainsTab />}
          {manageSection === 'knowledge' && <BusinessKnowledgeTab />}
          {manageSection === 'dictionary' && <DataDictionaryTab />}
          {manageSection === 'query-patterns' && <QueryPatternsTab />}
        </div>
      )}

      {mainTab === 'import' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background/80 p-1">
              {IMPORT_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const isActive = importSection === sec.key;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() =>
                      setSearchParams({ tab: 'import', section: sec.key }, { replace: true })
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-content-secondary hover:bg-surface hover:text-content-primary',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs text-content-secondary">
              <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{activeImportMeta.description}</span>
            </div>
          </div>

          {importSection === 'package' && (
            <KnowledgeImportTab onNavigateEmbedding={navigateEmbedding} />
          )}
          {importSection === 'history' && <KnowledgeImportHistoryTab />}
        </div>
      )}

      {mainTab === 'test' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-background/80 p-1">
              {TEST_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const isActive = testSection === sec.key;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() =>
                      setSearchParams({ tab: 'test', section: sec.key }, { replace: true })
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-content-secondary hover:bg-surface hover:text-content-primary',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs text-content-secondary">
              <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{activeTestMeta.description}</span>
            </div>
          </div>

          {testSection === 'sandbox' && <KnowledgeTestTab />}
          {testSection === 'query-context' && <QueryContextPreviewTab />}
        </div>
      )}
    </div>
  );
};
