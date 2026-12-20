import type { ReactNode } from 'react';

function renderInlineFormatting(text: string, depth = 0, inverse = false): ReactNode[] {
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s*)\]]+)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const codeCls = inverse
    ? 'rounded bg-white/12 px-1.5 py-0.5 font-mono text-[0.85em] text-inherit'
    : 'rounded bg-[#082B22]/8 px-1.5 py-0.5 font-mono text-[0.85em] text-[#082B22]';
  const strongCls = inverse ? 'font-semibold text-inherit' : 'font-semibold text-[#082B22]';
  const emCls = inverse ? 'italic opacity-85' : 'italic text-[#202820]/80';
  const linkCls = inverse
    ? 'font-medium underline underline-offset-2 opacity-90 hover:opacity-100'
    : 'font-medium text-[#145C46] underline underline-offset-2 hover:text-[#082B22]';

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={match.index} className={codeCls}>
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**') && depth < 3) {
      parts.push(
        <strong key={match.index} className={strongCls}>
          {renderInlineFormatting(token.slice(2, -2), depth + 1, inverse)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && depth < 3) {
      parts.push(
        <em key={match.index} className={emCls}>
          {renderInlineFormatting(token.slice(1, -1), depth + 1, inverse)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const mdMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (mdMatch) {
        parts.push(
          <a
            key={match.index}
            href={mdMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className={linkCls}
          >
            {mdMatch[1]}
          </a>,
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('http')) {
      const cleanedUrl = token.replace(/[.,;:!?]+$/, '');
      const trailingPunct = token.slice(cleanedUrl.length);
      parts.push(
        <a
          key={match.index}
          href={cleanedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={linkCls}
        >
          {cleanedUrl}
        </a>,
      );
      if (trailingPunct) {
        parts.push(trailingPunct);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function FormattedText({
  content,
  inverse = true,
}: {
  content: string;
  inverse?: boolean;
}) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-1.5">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={`code-${segIdx}`}
              className={
                inverse
                  ? 'my-2 overflow-x-auto rounded-xl border border-white/15 bg-black/40 p-3 font-mono text-xs leading-relaxed text-inherit'
                  : 'my-2 overflow-x-auto rounded-xl bg-[#082B22] p-3 font-mono text-xs leading-relaxed text-[#F5EFE2]'
              }
            >
              <code>{inner.trimEnd()}</code>
            </pre>
          );
        }

        const lines = segment.split('\n');
        return lines.map((line, idx) => {
          const key = `${segIdx}-${idx}`;
          const trimmed = line.trim();
          if (trimmed === '---' || trimmed === '***') {
            return (
              <hr
                key={key}
                className={inverse ? 'my-2 border-white/15' : 'my-2 border-[#145C46]/15'}
              />
            );
          }
          if (trimmed === '') {
            return <div key={key} className="h-1" />;
          }
          const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
          if (headingMatch) {
            return (
              <h3
                key={key}
                className={
                  inverse
                    ? 'pt-1 text-sm font-semibold text-inherit'
                    : 'pt-1 text-sm font-semibold text-[#082B22]'
                }
              >
                {renderInlineFormatting(headingMatch[1], 0, inverse)}
              </h3>
            );
          }
          const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
          if (bulletMatch) {
            return (
              <div key={key} className="flex items-start gap-2 pl-1">
                <span
                  className={
                    inverse
                      ? 'mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-65'
                      : 'mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#145C46]/70'
                  }
                />
                <span>{renderInlineFormatting(bulletMatch[1], 0, inverse)}</span>
              </div>
            );
          }
          return <p key={key}>{renderInlineFormatting(line, 0, inverse)}</p>;
        });
      })}
    </div>
  );
}
