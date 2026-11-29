"use client";

import { useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

function CodeBlock({ lang, code }: { lang: string | null; code: string }) {
  const [copied, setCopied] = useState(false);
  const lines = code.replace(/\n$/, "").split("\n");
  const isDiff = lang === "diff";
  return (
    <div className="overflow-hidden rounded-[10px] bg-ink font-mono text-[13.5px] leading-[1.75] text-line">
      <div className="flex justify-between bg-night px-4 py-2 text-xs text-night-faint">
        <span>{lang ?? "code"}</span>
        <button
          type="button"
          className="cursor-pointer border-0 bg-transparent p-0 font-mono text-xs text-night-faint hover:text-paper"
          onClick={() => {
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="overflow-x-auto py-3.5 whitespace-pre">
        {lines.map((line, i) => {
          const tone =
            isDiff && line.startsWith("+")
              ? "bg-[rgba(22,163,74,.18)] text-[#A7E3BC]"
              : isDiff && line.startsWith("-")
                ? "bg-[rgba(220,38,38,.16)] text-[#F5B5AC]"
                : "";
          return (
            <div key={i} className={`px-4 ${tone}`}>
              <span className="inline-block w-7 text-faint select-none">{i + 1}</span>
              {line || " "}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const components: Components = {
  h1: ({ children }) => <div className="text-[15px] font-semibold text-ink">{children}</div>,
  h2: ({ children }) => <div className="text-[15px] font-semibold text-ink">{children}</div>,
  h3: ({ children }) => <div className="text-[15px] font-semibold text-ink">{children}</div>,
  h4: ({ children }) => <div className="text-[15px] font-semibold text-ink">{children}</div>,
  p: ({ children }) => <p className="m-0 text-[15px] leading-relaxed text-body text-pretty">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul: ({ children }) => <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-body">{children}</ul>,
  ol: ({ children }) => <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-body">{children}</ol>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  pre: ({ children }) => {
    const child = Array.isArray(children) ? children[0] : children;
    const className =
      child && typeof child === "object" && "props" in child
        ? ((child as { props: { className?: string } }).props.className ?? "")
        : "";
    const lang = /language-([\w+-]+)/.exec(className)?.[1] ?? null;
    return <CodeBlock lang={lang} code={textOf(children)} />;
  },
  code: ({ children }) => (
    <code className="rounded bg-sunk px-[5px] py-px font-mono text-[13px] font-medium text-ink">{children}</code>
  ),
};

export function AnswerMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="flex flex-col gap-4">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
