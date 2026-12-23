import React, { useState } from 'react';
import { BarChart3, BookOpen, Cpu, Database, type LucideIcon } from 'lucide-react';
import { AIOrb } from './AIOrb';
import { BrandMark } from './BrandMark';

interface CapabilityNode {
  id: string;
  label: string;
  sublabel: string;
  icon: LucideIcon;
  positionClass: string;
  floatClass: string;
  delayMs: number;
}

const CAPABILITIES: CapabilityNode[] = [
  {
    id: 'assistant',
    label: 'AI Assistant',
    sublabel: 'Trợ lý chuyên biệt',
    icon: Cpu,
    positionClass: 'top-[13%] left-[2%] xl:left-[4%]',
    floatClass: 'vai-float-node-up',
    delayMs: 180,
  },
  {
    id: 'analytics',
    label: 'Smart Analytics',
    sublabel: 'Phân tích thông minh',
    icon: BarChart3,
    positionClass: 'top-[24%] right-[0%] xl:right-[2%]',
    floatClass: 'vai-float-node-down',
    delayMs: 280,
  },
  {
    id: 'knowledge',
    label: 'Knowledge Intelligence',
    sublabel: 'Quản trị tri thức',
    icon: BookOpen,
    positionClass: 'bottom-[17%] left-[0%] xl:left-[1%]',
    floatClass: 'vai-float-node-down',
    delayMs: 380,
  },
  {
    id: 'data',
    label: 'Enterprise Data',
    sublabel: 'Dữ liệu thống nhất',
    icon: Database,
    positionClass: 'bottom-[12%] right-[2%] xl:right-[5%]',
    floatClass: 'vai-float-node-up',
    delayMs: 480,
  },
];

