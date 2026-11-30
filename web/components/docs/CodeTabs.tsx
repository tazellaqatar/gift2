'use client';

import { useState } from 'react';

import { CodeBlock } from './CodeBlock';

export interface CodeTab {
  label: string;
  code: string;
  language?: string;
}

export function CodeTabs({ tabs }: { tabs: CodeTab[] }) {
  const [active, setActive] = useState(0);
  const selected = tabs[active] ?? tabs[0];

  return (
    <div>
      <div className="code-tabs" role="tablist">
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            type="button"
            role="tab"
            aria-selected={index === active}
            className="code-tab"
            onClick={() => setActive(index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {selected ? (
        <CodeBlock code={selected.code} language={selected.language} title={selected.label} />
      ) : null}
    </div>
  );
}
