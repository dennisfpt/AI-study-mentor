
import React, { useMemo } from 'react';
import katex from 'katex';

interface MathRendererProps {
  content: string;
  className?: string;
  isMathBlockOnly?: boolean;
}

export type MathToken = {
  type: 'text' | 'inline-math' | 'block-math' | 'code-block';
  value: string;
};

export type SemanticBlock =
  | { type: 'header'; level: number; text: string }
  | { type: 'callout'; icon: string; title: string; lines: string[] }
  | { type: 'list'; items: Array<{ kind: 'bullet' | 'number'; num?: string; text: string }> }
  | { type: 'paragraph'; lines: string[] }
  | { type: 'divider' };

// Bounded KaTeX HTML cache to avoid recompiling repeated formulas during SSE streaming
const MAX_KATEX_CACHE = 300;
const katexHtmlCache = new Map<string, string>();

const MAX_FORMULA_CHARS = 2000;
const MAX_CONTENT_CHARS = 30000;

function renderKatexCached(formula: string, displayMode: boolean): string | null {
  if (!formula || formula.length > MAX_FORMULA_CHARS) return null;
  const cacheKey = `${displayMode ? 'D' : 'I'}:${formula}`;
  const cached = katexHtmlCache.get(cacheKey);
  if (cached !== undefined) return cached;

  try {
    const html = katex.renderToString(formula, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      maxExpand: 100,
      maxSize: 50,
    });
    if (katexHtmlCache.size >= MAX_KATEX_CACHE) {
      const oldest = katexHtmlCache.keys().next().value;
      if (oldest !== undefined) katexHtmlCache.delete(oldest);
    }
    katexHtmlCache.set(cacheKey, html);
    return html;
  } catch {
    return null;
  }
}

/**
 * Full tokenizer (useful for structural analysis and inline/block inspection)
 */
export function parseMathTokens(content: string): MathToken[] {
  if (!content) return [];
  const tokens: MathToken[] = [];
  const regex = /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$(?:\\.|[^\$\\\n])+\$|\\\([\s\S]*?\\\))/g;

  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        value: content.slice(lastIndex, match.index),
      });
    }

    const matchText = match[0];

    if (matchText.startsWith('```')) {
      tokens.push({
        type: 'code-block',
        value: matchText.replace(/^```[a-z]*\n?|```$/g, ''),
      });
    } else if (matchText.startsWith('$$') || matchText.startsWith('\\[')) {
      tokens.push({
        type: 'block-math',
        value: matchText.replace(/^\$\$|\$\$$|^\\\[|\\\]$/g, '').trim(),
      });
    } else if (matchText.startsWith('$') || matchText.startsWith('\\(')) {
      tokens.push({
        type: 'inline-math',
        value: matchText.replace(/^\$|\$$|^\\\(|\\\)$/g, '').trim(),
      });
    }

    lastIndex = match.index + matchText.length;
  }

  if (lastIndex < content.length) {
    tokens.push({
      type: 'text',
      value: content.slice(lastIndex),
    });
  }

  return tokens;
}

/**
 * Outer block-only splitter: preserves inline math ($...$, \(...\)) inside prose/lists/headers
 * so lists and bold spans never break across inline formulas.
 */
function splitOuterBlocks(content: string): Array<{ type: 'text' | 'block-math' | 'code-block'; value: string }> {
  if (!content) return [];
  const segments: Array<{ type: 'text' | 'block-math' | 'code-block'; value: string }> = [];
  const regex = /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g;

  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    const matchText = match[0];
    if (matchText.startsWith('```')) {
      segments.push({
        type: 'code-block',
        value: matchText.replace(/^```[a-z]*\n?|```$/g, ''),
      });
    } else {
      segments.push({
        type: 'block-math',
        value: matchText.replace(/^\$\$|\$\$$|^\\\[|\\\]$/g, '').trim(),
      });
    }
    lastIndex = match.index + matchText.length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', value: content.slice(lastIndex) });
  }
  return segments;
}

export function groupTextBlocks(raw: string): SemanticBlock[] {
  const rawLines = raw.split('\n');
  const blocks: SemanticBlock[] = [];

  let currentList: Array<{ kind: 'bullet' | 'number'; num?: string; text: string }> | null = null;
  let currentPara: string[] = [];

  const flushPara = () => {
    if (currentPara.length > 0) {
      blocks.push({ type: 'paragraph', lines: [...currentPara] });
      currentPara = [];
    }
  };

  const flushList = () => {
    if (currentList && currentList.length > 0) {
      blocks.push({ type: 'list', items: [...currentList] });
      currentList = null;
    }
  };

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }

    if (line === '---' || line === '***') {
      flushPara();
      flushList();
      blocks.push({ type: 'divider' });
      continue;
    }

    if (line.startsWith('#')) {
      flushPara();
      flushList();
      const level = line.startsWith('### ') ? 3 : line.startsWith('## ') ? 2 : 1;
      const text = line.replace(/^#+\s*/, '');
      blocks.push({ type: 'header', level, text });
      continue;
    }

    if (/^(💡|⚠️|🎯|📝|>)\s*/.test(line)) {
      flushPara();
      flushList();
      const match = line.match(/^(💡|⚠️|🎯|📝|>)\s*(?:\*\*(.*?)\*\*:?\s*)?(.*)/);
      if (match) {
        const icon = match[1] === '>' ? '💡' : match[1];
        const title = match[2] || '';
        const body = match[3] || '';
        blocks.push({
          type: 'callout',
          icon,
          title,
          lines: [body ? (title ? body : `${title} ${body}`.trim()) : title || body],
        });
        continue;
      }
    }

    if (line.startsWith('* ') || line.startsWith('- ')) {
      flushPara();
      if (!currentList) currentList = [];
      currentList.push({
        kind: 'bullet',
        text: line.replace(/^[\*\-]\s+/, ''),
      });
      continue;
    }

    const numMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      flushPara();
      if (!currentList) currentList = [];
      currentList.push({
        kind: 'number',
        num: numMatch[1],
        text: numMatch[2],
      });
      continue;
    }

    flushList();
    currentPara.push(line);
  }

  flushPara();
  flushList();

  return blocks;
}

