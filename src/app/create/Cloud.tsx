'use client';
import Welcome from './pilot/Welcome';
import TeamFilm, { type FilmStatus } from './TeamFilm';
import Calendar from './Calendar';
import Journal, { type Entry } from './Journal';
import Destinations from './Destinations';
import { useCallback, useRef, useState, useEffect } from 'react';
import { download, initial, Project } from './local';
type Draft = {
  journal: Entry[];
  id: string;
  revision: number;
  data: Omit<Project, 'history' | 'id'>;
  updated: string;
};
type Account = { film?: FilmStatus; actor: string; email: string; projects: Draft[] };
export default function Cloud({
  pilot = false,
  draft,
  blocked,
  open,
  apply,
  onAccount,
  tag,
}: {
  apply: (notes: Partial<Project['notes']>) => void;
  tag: (id: string) => void;
  pilot?: boolean;
  draft: Project;
  blocked: boolean;
  open: (p: Project) => void;
  onAccount: (value: string) => void;
}) {
  const [state, set] = useState<Account | null>(null),
    [invited, requireInvite] = useState(false),
    [invite, setInvite] = useState(''),
    [enrol, admit] = useState(false),
    [ready, enable] = useState(false),
    [email, mail] = useState(''),
    [otp, code] = useState(''),
    [waiting, wait] = useState(false),
    [msg, say] = useState('Check availability to sign in.'),
    [issued, issue] = useState(false);
  const [checked, setChecked] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    if (pilot) void act('read');
    // Check access only when the pilot is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[pilot]);
  const running = useRef(false),
    last = useRef(Date.now());
  const tab = useRef('');
  const selected = state?.projects.find((d) => 'cloud:' + d.id === draft.id);
  function close() {
    set(null);
    onAccount('');
    open(initial());
    setInvite('');
    mail('');
    code('');
    issue(false);
    setChecked(false);
    admit(false);
    enable(false);
  }
  useEffect(() => {
    if (!state) return;
    const touch = () => {
      last.current = Date.now();
    };
    touch();
    const check = () => {
      if (Date.now() - last.current >= 900000) {
        close();
        say('Editor cleared for inactivity. Check your account to resume.');
      }
    };
    const id = setInterval(check, 5000);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.actor]);
  useEffect(() => {
    if (!state) return;
    const refresh = () => {
      close();
      say('Account activity in another tab. Reopen your workspace.');
    };
    const bus =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel('mpdee-creator-session') : null;
    if (bus)
      bus.onmessage = (e) => {
        if (e.data !== tab.current) refresh();
      };
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    window.addEventListener('pageshow', shown);
    return () => {
      bus?.close();
      window.removeEventListener('pageshow', shown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  async function act(op: string, row?: Draft, journal?: Entry[], subject?: string, idea?: string) {
    if (blocked || running.current) return;
    running.current = true;
    wait(true);
    say('Checking…');
    try {
      let body: Record<string, unknown> = { op, actor: state?.actor };
      if (op === 'register' && invited) body.invitation = invite.trim();
      if (op === 'code' || op === 'verify')
        body = { op, email, ...(op === 'verify' ? { otp } : {}) };
      if (op === 'film')
        body = {
          ...body,
          op: idea ? 'originalFilm' : 'film',
          subject,
          idea,
          consent: true,
          review: 'ai-v1',
        };
      if (op === 'film' || op === 'withdrawFilm') {
        if (!state?.film?.requestVersion) {
          say('Refresh this page to check your current film before continuing.');
          return;
        }
        body.requestVersion = state.film.requestVersion;
      }
      if ((op === 'film' || op === 'withdrawFilm') && state?.film?.replacement)
        body.replacement = true;
      if (op === 'journal') body.journal = journal;
      if (op === 'save') {
        const data: Partial<Project> = { ...draft };
        delete data.id;
        delete data.history;
        body.data = data;
      }
      if (row) {
        body.id = row.id;
        body.revision = row.revision;
      }
      const endpoint = '/api/creator';
      const keyAction = ['login', 'register', 'backup'].includes(op);
      const read = () =>
        fetch(endpoint, {
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(18000),
        });
      let r =
        op === 'read'
          ? await read()
          : await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
              redirect: 'error',
              signal: AbortSignal.timeout(18000),
            });
      if (r.ok && keyAction) {
        const { options } = await r.json();
        const { startAuthentication, startRegistration } = await import('@simplewebauthn/browser');
        const credential =
          op === 'login'
            ? await startAuthentication({ optionsJSON: options })
            : await startRegistration({ optionsJSON: options });
        r = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, credential }),
          redirect: 'error',
          signal: AbortSignal.timeout(18000),
        });
      }
      if (!r.ok) {
        if (op === 'film' || op === 'withdrawFilm') {
          if (r.status === 401 || r.status === 403) close();
          if (r.status === 409) {
            say('This film has changed. Refresh the page and review its current status.');
            return;
          }
          say(
            r.status === 400
              ? 'Check the length of your idea. Leave out contact details, links and special characters.'
              : 'Request could not be confirmed. Sign in and refresh film status before trying again.',
          );
          return;
        }
        if (invited && op === 'register' && [401, 403, 503].includes(r.status)) {
          setInvite('');
          say(
            'Check your invitation. It may have been used or registration may have closed. You can still edit locally.',
          );
          return;
        }
        if (r.status === 503 && op === 'register') {
          admit(false);
          say('Registration unavailable. You can edit and export locally without an account.');
          return;
        }
        if (r.status === 401 || r.status === 403) {
          if (state) close();
          say(
            op === 'verify'
              ? 'Code expired or incorrect.'
              : 'Sign in again. Adding a key or deleting an account requires a sign-in within five minutes.',
          );
          return;
        }
        if (op === 'journal' && r.status === 422) {
          say(
            'This native link or evidence reference is already in your account. Edit the existing record.',
          );
          return;
        }
        if (op === 'journal' && r.status === 400) {
          say(
            'Check the native URL, dates, amounts and reference. Observations and receipts cannot precede publication or be in the future.',
          );
          return;
        }
        if (r.status === 409) {
          say(
            'Five projects saved or the project changed elsewhere. Refresh before making another edit.',
          );
          return;
        }
        if (r.status === 400) {
          say('Check the email address, captions and trim. Owner access uses Studio Login.');
          return;
        }
        if (r.status === 429) {
          say('Request limit reached. Try again later.');
          return;
        }
        throw Error();
      }
      if (op === 'code') {
        issue(true);
        say('Check your inbox for the eight-digit code. It expires in five minutes.');
        return;
      }
      if (op === 'verify' || keyAction) {
        code('');
        r = await read();
        if (!r.ok) throw Error();
      }
      const result = await r.json();
      if (
        ['register', 'login', 'verify', 'logout', 'revoke', 'delete'].includes(op) &&
        typeof BroadcastChannel === 'function'
      ) {
        const bus = new BroadcastChannel('mpdee-creator-session');
        tab.current ||= crypto.randomUUID();
        bus.postMessage(tab.current);
        bus.close();
      }
      let clean = true;
      if (state && (op === 'delete' || op === 'remove')) {
        try {
          await (await import('./device')).erase(state.actor, op === 'delete' ? '' : row!.id);
        } catch {
          clean = false;
        }
      }
      if (op === 'logout' || op === 'revoke' || op === 'delete') {
        close();
        say(
          !clean
            ? 'Account deleted. Clear browser site data to remove leftover encrypted media and preferences.'
            : op === 'delete'
              ? 'Account and cloud drafts deleted.'
              : 'Signed out.',
        );
        return;
      }
      if (!result.signed) {
        if (state) close();
        setChecked(true);
        requireInvite(result.invitation === true);
        admit(result.enrol === true);
        enable(!!result.available);
        say(
          pilot && !result.available ? result.invitation && result.enrol ? 'Already registered? Sign in below without a code.' : '' :
          result.available
            ? 'Use your email to create or reopen a workspace.'
            : result.invitation
              ? 'Use your invitation once to create an account. Already registered? Sign in with a passkey.'
              : 'Email codes are currently unavailable. Use a passkey or keep working locally.',
        );
        return;
      }
      setInvite('');
      if (state && state.actor !== result.actor) {
        close();
        say('Account changed. Reopen the workspace.');
        return;
      }
      if (op === 'export') {
        download(
          new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }),
          'creator-data.json',
        );
        say('Account export requested.');
        return;
      }
      if (op === 'remove' && row === selected) open(initial());
      if (op === 'save' && !row) {
        const created = result.projects.find(
          (d: Draft) => !state?.projects.some((t) => t.id === d.id),
        );
        if (created) tag('cloud:' + created.id);
      }
      if (
        op === 'read' &&
        selected &&
        result.projects.find((d: Draft) => d.id === selected.id)?.revision !== selected.revision
      )
        tag('');
      onAccount(result.actor);
      set(result);
      if (op === 'journal') {
        say('Private journal saved.');
        return true;
      }
      issue(false);
      code('');
      say(
        op === 'save'
          ? 'Text saved online. Save a separate device copy to keep media here.'
          : op === 'remove'
            ? clean
              ? 'Project removed.'
              : 'Project removed. Clear all device copies to clean remaining encrypted media.'
            : 'Private workspace opened.',
      );
    } catch (e) {
      if (e instanceof DOMException) {
        say('Passkey operation stopped. Check your account before trying again.');
        return;
      }
      say(
        'Could not confirm this request. Check your workspace before retrying. Local editing remains available.',
      );
    } finally {
      if (op === 'register') setInvite('');
      wait(false);
      running.current = false;
    }
  }
  const statusUpdate=useCallback((film:FilmStatus|null)=>{
    if(running.current||Date.now()-last.current>=900000)return;
    if(!film){close();say('Session changed. Sign in to check your film.');return}
    set(previous=>previous&&previous.actor===state?.actor&&previous.film?.requestVersion===film.requestVersion&&
      ['queued','working'].includes(previous.film?.state||'')?{...previous,film}:previous);
    // Keep background checks independent of foreground actions and the activity clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[state?.actor]);
  if(pilot)return <Welcome statusUpdate={statusUpdate} key={JSON.stringify([state?.actor,state?.film?.requestVersion])} actor={state?.actor??''}
    signed={!!state} film={state?.film} busy={blocked||waiting} checked={checked}
    invited={enrol&&invited} invite={invite} change={setInvite} message={msg}
    act={(op,choice,idea)=>void act(op,undefined,undefined,choice,idea)}/>;
  return (
    <details ref={panel}
      onToggle={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open) setInvite('');
        if (e.target === e.currentTarget && e.currentTarget.open && !state && !ready)
          void act('read');
      }}
    >
      <summary>
        {pilot ? (state?'Your private workspace':'Step 1 of 3 · Get access') : state ? 'Creator account · ' + state.email : 'Creator account · online text drafts'}
      </summary>
      {pilot ? !state && checked && enrol && invited && <p>Enter your code and follow your device’s prompt. Keep your passkey synced. We can’t restore a lost one.</p> : <p>
        Online accounts are limited to a small pilot. Keep a synced passkey or add a second device.
        We cannot recover lost passkeys. Save up to five projects with titles, captions and
        settings. Footage stays on your device unless you send it to Buffer.
      </p>}
      <p role="status" aria-live="polite">{msg}</p>
      <fieldset disabled={blocked || waiting}>
        {!state && (
          <>
            {checked && (enrol ? (
              <>
                {invited && (
                  <label>
                    One-use pilot invitation
                    <input
                      type="password"
                      autoComplete="off"
                      maxLength={64}
                      value={invite}
                      onChange={(e) => setInvite(e.target.value)}
                    />
                  </label>
                )}
                <button
                  className="primary"
                  disabled={invited && !invite.trim()}
                  onClick={() => act('register')}
                >
                  Create with passkey
                </button>
              </>
            ) : (
              <p>
                New accounts are closed. You can edit and export on this device without signing in.
              </p>
            ))}
            <button onClick={() => act('login')}>Sign in with passkey</button>
          </>
        )}
        {!state && ready && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(issued ? 'verify' : 'code');
            }}
          >
            <label>
              Creator email
              <input
                type="email"
                required
                autoComplete="email"
                disabled={issued}
                value={email}
                maxLength={200}
                onChange={(e) => mail(e.target.value)}
              />
            </label>
            {issued && (
              <label>
                Email code
                <input
                  autoComplete="one-time-code"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{8}"
                  value={otp}
                  onChange={(e) => code(e.target.value)}
                />
              </label>
            )}
            <button>{issued ? 'Verify and sign in' : 'Email a code'}</button>
            {issued && (
              <button
                type="button"
                onClick={() => {
                  issue(false);
                  code('');
                }}
              >
                Change email or request another code
              </button>
            )}
          </form>
        )}
        {state && (
          <>
            {state.film && (
              <TeamFilm compact={pilot}
                key={state.actor + state.film.requestVersion + state.film.state + (state.film.replacement ? '-replacement' : '')}
                actor={state.actor}
                film={state.film}
                act={(op, choice, idea) => void act(op, undefined, undefined, choice, idea)}
              />
            )}
            {pilot && <>
              {!state.film && <p>There is no film offer showing for this account. Check your account before trying again.</p>}
              {(state.film?.state==='queued'||state.film?.state==='working') && <p>Return here with your passkey to check progress.</p>}
              <button onClick={()=>act('logout')}>Sign out</button>
              <p><a href="/create">Full editor and account settings</a></p>
            </>}
            {!pilot && <><p>
              {state.projects.length} of 5 online projects. Sign out on shared devices. Sessions
              last up to one day.
            </p>
            <button
              className="primary"
              disabled={!selected && state.projects.length >= 5}
              onClick={() => act('save', selected)}
            >
              {selected ? 'Update online project' : 'Save as online project'}
            </button>
            {state.projects.map((d) => (
              <div key={d.id}>
                <button onClick={() => open({ ...d.data, id: 'cloud:' + d.id, history: [] })}>
                  Open {d.data.title || 'Untitled'}
                </button>
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        'Delete this online project, private plans and publication journal?',
                      )
                    )
                      void act('remove', d);
                  }}
                >
                  Delete project
                </button>
              </div>
            ))}
            {selected ? (
              <Journal
                key={selected.id}
                title={selected.data.title}
                network={selected.data.network}
                rows={selected.journal || []}
                save={(entries) => act('journal', selected, entries)}
              />
            ) : (
              <p>
                Save or open an online project to record publications, performance and settled
                receipts.
              </p>
            )}
            <Calendar actor={state.actor} project={selected} apply={apply} />
            <Destinations actor={state.actor} project={selected} draft={draft} />
            <button onClick={() => act('backup')}>Add backup passkey</button>
            <button onClick={() => act('export')}>Export account</button>
            <button onClick={() => act('logout')}>Sign out</button>
            <button onClick={() => act('revoke')}>Sign out everywhere</button>
            <button
              onClick={() => {
                if (
                  window.confirm('Permanently delete your creator account and all online drafts?')
                )
                  void act('delete');
              }}
            >
              Delete account
            </button></>}
          </>
        )}
        {(!pilot || (!state && !checked)) && <button onClick={() => act('read')}>
          {state ? (pilot?'Check film status':'Refresh list') : 'Check account availability'}
        </button>}
      </fieldset>
    </details>
  );
}
