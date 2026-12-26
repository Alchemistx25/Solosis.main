import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { addAdmin, removeAdmin, setHandled } from './actions';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

// Rendered on the server, where the timezone is UTC on Vercel but local in
// dev. Stamping the zone explicitly keeps the two from disagreeing silently.
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : `${DATE_FORMAT.format(date)} UTC`;
}

export default async function AdminPage({ searchParams }) {
  const params = await searchParams;
  const filter = params?.filter === 'unhandled' ? 'unhandled' : 'all';
  const error = typeof params?.error === 'string' ? params.error : '';

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  // The middleware redirects signed-out visitors, but the page never relies on
  // that: middleware is a convenience, not the authorization boundary.
  if (!claims?.sub) {
    return (
      <Denied title="Sign in required">
        <p>Sign in with an admin account to open this page.</p>
        <Link className="button" href="/signin?next=%2Fadmin">
          Sign in
        </Link>
      </Denied>
    );
  }

  const { data: isAdmin, error: adminCheckError } = await supabase.rpc('is_admin');

  if (adminCheckError) {
    return (
      <Denied title="Could not verify access">
        <p>{adminCheckError.message}</p>
        <p className="admin-hint">
          If the database has not been set up yet, run the migration in
          supabase/migrations/0001_init.sql, then <code>npm run seed:admins</code>.
        </p>
      </Denied>
    );
  }

  if (!isAdmin) {
    return (
      <Denied title="No admin access">
        <p>
          You are signed in as <strong>{claims.email}</strong>, which is not on the admin list.
        </p>
        <form action="/auth/signout" method="post">
          <button className="button secondary" type="submit">
            Sign out
          </button>
        </form>
      </Denied>
    );
  }

  let query = supabase
    .from('messages')
    .select('id, name, email, project_type, details, discord_sent, email_sent, handled_at, handled_by, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (filter === 'unhandled') query = query.is('handled_at', null);

  // Counted in the database, not from `rows`. Deriving them from the loaded
  // page made both numbers lie: the list is capped at 100 and may be filtered,
  // so "Not handled" only ever counted what happened to be on screen, and in
  // the unhandled view it was identical to the total by construction.
  const countOf = (build) =>
    build(supabase.from('messages').select('id', { count: 'exact', head: true }));

  const [
    { data: messages, error: messagesError },
    { data: admins, error: adminsError },
    { count: totalCount },
    { count: openTotal },
    { count: failedTotal },
  ] = await Promise.all([
    query,
    supabase.from('admins').select('email, added_by, created_at').order('created_at'),
    countOf((q) => q),
    countOf((q) => q.is('handled_at', null)),
    countOf((q) => q.eq('discord_sent', false)),
  ]);

  const rows = messages ?? [];

  return (
    <section className="page admin" data-page aria-labelledby="admin-title">
      <div className="wrap">
        <div className="page-intro">
          <p className="eyebrow">Admin</p>
          <h1 id="admin-title">Enquiries.</h1>
          <p>
            Signed in as {claims.email}.{' '}
            {rows.length === 100
              ? 'Showing the 100 most recent messages.'
              : `Showing ${rows.length} ${filter === 'unhandled' ? 'open' : ''} message${rows.length === 1 ? '' : 's'}.`.replace('  ', ' ')}
          </p>
        </div>

        {error ? (
          <p className="status status-error admin-alert" role="alert">
            {error}
          </p>
        ) : null}

        <div className="admin-stats">
          <div className="admin-stat">
            <span className="admin-stat-value">{totalCount ?? rows.length}</span>
            <span className="admin-stat-label">Total messages</span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat-value">{openTotal ?? 0}</span>
            <span className="admin-stat-label">Not handled</span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat-value">{failedTotal ?? 0}</span>
            <span className="admin-stat-label">Discord failed</span>
          </div>
        </div>

        <div className="admin-filters" role="group" aria-label="Filter messages">
          <Link className="admin-filter" href="/admin" aria-current={filter === 'all' ? 'true' : undefined}>
            All
          </Link>
          <Link
            className="admin-filter"
            href="/admin?filter=unhandled"
            aria-current={filter === 'unhandled' ? 'true' : undefined}
          >
            Not handled
          </Link>
        </div>

        {messagesError ? (
          <p className="status status-error" role="alert">
            Could not load messages: {messagesError.message}
          </p>
        ) : rows.length === 0 ? (
          <p className="admin-empty">
            {filter === 'unhandled' ? 'Nothing outstanding.' : 'No messages yet.'}
          </p>
        ) : (
          <ul className="admin-list">
            {rows.map((row) => (
              <li className="admin-row" key={row.id} data-handled={row.handled_at ? 'true' : undefined}>
                <div className="admin-row-head">
                  <div>
                    <h2 className="admin-row-name">{row.name}</h2>
                    <p className="admin-row-meta">
                      <a href={`mailto:${row.email}`}>{row.email}</a>
                      {' · '}
                      {row.project_type}
                      {' · '}
                      {formatDate(row.created_at)}
                    </p>
                  </div>
                  <div className="admin-row-tags">
                    {row.handled_at ? (
                      <span className="tag tag-done">Handled</span>
                    ) : (
                      <span className="tag tag-open">Open</span>
                    )}
                    {row.discord_sent ? null : <span className="tag tag-warn">Discord failed</span>}
                  </div>
                </div>

                {/* <details> keeps long enquiries collapsed without any client JS. */}
                <details className="admin-details">
                  <summary>Read message</summary>
                  <p className="admin-body">{row.details}</p>
                </details>

                <div className="admin-row-actions">
                  <form action={setHandled}>
                    <input type="hidden" name="filter" value={filter} />
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="handled" value={row.handled_at ? 'false' : 'true'} />
                    <button className="button secondary small" type="submit">
                      {row.handled_at ? 'Reopen' : 'Mark handled'}
                    </button>
                  </form>
                  <a className="button secondary small" href={`mailto:${row.email}`}>
                    Reply
                  </a>
                  {row.handled_at ? (
                    <span className="admin-row-note">
                      by {row.handled_by || 'unknown'} · {formatDate(row.handled_at)}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="admin-admins">
          <h2>Admin access</h2>
          <p>
            Anyone listed here can open this panel after signing in with that Google account.
          </p>

          {adminsError ? (
            <p className="status status-error" role="alert">
              Could not load the admin list: {adminsError.message}
            </p>
          ) : (
            <ul className="admin-chips">
              {(admins ?? []).map((admin) => (
                <li className="admin-chip" key={admin.email}>
                  <span>{admin.email}</span>
                  {admin.email.toLowerCase() === (claims.email || '').toLowerCase() ? (
                    <span className="admin-chip-self">you</span>
                  ) : (
                    <form action={removeAdmin}>
                      <input type="hidden" name="filter" value={filter} />
                      <input type="hidden" name="email" value={admin.email} />
                      <button
                        className="admin-chip-remove"
                        type="submit"
                        aria-label={`Remove ${admin.email}`}
                      >
                        &times;
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}

          <form className="admin-add" action={addAdmin}>
            <input type="hidden" name="filter" value={filter} />
            <label>
              Add an admin
              <input name="email" type="email" placeholder="name@example.com" required maxLength={254} />
            </label>
            <button className="button" type="submit">
              Add
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

function Denied({ title, children }) {
  return (
    <section className="page admin-denied" data-page>
      <div className="wrap">
        <div className="signin-panel">
          <p className="eyebrow">Admin</p>
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </section>
  );
}
