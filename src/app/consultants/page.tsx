'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import NavBar from '@/components/NavBar';
import PageHeader from '@/components/PageHeader';
import clsx from 'clsx';

type KeywordType = 'FORMATION' | 'RIG_TYPE' | 'SKILL' | 'CERTIFICATION' | 'SOFTWARE';

interface Keyword {
  id: string;
  label: string;
  type: KeywordType;
}

interface Consultant {
  id: string;
  firstName: string;
  lastName: string;
  title: string | null;
  status: string;
  discipline: string;
  workingStatus: string;
  currentClient: { name: string } | null;
  currentRig: string | null;
  location: string | null;
  yearsExperience: number | null;
  email: string | null;
  userId: string | null;
  keywords: { keyword: Keyword; source: string }[];
}

const TYPE_LABELS: Record<KeywordType, string> = {
  FORMATION: 'Formations',
  RIG_TYPE: 'Rig Types',
  SKILL: 'Skills',
  CERTIFICATION: 'Certifications',
  SOFTWARE: 'Software',
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function ConsultantsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [matchMode, setMatchMode] = useState<'any' | 'all'>('any');
  const [keywordFilter, setKeywordFilter] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<KeywordType>>(new Set());
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [clientId, setClientId] = useState('');
  const [workingStatus, setWorkingStatus] = useState('');
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [sortBy, setSortBy] = useState<'name' | 'newest' | 'updated'>('name');
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [composeOpen, setComposeOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  // Load full keyword taxonomy once, for the toggle panel
  useEffect(() => {
    fetch('/api/keywords')
      .then((r) => r.json())
      .then((d) => setKeywords(d.keywords || []));
  }, []);

  // Load the client company list once, for the "which company" filter
  useEffect(() => {
    fetch('/api/admin/clients')
      .then((r) => r.json())
      .then((d) => setClients(d.clients || []));
  }, []);

  const buildParams = useCallback(
    (pageArg: number) => {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (status) params.set('status', status);
      if (discipline) params.set('discipline', discipline);
      if (clientId) params.set('clientId', clientId);
      if (workingStatus) params.set('workingStatus', workingStatus);
      if (selected.size > 0) params.set('keywordIds', Array.from(selected).join(','));
      params.set('matchMode', matchMode);
      params.set('sortBy', sortBy);
      params.set('page', String(pageArg));
      return params;
    },
    [query, status, discipline, clientId, workingStatus, selected, matchMode, sortBy]
  );

  const runSearch = useCallback(() => {
    setLoading(true);
    const params = buildParams(1);

    fetch(`/api/consultants?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setConsultants(d.consultants || []);
        setTotal(d.total ?? (d.consultants || []).length);
        setPage(1);
      })
      .finally(() => setLoading(false));
  }, [buildParams]);

  async function loadMore() {
    setLoadingMore(true);
    const nextPage = page + 1;
    const params = buildParams(nextPage);
    const res = await fetch(`/api/consultants?${params.toString()}`);
    const d = await res.json();
    setConsultants((prev) => [...prev, ...(d.consultants || [])]);
    setPage(nextPage);
    setLoadingMore(false);
  }

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(runSearch, 300); // debounce toggles/search
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, matchMode, status, discipline, clientId, workingStatus, sortBy]);

  function toggleKeyword(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleCategory(type: KeywordType) {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      next.has(type) ? next.delete(type) : next.add(type);
      return next;
    });
  }

  function jumpToLetter(letter: string) {
    document.getElementById(`consultant-letter-${letter}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleChecked(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (checkedIds.size === consultants.length) {
      setCheckedIds(new Set());
    } else {
      setCheckedIds(new Set(consultants.map((c) => c.id)));
    }
  }

  const grouped = keywords.reduce<Record<string, Keyword[]>>((acc, kw) => {
    (acc[kw.type] ||= []).push(kw);
    return acc;
  }, {});

  const filterActive = keywordFilter.trim().length > 0;
  const matchesFilter = (label: string) => label.toLowerCase().includes(keywordFilter.trim().toLowerCase());

  // Letters present at the start of each consultant's last name, in the order they first
  // appear - only meaningful while sorted by name, which is when the jump strip is shown.
  const lettersPresent = new Set(
    sortBy === 'name' ? consultants.map((c) => c.lastName[0]?.toUpperCase()).filter(Boolean) : []
  );
  const seenLetters = new Set<string>();

  return (
    <div>
      <NavBar />
      <PageHeader title="Consultants" subtitle="Search and filter your consultant roster by formation, rig type, skill, and more." />
      <main className="mx-auto max-w-7xl gap-6 px-6 py-8 lg:flex">
        {/* Filter sidebar */}
        <aside className="mb-6 w-full shrink-0 lg:mb-0 lg:w-72">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Keyword Filters</h2>
              <div className="flex rounded-md border border-slate-200 text-xs">
                <button
                  onClick={() => setMatchMode('any')}
                  className={clsx('px-2 py-1', matchMode === 'any' ? 'bg-gold-500 text-brand-900' : 'text-slate-600')}
                >
                  Any
                </button>
                <button
                  onClick={() => setMatchMode('all')}
                  className={clsx('px-2 py-1', matchMode === 'all' ? 'bg-gold-500 text-brand-900' : 'text-slate-600')}
                >
                  All
                </button>
              </div>
            </div>

            <input
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              placeholder="Filter keywords…"
              className="mb-4 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-brand-600 focus:outline-none"
            />

            {Object.entries(TYPE_LABELS).map(([type, label]) => {
              const all = grouped[type] || [];
              const visible = filterActive ? all.filter((kw) => matchesFilter(kw.label)) : all;
              if (filterActive && visible.length === 0) return null;

              const selectedCount = all.filter((kw) => selected.has(kw.id)).length;
              const isOpen = filterActive || openCategories.has(type as KeywordType);

              return (
                <div key={type} className="mb-2 border-b border-slate-100 pb-2 last:border-0">
                  <button
                    onClick={() => toggleCategory(type as KeywordType)}
                    className="flex w-full items-center justify-between py-1 text-left"
                  >
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {label}
                      {selectedCount > 0 && (
                        <span className="ml-1.5 rounded-full bg-gold-500 px-1.5 py-0.5 text-[10px] font-bold text-brand-900">
                          {selectedCount}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-slate-400">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {visible.map((kw) => (
                        <button
                          key={kw.id}
                          onClick={() => toggleKeyword(kw.id)}
                          className={clsx(
                            'rounded-full border px-2.5 py-1 text-xs',
                            selected.has(kw.id)
                              ? 'border-gold-500 bg-gold-500 text-brand-900'
                              : 'border-slate-300 text-slate-600 hover:border-brand-600'
                          )}
                        >
                          {kw.label}
                        </button>
                      ))}
                      {visible.length === 0 && <p className="text-xs text-slate-400">None yet</p>}
                    </div>
                  )}
                </div>
              );
            })}

            {selected.size > 0 && (
              <button onClick={() => setSelected(new Set())} className="text-xs text-brand-700 hover:underline">
                Clear all filters
              </button>
            )}
          </div>
        </aside>

        {/* Results */}
        <section className="flex-1 lg:flex lg:gap-4">
        <div className="flex-1">
          <div className="mb-4 flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
              placeholder="Search name, title, location…"
              className="min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="BENCH">Bench</option>
              <option value="PLACED">Placed</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All disciplines</option>
              <option value="DRILLING">Drilling</option>
              <option value="COMPLETIONS">Completions</option>
              <option value="LEASE_CONSTRUCTION">Lease Construction</option>
              <option value="ALL">All / Multiple</option>
            </select>
            <select
              value={workingStatus}
              onChange={(e) => setWorkingStatus(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Working or Available</option>
              <option value="WORKING">Working</option>
              <option value="AVAILABLE">Available</option>
            </select>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">All companies</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'newest' | 'updated')}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="name">Name (A–Z)</option>
              <option value="newest">Recently Added</option>
              <option value="updated">Recently Updated</option>
            </select>
            <button
              onClick={runSearch}
              className="rounded-lg bg-gold-500 px-4 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600"
            >
              Search
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : consultants.length === 0 ? (
            <p className="text-sm text-slate-500">No consultants match these filters.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={checkedIds.size > 0 && checkedIds.size === consultants.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Select all {consultants.length} shown
                </label>
                {checkedIds.size > 0 && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setInviteOpen(true)}
                      className="rounded-lg bg-slate-100 px-4 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-200"
                    >
                      Send Invite Links ({checkedIds.size})
                    </button>
                    <button
                      onClick={() => setComposeOpen(true)}
                      className="rounded-lg bg-gold-500 px-4 py-1.5 text-sm font-bold text-brand-900 hover:bg-gold-600"
                    >
                      Message Selected ({checkedIds.size})
                    </button>
                  </div>
                )}
              </div>

              {consultants.map((c) => {
                const letter = c.lastName[0]?.toUpperCase();
                const isFirstForLetter = letter && !seenLetters.has(letter);
                if (isFirstForLetter) seenLetters.add(letter);

                return (
                <div
                  key={c.id}
                  id={isFirstForLetter ? `consultant-letter-${letter}` : undefined}
                  className="flex items-start gap-3 scroll-mt-4"
                >
                  <input
                    type="checkbox"
                    checked={checkedIds.has(c.id)}
                    onChange={() => toggleChecked(c.id)}
                    className="mt-5 h-4 w-4 shrink-0 rounded border-slate-300"
                  />
                  <Link
                    href={`/consultants/${c.id}`}
                    className="block flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-gold-500"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-900">
                          {c.firstName} {c.lastName}
                        </p>
                        <p className="text-sm text-slate-500">
                          {c.title || 'No title'} {c.location ? `· ${c.location}` : ''}{' '}
                          {c.yearsExperience ? `· ${c.yearsExperience} yrs` : ''}
                        </p>
                        <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                          {c.discipline === 'DRILLING' && 'Drilling'}
                          {c.discipline === 'COMPLETIONS' && 'Completions'}
                          {c.discipline === 'LEASE_CONSTRUCTION' && 'Lease Construction'}
                          {c.discipline === 'ALL' && 'All / Multiple'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={clsx(
                            'rounded-full px-2.5 py-1 text-xs font-medium',
                            c.workingStatus === 'WORKING' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                          )}
                        >
                          {c.workingStatus === 'WORKING'
                            ? `Working${c.currentClient ? ` · ${c.currentClient.name}` : ''}${c.currentRig ? ` (${c.currentRig})` : ''}`
                            : 'Available'}
                        </span>
                        <span
                          className={clsx(
                            'rounded-full px-2.5 py-1 text-xs font-medium',
                            c.status === 'ACTIVE' && 'bg-green-100 text-green-700',
                            c.status === 'BENCH' && 'bg-amber-100 text-amber-700',
                            c.status === 'PLACED' && 'bg-blue-100 text-blue-700',
                            c.status === 'INACTIVE' && 'bg-slate-100 text-slate-500'
                          )}
                        >
                          {c.status}
                        </span>
                      </div>
                    </div>
                    {c.keywords.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {c.keywords.slice(0, 8).map((k) => (
                          <span
                            key={k.keyword.id}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                          >
                            {k.keyword.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                </div>
                );
              })}

              {consultants.length < total && (
                <div className="pt-2 text-center">
                  <button
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                  >
                    {loadingMore ? 'Loading…' : `Load More (${total - consultants.length} remaining)`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {sortBy === 'name' && consultants.length > 0 && (
          <div className="mt-4 hidden shrink-0 lg:mt-0 lg:block">
            <div className="sticky top-4 flex flex-col items-center gap-0.5 rounded-full border border-slate-200 bg-white px-1 py-2 shadow-sm">
              {ALPHABET.map((letter) => (
                <button
                  key={letter}
                  onClick={() => jumpToLetter(letter)}
                  disabled={!lettersPresent.has(letter)}
                  className={clsx(
                    'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold',
                    lettersPresent.has(letter)
                      ? 'text-brand-700 hover:bg-gold-500 hover:text-brand-900'
                      : 'text-slate-300'
                  )}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        )}
        </section>
      </main>

      {composeOpen && (
        <ComposeModal
          consultants={consultants.filter((c) => checkedIds.has(c.id))}
          onClose={() => setComposeOpen(false)}
          onSent={() => {
            setComposeOpen(false);
            setCheckedIds(new Set());
          }}
        />
      )}

      {inviteOpen && (
        <InviteModal
          consultants={consultants.filter((c) => checkedIds.has(c.id))}
          onClose={() => setInviteOpen(false)}
          onSent={() => {
            setInviteOpen(false);
            setCheckedIds(new Set());
          }}
        />
      )}
    </div>
  );
}

function InviteModal({
  consultants,
  onClose,
  onSent,
}: {
  consultants: Consultant[];
  onClose: () => void;
  onSent: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<{ name: string; status: string; message: string }[] | null>(null);

  const alreadyHaveLogin = consultants.filter((c) => c.userId);
  const noEmail = consultants.filter((c) => !c.userId && !c.email);
  const eligible = consultants.filter((c) => !c.userId && c.email);

  async function handleSend() {
    setSending(true);
    setError('');

    const res = await fetch('/api/admin/consultants/bulk-invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consultantIds: consultants.map((c) => c.id) }),
    });
    const data = await res.json();
    setSending(false);

    if (!res.ok) {
      setError(data.error || 'Something went wrong');
      return;
    }
    setResults(data.results);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        {results ? (
          <div>
            <h2 className="mb-2 text-lg font-semibold text-green-700">Sent!</h2>
            <p className="mb-3 text-sm text-slate-600">
              Sent {results.filter((r) => r.status === 'sent').length} invite link(s).
            </p>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-xs">
              {results.map((r, i) => (
                <li
                  key={i}
                  className={
                    r.status === 'error' ? 'text-red-700' : r.status === 'skipped' ? 'text-slate-400' : 'text-slate-600'
                  }
                >
                  <span className="font-medium">{r.name}</span>: {r.message}
                </li>
              ))}
            </ul>
            <button
              onClick={onSent}
              className="mt-4 w-full rounded-lg bg-gold-500 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <h2 className="mb-1 text-lg font-semibold text-brand-900">Send Invite Links</h2>
            <p className="mb-4 text-sm text-slate-500">
              Sends each consultant an email with their own link to set a password and access
              their profile — the same link "Copy invite link" gives you on a profile page, just
              for everyone selected at once.
            </p>
            <ul className="mb-4 space-y-1 text-sm text-slate-600">
              <li>
                <span className="font-medium text-slate-800">{eligible.length}</span> will get an
                invite email
              </li>
              {alreadyHaveLogin.length > 0 && (
                <li className="text-slate-400">
                  {alreadyHaveLogin.length} skipped — already has a login
                </li>
              )}
              {noEmail.length > 0 && (
                <li className="text-amber-600">{noEmail.length} skipped — no email on file</li>
              )}
            </ul>
            {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                onClick={handleSend}
                disabled={sending || eligible.length === 0}
                className="flex-1 rounded-lg bg-gold-500 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600 disabled:opacity-50"
              >
                {sending ? 'Sending…' : `Send to ${eligible.length}`}
              </button>
              <button
                onClick={onClose}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ComposeModal({
  consultants,
  onClose,
  onSent,
}: {
  consultants: Consultant[];
  onClose: () => void;
  onSent: () => void;
}) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ sentCount: number; failed: string[]; skipped: string[] } | null>(null);
  const [staff, setStaff] = useState<{ id: string; name: string; email: string }[]>([]);
  const [ccIds, setCcIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch('/api/admin/staff')
      .then((r) => r.json())
      .then((d) => setStaff(d.staff || []));
  }, []);

  function toggleCc(id: string) {
    setCcIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSend() {
    if (!subject.trim() || !message.trim()) {
      setError('Please fill in both a subject and a message.');
      return;
    }
    setSending(true);
    setError('');

    const res = await fetch('/api/admin/consultants/bulk-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consultantIds: consultants.map((c) => c.id),
        subject,
        message,
        ccEmails: staff.filter((s) => ccIds.has(s.id)).map((s) => s.email),
      }),
    });
    const data = await res.json();
    setSending(false);

    if (!res.ok) {
      setError(data.error || 'Something went wrong');
      return;
    }
    setResult(data);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        {result ? (
          <div>
            <h2 className="mb-2 text-lg font-semibold text-green-700">Sent!</h2>
            <p className="text-sm text-slate-600">
              Sent individually to {result.sentCount} consultant(s), each addressed personally —
              none of them can see who else received it.
            </p>
            {result.failed.length > 0 && (
              <p className="mt-2 text-xs text-red-700">
                Failed to send to: {result.failed.join(', ')}
              </p>
            )}
            {result.skipped.length > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                Skipped (no email on file): {result.skipped.join(', ')}
              </p>
            )}
            <button
              onClick={onSent}
              className="mt-4 w-full rounded-lg bg-gold-500 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            <h2 className="mb-1 text-lg font-semibold text-brand-900">Message Selected Consultants</h2>
            <p className="mb-4 text-sm text-slate-500">
              Sending to {consultants.length} consultant(s) individually, each their own email —
              no one will see who else got this. Type <span className="font-mono text-brand-700">{'{name}'}</span> anywhere
              and it'll be swapped for each person's actual first name. Replies come straight to
              your own inbox.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Subject</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Quick check-in"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Message</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={6}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Hi {name}, just checking in to see how things are going..."
                />
              </div>
              {staff.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs text-slate-500">CC (optional)</label>
                  <div className="flex flex-wrap gap-3">
                    {staff.map((s) => (
                      <label key={s.id} className="flex items-center gap-1.5 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={ccIds.has(s.id)}
                          onChange={() => toggleCc(s.id)}
                        />
                        {s.name}
                      </label>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Whoever's checked gets a copy of every one of these emails, and will see the
                    recipient's address on each.
                  </p>
                </div>
              )}
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div className="flex gap-2">
                <button
                  onClick={handleSend}
                  disabled={sending}
                  className="flex-1 rounded-lg bg-gold-500 py-2 text-sm font-bold text-brand-900 hover:bg-gold-600 disabled:opacity-50"
                >
                  {sending ? 'Sending…' : `Send to ${consultants.length}`}
                </button>
                <button
                  onClick={onClose}
                  className="rounded-lg bg-slate-100 px-4 py-2 text-sm text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

