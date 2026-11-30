'use client';

import { useState } from 'react';

export interface SidebarGroup {
  title: string;
  links: { href: string; label: string }[];
}

export function DocsSidebar({ groups }: { groups: SidebarGroup[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="docs-toc-mobile"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        On this page
      </button>
      <aside className={`docs-sidebar${open ? ' is-open' : ''}`}>
        {groups.map((group) => (
          <nav className="docs-sidebar-group docs-nav" key={group.title}>
            <span className="docs-sidebar-title">{group.title}</span>
            {group.links.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            ))}
          </nav>
        ))}
      </aside>
    </>
  );
}