export const BrandExperience: React.FC = () => {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  return (
    <section
      aria-label="Giới thiệu nền tảng AI Hub Vinh Gia"
      className="relative flex flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#F6FAFC] via-[#EAF3F8] to-[#DCEBF3] px-9 py-10 lg:px-12 lg:py-11 xl:px-16 xl:py-12"
    >
      {/* Precision architectural grid */}
      <div
        className="tech-grid-surface pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_78%_72%_at_50%_46%,black_28%,transparent_90%)]"
        aria-hidden="true"
      />

      {/* Micro-grain overlay for smooth tactile gradients */}
      <div
        className="surface-grain pointer-events-none absolute inset-0 opacity-[0.032] mix-blend-multiply"
        aria-hidden="true"
      />

      {/* Restrained multi-point studio luminance */}
      <div
        className="pointer-events-none absolute -top-28 -left-20 h-[28rem] w-[28rem] rounded-full bg-[#22B8CF]/[0.13] blur-[100px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-[-7rem] bottom-[-6rem] h-[30rem] w-[30rem] rounded-full bg-[#0E6481]/[0.12] blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[38%] left-[48%] h-[20rem] w-[20rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45 blur-[65px]"
        aria-hidden="true"
      />

      {/* Right-edge optical highlight bevel against the white login surface */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-white/80 to-transparent"
        aria-hidden="true"
      />

      {/* Centered proportional content container for 1440px and 1920px balance */}
      <div className="relative z-10 mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-between">
        {/* Top Brand Lockup */}
        <div className="vai-login-enter flex items-center gap-3.5">
          <BrandMark size="md" />
          <div className="flex flex-col">
            <span className="text-[14.5px] font-bold tracking-[0.045em] text-[#102A3A] whitespace-nowrap">
              AI HUB VINH GIA
            </span>
            <span className="mt-0.5 text-[10.5px] font-semibold tracking-[0.16em] text-[#0E6481] uppercase whitespace-nowrap">
              Vinh Gia Intelligence Platform
            </span>
          </div>
        </div>

        {/* Central Stage: Optical Instrument Rings + Multi-layer AI Orb + Linked Nodes */}
        <div className="relative my-4 flex flex-1 items-center justify-center py-6">
          <div className="relative flex w-full max-w-[600px] items-center justify-center">
            {/* Precision SVG optical rings & subtle stem lines connecting floating nodes */}
            <svg
              viewBox="0 0 600 440"
              fill="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Concentric optical guides */}
              <circle
                cx="300"
                cy="215"
                r="146"
                stroke="#0E6481"
                strokeOpacity="0.09"
                strokeWidth="1"
              />
              <circle
                cx="300"
                cy="215"
                r="188"
                stroke="#0E6481"
                strokeOpacity="0.075"
                strokeWidth="1"
                strokeDasharray="3 7"
              />
              {/* Subtle horizontal & vertical cross-axis ticks */}
              <line x1="102" y1="215" x2="122" y2="215" stroke="#0E6481" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="478" y1="215" x2="498" y2="215" stroke="#0E6481" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="300" y1="18" x2="300" y2="34" stroke="#0E6481" strokeOpacity="0.16" strokeWidth="1" />
              <line x1="300" y1="396" x2="300" y2="412" stroke="#0E6481" strokeOpacity="0.16" strokeWidth="1" />

              {/* Subtle connecting stems from nodes toward orbital field */}
              <path
                d="M150 96L212 132"
                stroke="#0E6481"
                strokeOpacity={hoveredNodeId === 'assistant' ? '0.45' : '0.14'}
                strokeWidth="1"
                className="transition-all duration-300"
              />
              <path
                d="M452 136L398 164"
                stroke="#0E6481"
                strokeOpacity={hoveredNodeId === 'analytics' ? '0.45' : '0.14'}
                strokeWidth="1"
                className="transition-all duration-300"
              />
              <path
                d="M168 332L218 296"
                stroke="#0E6481"
                strokeOpacity={hoveredNodeId === 'knowledge' ? '0.45' : '0.14'}
                strokeWidth="1"
                className="transition-all duration-300"
              />
              <path
                d="M438 352L390 314"
                stroke="#0E6481"
                strokeOpacity={hoveredNodeId === 'data' ? '0.45' : '0.14'}
                strokeWidth="1"
                className="transition-all duration-300"
              />

              {/* Small anchor joints on orbital boundary */}
              <circle
                cx="212"
                cy="132"
                r="2.2"
                fill={hoveredNodeId === 'assistant' ? '#22B8CF' : '#0E6481'}
                fillOpacity={hoveredNodeId === 'assistant' ? '0.9' : '0.28'}
              />
              <circle
                cx="398"
                cy="164"
                r="2.2"
                fill={hoveredNodeId === 'analytics' ? '#22B8CF' : '#0E6481'}
                fillOpacity={hoveredNodeId === 'analytics' ? '0.9' : '0.28'}
              />
              <circle
                cx="218"
                cy="296"
                r="2.2"
                fill={hoveredNodeId === 'knowledge' ? '#22B8CF' : '#0E6481'}
                fillOpacity={hoveredNodeId === 'knowledge' ? '0.9' : '0.28'}
              />
              <circle
                cx="390"
                cy="314"
                r="2.2"
                fill={hoveredNodeId === 'data' ? '#22B8CF' : '#0E6481'}
                fillOpacity={hoveredNodeId === 'data' ? '0.9' : '0.28'}
              />
            </svg>

            {/* Primary 3D AI Orb */}
            <div className="vai-login-enter relative flex items-center justify-center">
              <div className="hidden xl:block">
                <AIOrb size={416} interactive energyBoost={hoveredNodeId ? 0.9 : 0} />
              </div>
              <div className="block xl:hidden">
                <AIOrb size={340} interactive energyBoost={hoveredNodeId ? 0.9 : 0} />
              </div>
            </div>

            {/* Subtle interactive floating frosted glass capability nodes */}
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              const isActive = hoveredNodeId === item.id;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setHoveredNodeId(item.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  style={{ animationDelay: `${item.delayMs}ms` }}
                  className={`glass-capability-node ${item.floatClass} absolute ${item.positionClass} flex cursor-default items-center gap-2.5 rounded-xl px-3.5 py-2.5`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                      isActive
                        ? 'bg-[#0E6481] text-white'
                        : 'bg-[#0E6481]/[0.08] text-[#0E6481]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </span>
                  <div className="flex flex-col leading-tight">
                    <span className="text-[12px] font-semibold tracking-[-0.012em] text-[#102A3A] whitespace-nowrap">
                      {item.label}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-medium text-[#64748B] whitespace-nowrap">
                      {item.sublabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Hero Typography Lockup */}
        <div
          className="vai-login-enter max-w-[540px]"
          style={{ animationDelay: '120ms' }}
        >
          <h1 className="text-[clamp(2.15rem,3.35vw,3.05rem)] font-semibold leading-[1.13] tracking-[-0.032em] text-[#102A3A]">
            Không gian trí tuệ
            <br />
            <span className="bg-gradient-to-r from-[#0E6481] via-[#127C9A] to-[#1D9BB6] bg-clip-text text-transparent">
              dành cho doanh nghiệp
            </span>
          </h1>

          <p className="mt-4 max-w-[46ch] text-[15px] leading-[1.68] tracking-[-0.005em] text-[#476174]">
            Kết nối con người, dữ liệu và những trợ lý AI thông minh trong một không gian làm việc thống nhất.
          </p>

          <div className="mt-7 flex items-center gap-3.5 text-[12.5px] font-medium tracking-[0.005em] text-[#5B7386]">
            <span
              className="h-px w-9 bg-gradient-to-r from-[#0E6481]/60 to-[#22B8CF]/30"
              aria-hidden="true"
            />
            <span>Trí tuệ kết nối. Hiệu suất vượt trội.</span>
          </div>
        </div>
      </div>
    </section>
  );
};
