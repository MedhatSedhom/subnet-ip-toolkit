import { useState } from 'react';
import { parseNetworkList, summarize } from '../lib/summarize';
import { attempt, CopyButton, ErrorMessage } from './ResultGrid';

const START = `10.10.0.0/24
10.10.1.0/24
10.10.2.0/24
10.10.3.0/24
10.10.5.0/24`;

export function RouteSummarizer() {
  const [text, setText] = useState(START);
  const { value: result, error } = attempt(() => summarize(parseNetworkList(text)));
  return (
    <section aria-labelledby="summary-title">
      <h2 id="summary-title">Route summarization</h2>
      <p className="lead">
        Paste networks (one per line). You get the exact aggregate with no extra addresses, and the single summary route
        that covers all of them, with how many extra addresses it would include.
      </p>
      <label className="field">
        Networks
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </label>
      <ErrorMessage error={error} />
      {result && (
        <div className="columns">
          <div className="panel">
            <h3>Exact aggregate</h3>
            <p className="muted small">
              {result.inputCount} networks become {result.aggregated.length} route{result.aggregated.length === 1 ? '' : 's'}.
            </p>
            <pre className="mono">{result.aggregated.join('\n')}</pre>
            <CopyButton text={result.aggregated.join('\n')} label="exact aggregate" />
          </div>
          <div className="panel">
            <h3>Single summary route</h3>
            <p className="big mono">{result.supernet}</p>
            <p className={result.extraAddresses ? 'warn' : 'muted small'}>
              {result.extraAddresses
                ? `Also covers ${result.extraAddresses.toLocaleString('en-US')} addresses that were not in your list. Make sure they are not used elsewhere.`
                : 'Covers exactly your networks, nothing extra.'}
            </p>
            <CopyButton text={result.supernet} label="summary route" />
          </div>
        </div>
      )}
    </section>
  );
}