/**
 * Renders inline formatting (**bold**, `code`, and $inline math$ / \(...\)) together
 * inside a single text span without shattering surrounding semantic blocks.
 */
function renderInlineWithMath(text: string, depth: number = 0): React.ReactNode {
  if (depth > 2) return text;
  const boundedText = text.length > MAX_CONTENT_CHARS ? text.slice(0, MAX_CONTENT_CHARS) : text;
  const inlineRegex = /(\$(?:\\.|[^\$\\\n])+\$|\\\([\s\S]*?\\\)|\*\*[^\n*]+?\*\*|`[^`\n]+`)/g;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match;
  let keyCounter = 0;

  while ((match = inlineRegex.exec(boundedText)) !== null) {
    if (match.index > lastIdx) {
      parts.push(boundedText.slice(lastIdx, match.index));
    }

    const token = match[0];
    const k = `in-${keyCounter++}`;

    if (token.startsWith('$') || token.startsWith('\\(')) {
      const latex = token.replace(/^\$|\$$|^\\\(|\\\)$/g, '').trim();
      const html = renderKatexCached(latex, false);
      if (html) {
        parts.push(
          <span
            key={k}
            className="inline-block mx-0.5 font-serif align-baseline px-0.5"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } else {
        parts.push(
          <span key={k} className="font-mono text-[11px]">
            {latex}
          </span>
        );
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={k} className="font-bold text-slate-900">
          {renderInlineWithMath(token.slice(2, -2), depth + 1)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={k}
          className="px-1.5 py-0.5 bg-slate-100 text-[#D62839] font-mono text-[11px] rounded border border-slate-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < boundedText.length) {
    parts.push(boundedText.slice(lastIdx));
  }

  return parts.length === 1 ? parts[0] : parts;
}

/**
 * Cleanly renders text containing:
 * - Block math: $$ ... $$ or \[ ... \]
 * - Inline math: $ ... $ or \( ... \)
 * - Markdown bold (**text**), grouped lists, callout cards, headers, code blocks
 */
export const MathRenderer: React.FC<MathRendererProps> = ({
  content,
  className = '',
  isMathBlockOnly = false,
}) => {
  type OuterSegment =
    | { type: 'block-math' | 'code-block'; value: string }
    | { type: 'text'; value: string; blocks: SemanticBlock[] };

  const parsedSegments = useMemo<OuterSegment[] | null>(() => {
    if (isMathBlockOnly || !content) return null;
    return splitOuterBlocks(content).map((seg): OuterSegment =>
      seg.type === 'text'
        ? { type: 'text', value: seg.value, blocks: groupTextBlocks(seg.value) }
        : { type: seg.type === 'code-block' ? 'code-block' : 'block-math', value: seg.value }
    );
  }, [content, isMathBlockOnly]);

  if (isMathBlockOnly) {
    const cleanFormula = content.replace(/^\$\$|\$\$$|^\\\[|\\\]$/g, '').trim();
    const html = renderKatexCached(cleanFormula, true);
    if (html) {
      return (
        <div
          className={`overflow-x-auto py-2 my-1 text-center font-serif ${className}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return <pre className="font-mono text-xs bg-slate-100 p-2 rounded">{content}</pre>;
  }

  if (!parsedSegments) return null;

  return (
    <div className={`space-y-1 text-xs leading-relaxed ${className}`}>
      {parsedSegments.map((seg, idx) => {
        if (seg.type === 'block-math') {
          const html = renderKatexCached(seg.value, true);
          if (html) {
            return (
              <div
                key={`block-${idx}`}
                className="my-2.5 px-3 py-2 bg-gradient-to-r from-red-50/40 via-white to-red-50/40 border border-red-100 rounded-xl overflow-x-auto text-center shadow-xs"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
          return (
            <div key={`err-${idx}`} className="my-1 font-mono text-xs bg-red-50 p-2 rounded text-red-700">
              {seg.value}
            </div>
          );
        }

        if (seg.type === 'code-block') {
          return (
            <pre
              key={`code-${idx}`}
              className="p-3 my-2 bg-slate-900 text-emerald-400 font-mono text-xs rounded-xl overflow-x-auto border border-slate-800"
            >
              <code>{seg.value}</code>
            </pre>
          );
        }

        if (seg.type !== 'text') return null;

        return (
          <React.Fragment key={`text-${idx}`}>
            {seg.blocks.map((block, bIdx) => {
              const key = `t-${idx}-b-${bIdx}`;
              switch (block.type) {
                case 'header':
                  return (
                    <div key={key} className="mt-3.5 mb-1.5 flex items-center gap-2">
                      <span className="w-1.5 h-4 bg-[#D62839] rounded-full inline-block" />
                      <h4 className="font-bold text-sm text-[#A4161A] tracking-tight">
                        {renderInlineWithMath(block.text)}
                      </h4>
                    </div>
                  );

                case 'callout': {
                  const isWarning = block.icon === '⚠️';
                  const isSuccess = block.icon === '🎯';
                  const bg = isWarning
                    ? 'bg-amber-50/90 border-amber-200 text-amber-950 shadow-xs'
                    : isSuccess
                    ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950 shadow-xs'
                    : 'bg-red-50/70 border-red-200 text-slate-800 shadow-xs';

                  return (
                    <div key={key} className={`my-2 p-3.5 rounded-2xl border ${bg} text-xs space-y-1`}>
                      <div className="flex items-center gap-1.5 font-bold text-xs text-[#A4161A]">
                        <span>{block.icon}</span>
                        {block.title && <span>{renderInlineWithMath(block.title)}</span>}
                      </div>
                      <div className="leading-relaxed">
                        {block.lines.map((l, li) => (
                          <p key={li}>{renderInlineWithMath(l)}</p>
                        ))}
                      </div>
                    </div>
                  );
                }

                case 'list':
                  return (
                    <div
                      key={key}
                      className="my-2.5 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2 text-xs shadow-xs"
                    >
                      {block.items.map((item, iIdx) => (
                        <div key={iIdx} className="flex items-start gap-2.5">
                          {item.kind === 'number' ? (
                            <span className="w-5 h-5 rounded-full bg-[#FDECEE] text-[#D62839] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                              {item.num}
                            </span>
                          ) : (
                            <span className="text-[#D62839] font-bold text-sm leading-none mt-0.5">&bull;</span>
                          )}
                          <div className="flex-1 leading-relaxed text-slate-800">
                            {renderInlineWithMath(item.text)}
                          </div>
                        </div>
                      ))}
                    </div>
                  );

                case 'paragraph':
                  return (
                    <p key={key} className="my-1.5 leading-relaxed text-slate-700">
                      {block.lines.map((line, lIdx) => (
                        <React.Fragment key={lIdx}>
                          {renderInlineWithMath(line)}
                          {lIdx < block.lines.length - 1 && ' '}
                        </React.Fragment>
                      ))}
                    </p>
                  );

                case 'divider':
                  return <hr key={key} className="my-2.5 border-slate-200/70" />;
              }
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/**
 * Dedicated MathFormula card with KaTeX rendering and optional label
 */
export const MathFormulaCard: React.FC<{
  formula: string;
  label?: string;
  variant?: 'primary' | 'success' | 'amber' | 'neutral';
}> = ({ formula, label, variant = 'neutral' }) => {
  const normalizedLatex = useMemo(() => {
    const text = formula.trim().replace(/^\$\$|\$\$$/g, '').trim();
    if (text.includes('\\')) return text;

    return text
      .replace(/∫\s*/g, '\\int ')
      .replace(/·/g, ' \\cdot ')
      .replace(/dx/g, ' \\, dx')
      .replace(/dv/g, ' \\, dv')
      .replace(/du/g, ' \\, du')
      .replace(/sin\(/g, '\\sin(')
      .replace(/cos\(/g, '\\cos(')
      .replace(/tan\(/g, '\\tan(')
      .replace(/cot\(/g, '\\cot(')
      .replace(/lim/g, '\\lim')
      .replace(/\s*=>\s*|\s*⇒\s*/g, ' \\implies ')
      .replace(/\+\s*C/g, '+ C');
  }, [formula]);

  const html = useMemo(() => renderKatexCached(normalizedLatex, true), [normalizedLatex]);

  const variantStyles = {
    primary: 'bg-red-50/70 border-red-200 text-[#A4161A]',
    success: 'bg-[#E6F6EC] border-[#2E9E5B]/30 text-[#1B6F3D]',
    amber: 'bg-amber-50/80 border-amber-200 text-amber-900',
    neutral: 'bg-white border-slate-200 text-slate-800 shadow-sm',
  };

  return (
    <div className={`p-3.5 rounded-2xl border ${variantStyles[variant]} space-y-1 my-1.5`}>
      {label && <span className="text-[11px] font-bold uppercase tracking-wider block opacity-80">{label}</span>}
      {html ? (
        <div className="overflow-x-auto py-1 text-center font-serif" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="font-mono text-sm font-bold text-center py-1">{formula}</p>
      )}
    </div>
  );
};
