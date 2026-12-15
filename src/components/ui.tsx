import { ReactNode } from 'react';

export const Card = ({ title, children, style, className = '' }: { title?: string; children: ReactNode; style?: React.CSSProperties; className?: string }) => (
  <div className={'card ' + className} style={style}>{title && <b style={{ fontSize: 16 }}>{title}</b>}{children}</div>
);
export const Msg = ({ text, error }: { text: string; error?: boolean }) => <div className="toast" style={error ? { color: 'var(--bad)' } : undefined}>{text}</div>;
export const Pgrid = ({ children }: { children: ReactNode }) => <div className="pgrid">{children}</div>;
export const Tabs = ({ items, value, onChange }: { items: { k: string; t: string }[]; value: string; onChange: (k: string) => void }) => (
  <div className="seg" style={{ maxWidth: 780, marginBottom: 14, flexWrap: 'wrap' }}>{items.map((i) => <button key={i.k} aria-pressed={value === i.k} onClick={() => onChange(i.k)}>{i.t}</button>)}</div>
);
export const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export type Column<T> = { h: string; r: (x: T, i: number) => ReactNode; n?: boolean };
export function Tbl<T>({ list, cols, empty }: { list: T[]; cols: Column<T>[]; empty?: string }) {
  if (!list.length && empty) return <div className="card empty">{empty}</div>;
  return (
    <div className="wrap"><table>
      <thead><tr>{cols.map((c, i) => <th key={i} className={c.n ? 'n' : ''}>{c.h}</th>)}</tr></thead>
      <tbody>{list.map((x, i) => <tr key={i}>{cols.map((c, j) => <td key={j} className={c.n ? 'n' : ''}>{c.r(x, i)}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
export const Thumb = ({ url, emoji = '📦' }: { url?: string; emoji?: string }) => (
  <span className="th" style={{ background: 'var(--bg)', overflow: 'hidden' }}>{url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : emoji}</span>
);
