import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calculator,
  ClipboardCheck,
  Cpu,
  Database,
  Factory,
  FileText,
  Globe,
  Headphones,
  Layers,
  Mail,
  Megaphone,
  Package,
  Scale,
  Search,
  Shield,
  Sparkles,
  Truck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { cn } from '@/utils/cn';

export interface AgentIconOption {
  key: string;
  label: string;
  keywords: string;
  component: React.ComponentType<{ className?: string }>;
}

export const AGENT_ICON_CATALOG: AgentIconOption[] = [
  { key: 'users', label: 'Nhân sự', keywords: 'hrm people team nhan su phong ban', component: Users },
  {
    key: 'briefcase',
    label: 'Kinh doanh',
    keywords: 'sales work business vsale cong viec',
    component: Briefcase,
  },
  {
    key: 'factory',
    label: 'Sản xuất',
    keywords: 'production vproduct nha may van hanh',
    component: Factory,
  },
  {
    key: 'calculator',
    label: 'Kế toán',
    keywords: 'finance accounting ketoan tai chinh cong no',
    component: Calculator,
  },
  { key: 'bot', label: 'Trợ lý chung', keywords: 'ai assistant robot tro ly', component: Bot },
  {
    key: 'sparkles',
    label: 'Thông minh',
    keywords: 'smart general sang tao tong hop',
    component: Sparkles,
  },
  {
    key: 'file-text',
    label: 'Văn bản',
    keywords: 'document policy quy trinh hop dong',
    component: FileText,
  },
  {
    key: 'bar-chart-3',
    label: 'Báo cáo',
    keywords: 'analytics report chart thong ke phan tich',
    component: BarChart3,
  },
  {
    key: 'shield',
    label: 'An ninh / Pháp lý',
    keywords: 'security compliance bao mat tuan thu',
    component: Shield,
  },
  {
    key: 'database',
    label: 'Dữ liệu',
    keywords: 'data storage kho du lieu',
    component: Database,
  },
  {
    key: 'headphones',
    label: 'Hỗ trợ',
    keywords: 'support cskh cham soc khach hang',
    component: Headphones,
  },
  {
    key: 'truck',
    label: 'Kho vận',
    keywords: 'logistics delivery van chuyen giao hang',
    component: Truck,
  },
  {
    key: 'package',
    label: 'Hàng hóa',
    keywords: 'inventory product kho hang san pham',
    component: Package,
  },
  {
    key: 'building-2',
    label: 'Doanh nghiệp',
    keywords: 'company office cong ty hanh chinh',
    component: Building2,
  },
  {
    key: 'clipboard-check',
    label: 'Kiểm soát chất lượng',
    keywords: 'qc qa checklist phe duyet',
    component: ClipboardCheck,
  },
  {
    key: 'wallet',
    label: 'Ngân sách',
    keywords: 'budget cost chi phi thanh toan',
    component: Wallet,
  },
  {
    key: 'scale',
    label: 'Pháp chế',
    keywords: 'legal rule luat quy dinh',
    component: Scale,
  },
  {
    key: 'megaphone',
    label: 'Truyền thông',
    keywords: 'marketing comms thong bao',
    component: Megaphone,
  },
  {
    key: 'wrench',
    label: 'Kỹ thuật',
    keywords: 'engineering maintenance bao tri sua chua',
    component: Wrench,
  },
  {
    key: 'book-open',
    label: 'Tri thức',
    keywords: 'knowledge guide huong dan tai lieu',
    component: BookOpen,
  },
  {
    key: 'globe',
    label: 'Thị trường',
    keywords: 'market international xuat nhap khau',
    component: Globe,
  },
  {
    key: 'layers',
    label: 'Dự án',
    keywords: 'project module ke hoach',
    component: Layers,
  },
  {
    key: 'cpu',
    label: 'Công nghệ',
    keywords: 'it system ha tang phan mem',
    component: Cpu,
  },
  {
    key: 'mail',
    label: 'Liên lạc',
    keywords: 'email message thu tin',
    component: Mail,
  },
];

const NORMALIZED_ICON_MAP = new Map<string, AgentIconOption>();
for (const item of AGENT_ICON_CATALOG) {
  NORMALIZED_ICON_MAP.set(item.key, item);
  NORMALIZED_ICON_MAP.set(item.key.replace(/-/g, ''), item);
  NORMALIZED_ICON_MAP.set(item.key.replace(/-/g, '_'), item);
}

function normalizeIconKey(name?: string | null): string {
  if (!name) return 'bot';
  return name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}

export function getAgentIconOption(name?: string | null): AgentIconOption | null {
  const normalized = normalizeIconKey(name);
  return (
    NORMALIZED_ICON_MAP.get(normalized) ??
    NORMALIZED_ICON_MAP.get(normalized.replace(/-/g, '')) ??
    null
  );
}

export interface AgentIconProps {
  name?: string | null;
  className?: string;
}

export const AgentIcon: React.FC<AgentIconProps> = ({ name, className = 'h-5 w-5' }) => {
  const matched = getAgentIconOption(name);
  const IconComponent = matched?.component ?? Bot;
  return <IconComponent className={className} />;
};

export interface AgentIconPickerProps {
  value: string;
  onChange: (iconKey: string) => void;
  disabled?: boolean;
  error?: string;
}

export const AgentIconPicker: React.FC<AgentIconPickerProps> = ({
  value,
  onChange,
  disabled = false,
  error,
}) => {
  const [search, setSearch] = useState('');

  const selectedOption = useMemo(
    () => getAgentIconOption(value) ?? AGENT_ICON_CATALOG.find((item) => item.key === 'bot')!,
    [value],
  );

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return AGENT_ICON_CATALOG;
    return AGENT_ICON_CATALOG.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary-light text-primary">
            <AgentIcon name={value} className="h-4.5 w-4.5" />
          </div>
          <div className="text-sm">
            <div className="font-medium text-content-primary">{selectedOption.label}</div>
            <div className="text-xs text-content-secondary">Biểu tượng hiển thị của trợ lý</div>
          </div>
        </div>

        <div className="relative w-full sm:w-52">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-secondary" />
          <input
            type="text"
            value={search}
            disabled={disabled}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm biểu tượng..."
            aria-label="Tìm biểu tượng trợ lý"
            className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-content-primary placeholder:text-content-secondary/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
      </div>

      <div
        role="listbox"
        aria-label="Danh sách biểu tượng trợ lý"
        className={cn(
          'grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto rounded-lg border bg-background/50 p-2 sm:grid-cols-4 md:grid-cols-6',
          error ? 'border-danger/60' : 'border-border',
        )}
      >
        {filteredIcons.length === 0 ? (
          <div className="col-span-full py-4 text-center text-xs text-content-secondary">
            Không tìm thấy biểu tượng phù hợp.
          </div>
        ) : (
          filteredIcons.map((item) => {
            const Icon = item.component;
            const isSelected = getAgentIconOption(value)?.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={disabled}
                onClick={() => onChange(item.key)}
                className={cn(
                  'flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50',
                  isSelected
                    ? 'border-primary bg-primary-light text-primary shadow-xs'
                    : 'border-transparent bg-surface text-content-secondary hover:border-border hover:text-content-primary',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="text-[11px] font-medium leading-tight whitespace-normal break-words">
                  {item.label}
                </span>
              </button>
            );
          })
        )}
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
};
