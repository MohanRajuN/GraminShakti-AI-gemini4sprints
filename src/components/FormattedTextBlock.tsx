/**
 * ============================================================================
 * FEATURE: Safe Inline Markdown-Lite React Text Formatter
 * ============================================================================
 * Converts lightweight Gemini output formatting (`**bold**` emphasis and
 * `* ` / `- ` bullet lines) into clean, accessible React elements without any
 * raw HTML injection (`dangerouslySetInnerHTML` is never used).
 *
 * Use Cases:
 * 1. Rendering live Google Search Grounded advisories with crisp headings and
 *    bulleted regional mandi / weather updates.
 * 2. Rendering multi-turn FPO Advisor chatbot responses cleanly across English,
 *    Hindi, Kannada, and Marathi without visible raw `**` tokens.
 * ============================================================================
 */

import type { ReactNode } from 'react';

interface FormattedTextBlockProps {
  text: string;
  className?: string;
}

/**
 * Splits a single line of text on `**bold**` spans and returns React nodes
 * with `<strong>` tags for emphasized segments.
 *
 * @param line - Single line of plain or markdown-lite text.
 * @param keyPrefix - Stable React key prefix.
 * @returns Array of React nodes.
 */
function renderInlineBold(line: string, keyPrefix: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
  });
}

/**
 * Renders multi-line Gemini advisory or chatbot text into structured paragraphs
 * and clean bullet lists using safe React elements only.
 *
 * @param props - Raw text string and optional container CSS classes.
 * @returns Formatted text JSX element.
 */
export function FormattedTextBlock({ text, className = '' }: FormattedTextBlockProps) {
  const rawLines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {rawLines.map((line, index) => {
        const isBullet = /^[-*•]\s+/.test(line);
        const cleaned = isBullet ? line.replace(/^[-*•]\s+/, '') : line;

        if (isBullet) {
          return (
            <div key={`line-${index}`} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 rounded-full bg-teal-700 shrink-0"
              />
              <p className="leading-relaxed">{renderInlineBold(cleaned, `b-${index}`)}</p>
            </div>
          );
        }

        return (
          <p key={`line-${index}`} className="leading-relaxed">
            {renderInlineBold(cleaned, `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
