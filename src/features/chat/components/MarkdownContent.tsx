import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { toast } from '@/stores/toastStore';

function sanitizeMarkdownUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  // Cho phép relative path an toàn (không bắt đầu bằng //) hoặc fragment #
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('#')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:' || protocol === 'tel:') {
      return trimmed;
    }
  } catch {
    return '';
  }

  return '';
}

function extractNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

const CodeBlock: React.FC<{ language?: string; codeText: string }> = ({
  language,
  codeText,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      toast.success('Đã sao chép đoạn mã');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Không thể sao chép đoạn mã');
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-border bg-slate-950 text-slate-100 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-300">
        <span className="font-mono uppercase tracking-wide text-slate-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Sao chép đoạn mã"
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Đã sao chép</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-3">
        <pre className="m-0 font-mono text-xs leading-relaxed text-slate-100">
          <code>{codeText}</code>
        </pre>
      </div>
    </div>
  );
};

export interface MarkdownContentProps {
  content: string;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = React.memo(({ content }) => {
  return (
    <div className="vai-markdown min-w-0 break-words text-sm leading-relaxed text-content-primary">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => sanitizeMarkdownUrl(url)}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-2.5 mt-4 text-lg font-bold tracking-tight text-content-primary first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-3.5 text-base font-bold tracking-tight text-content-primary first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1.5 mt-3 text-sm font-semibold text-content-primary first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mb-1 mt-2.5 text-sm font-semibold text-content-primary first:mt-0">
              {children}
            </h4>
          ),
          p: ({ children }) => <p className="my-2 leading-relaxed first:mt-0 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="my-2 list-disc space-y-1 pl-5 first:mt-0 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 list-decimal space-y-1 pl-5 first:mt-0 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 border-l-3 border-primary/50 bg-background/60 px-3.5 py-2 text-content-secondary italic rounded-r-lg">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-border" />,
          a: ({ href, children }) => {
            const safeHref = sanitizeMarkdownUrl(href);
            if (!safeHref) {
              return <span className="text-content-secondary underline">{children}</span>;
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:text-primary-hover"
              >
                {children}
              </a>
            );
          },
          pre: ({ children }) => {
            const childArray = React.Children.toArray(children);
            const codeEl = childArray.find((c): c is React.ReactElement<{ className?: string; children?: React.ReactNode }> =>
              React.isValidElement(c),
            );
            if (codeEl) {
              const className = codeEl.props.className || '';
              const langMatch = /language-([a-zA-Z0-9_+-]+)/.exec(className);
              const codeText = extractNodeText(codeEl.props.children).replace(/\n$/, '');
              return <CodeBlock language={langMatch?.[1]} codeText={codeText} />;
            }
            return (
              <div className="my-2.5 overflow-x-auto rounded-xl border border-border bg-slate-950 p-3 font-mono text-xs text-slate-100">
                <pre className="m-0">{children}</pre>
              </div>
            );
          },
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className && /language-/.test(className));
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className="rounded-md border border-border/70 bg-background px-1.5 py-0.5 font-mono text-[12.5px] text-content-primary"
                {...props}
              >
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="my-2.5 max-w-full overflow-x-auto rounded-xl border border-border bg-surface">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-border bg-background/80 text-content-primary">
              {children}
            </thead>
          ),
          tbody: ({ children }) => <tbody className="divide-y divide-border/70">{children}</tbody>,
          tr: ({ children }) => <tr className="transition-colors hover:bg-background/40">{children}</tr>,
          th: ({ children }) => (
            <th className="whitespace-nowrap px-3 py-2 font-semibold text-content-primary">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 align-top text-content-primary whitespace-normal break-words">
              {children}
            </td>
          ),
          strong: ({ children }) => <strong className="font-semibold text-content-primary">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownContent.displayName = 'MarkdownContent';
