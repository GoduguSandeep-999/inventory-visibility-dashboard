/**
 * pages/ai/AnswerText.tsx
 * Renders AI text safely: plain text only, never HTML. Lines starting with "- " become a bullet
 * list; other lines become paragraphs. Because the text is placed as React text (not innerHTML),
 * nothing in an answer can inject markup or scripts into the page.
 */
import type { ReactNode } from 'react';

export function AnswerText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = () => {
    if (bullets.length > 0) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('- ') || line.startsWith('• ')) {
      bullets.push(line.slice(2).replace(/\*\*/g, ''));
    } else {
      flushBullets();
      if (line) blocks.push(<p key={`p-${blocks.length}`}>{line.replace(/\*\*/g, '')}</p>);
    }
  }
  flushBullets();

  return <div className="space-y-2 text-sm leading-6 text-slate-800">{blocks}</div>;
}
