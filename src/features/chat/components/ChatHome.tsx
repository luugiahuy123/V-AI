import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui';
import { DynamicIcon } from '@/components/common';
import { CHAT_SUGGESTED_PROMPTS } from '@/mocks/monitoringAndConversationsData';
import type { AIAgent } from '@/types';

export interface ChatHomeProps {
  activeAgent?: AIAgent;
  onSelectPrompt: (prompt: string, agentCode?: string) => void;
}

export const ChatHome: React.FC<ChatHomeProps> = ({ activeAgent, onSelectPrompt }) => {
  return (
    <div className="mx-auto my-auto flex w-full max-w-3xl flex-col items-center justify-center px-4 py-8">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
        <DynamicIcon name={activeAgent?.icon || 'Sparkles'} className="h-5 w-5" />
      </div>

      <h1 className="text-center text-xl font-bold tracking-tight text-content-primary sm:text-2xl">
        Hôm nay tôi có thể hỗ trợ bạn việc gì?
      </h1>

      {activeAgent && (
        <p className="mt-1.5 max-w-lg text-center text-xs text-content-secondary">
          Đang làm việc cùng <strong className="text-content-primary">{activeAgent.name}</strong> —{' '}
          {activeAgent.department}
        </p>
      )}

      <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {CHAT_SUGGESTED_PROMPTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPrompt(item.prompt, item.agentCode)}
            className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-3.5 text-left shadow-card transition-all hover:border-primary/40 hover:bg-primary-light/25"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline" className="text-[10px]">
                {item.category}
              </Badge>
              <ArrowUpRight className="h-3.5 w-3.5 text-content-secondary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
            <div className="mt-2.5 text-sm font-medium text-content-primary">{item.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
