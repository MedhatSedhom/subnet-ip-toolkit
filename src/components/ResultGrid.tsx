import { useState } from 'react';

export interface Row {
  label: string;
  value: string | number | null;
  mono?: boolean;
  hint?: string;
}

/** Label / value pairs with a copy button on each value. */
export function ResultGrid({ rows }: { rows: Row[] }) {
  return (
    <dl className="result-grid">
      {rows.map((row) => (
        <div key={row.label} className="result-row">
          <dt title={row.hint}>{row.label}</dt>
          <dd className={row.mono ? 'mono' : undefined}>
            <span>{row.value === null ? '—' : String(row.value)}</span>
            {row.value !== null && <CopyButton text={String(row.value)} label={row.label} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        } catch {
          // Clipboard can be blocked (e.g. http or permissions); nothing else to do.
        }
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function ErrorMessage({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p className="error" role="alert">
      {error}
    </p>
  );
}

/** Runs a calculation and returns either its value or the error message. */
export function attempt<T>(fn: () => T): { value: T | null; error: string | null } {
  try {
    return { value: fn(), error: null };
  } catch (e) {
    return { value: null, error: e instanceof Error ? e.message : String(e) };
  }
}
