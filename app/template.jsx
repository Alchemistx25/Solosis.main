'use client';

// template.jsx remounts on every navigation (layout.jsx does not), which is
// what makes a CSS entry animation fire per route without any library or the
// experimental View Transitions flag.
export default function Template({ children }) {
  return <div className="route-shell">{children}</div>;
}
