import Link from 'next/link';
import '../editor.css';
export const metadata = {
  title: 'Privacy and beta terms | MPDEE Studio',
  alternates: { canonical: 'https://mpdee-creative.co.uk/create/privacy' },
};
export default function Privacy() {
  return (
    <main className="maker">
      <header>
        <Link href="/create">
          MPDEE <strong>Studio</strong>
        </Link>
      </header>
      <h1>Privacy and beta terms</h1>
      <p>
        MPDEE Creative offers this video editor as a free beta. There are no subscription charges,
        revenue deductions or promises about reach or earnings. Features and limits can change. Keep
        your own copy of important files.
      </p>
      <h2>Your work</h2>
      <p>
        You retain your rights. Only use material you have permission to edit and share. You are
        responsible for checking your exports, captions, music rights, AI disclosures and audience
        settings. Do not upload unlawful, harmful or confidential material.
      </p>
      <h2>Site analytics</h2>
      <p>
        Google Analytics is off on the Creative homepage and editor. Hosting providers still process
        technical requests to serve the site and help keep it secure.
      </p>
      <h2>Local editing</h2>
      <p>
        Editing and rendering happen in your browser. Local workspace names are visible on this
        device. Local draft text is encrypted with your passphrase. We cannot recover it. Delete the
        workspace in the editor or clear site data. Your original media and downloaded files remain
        under your control.
      </p>
      <h2>Optional device copies</h2>
      <p>
        For a brand video, Studio combines the approved photo crops into one local picture. The
        editable archive includes those crops, the post copy and any link you entered. It does not
        include the uncropped photos. Keep the originals if you want to crop again.
      </p>
      <p>
        Save encrypted device copy stores a snapshot of your media and edit settings in this
        browser. Your project authorisation is checked online before access. The media is not sent
        to Studio servers. Signing out clears the open edit and leaves encrypted copies for your
        return. Clear project copy or Clear all my device copies removes saved files on this
        browser. Deleting online projects removes access to their keys. Use browser site settings to
        remove orphaned data on other devices. Storage may be evicted or unavailable in private
        browsing.
      </p>
      <p>
        Editable .mpdee archives are unencrypted and contain original media including any embedded
        metadata. Keep them private. They do not contain the journal, account credentials or Buffer
        authorisation. Clearing browser data does not delete downloads.
      </p>
      <h2>Invited AI film trial</h2>
      <p>
        Each new request requires consent to AI operator review. An AI operator using OpenAI can
        read your idea, check sources, start production, assess the film and deliver it to your
        account without a human reviewer. MPDEE can also review work privately. AI can make
        mistakes. Do not include personal or confidential information. You can use the local editor
        without opting in. Removing your request stops pending delivery. Keep a copy of any film you
        want before removal.
      </p>
      <p>
        With your consent we store your selected example or original idea, request time, status and
        completed film against your account. An MPDEE operator starts production and checks results.
        For original ideas the operator first verifies a fact card. OpenAI processes the reviewed
        brief, script, narration and review material. Pixabay supplies illustrative footage using
        topic searches. We do not send your passkey, account details, own footage or editor text to
        these services. Their processing may take place outside the UK.
      </p>
      <p>
        The film stays private until you share it. Download it separately from your account export.
        Remove the request in Creator account or delete the account to remove the online copy. The
        trial allowance cannot be reused. Processing already underway may finish. Private production
        copies require separate operator cleanup after review. Backups and provider logs may persist
        under their retention policies.
      </p>
      <h2>Online projects</h2>
      <p>
        With a creator account we store your account identifier, passkey public credentials, sign-in
        sessions and the project text and settings you choose to save. Your device handles
        biometrics. We never receive a fingerprint or face scan. If you use email sign-in when
        available, Resend processes your address and verification message. Passkey accounts need a
        synced or backup key for recovery.
      </p>
      <p>
        We process account and project data to provide the requested service. We use limited
        security and rate-limit records to prevent misuse. Hosting and database providers include
        Vercel and Neon. These providers may process technical data outside the UK. Session access
        lasts up to one day. Expired records are cleaned during subsequent use. We do not sell your
        projects or use them to train models.
      </p>
      <h2>Private calendar</h2>
      <p>
        Save up to 20 text plans per account, including cancelled items. We store the project, time
        zone, proposed time, post copy and chosen destination identifiers and names. Plans do not
        authorise scheduling or publication. Export account includes these records. Cancel then
        forget a plan to delete it, or delete its project. Downloaded calendar files contain the
        title and time. Remove them separately.
      </p>
      <h2>Publication journals</h2>
      <p>
        Each online project can store eight entries with native post addresses, dates, manual
        counts, costs, amounts, refunds and short evidence references. Do not enter bank details or
        personal identifiers. We do not fetch the URLs or independently verify payment. Use Export
        journal or Export account to download a private copy. Deleting an entry, project or account
        removes its corresponding journal data from the active database. Downloaded copies stay on
        your device.
      </p>
      <h2>Buffer is optional</h2>
      <p>
        New connections and draft transfers are paused. When enabled, connecting opens Buffer’s own
        consent screen. We store a short-lived encrypted authorisation for the current session,
        eligible channel details and draft receipts. This authorisation expires within an hour. We
        send the selected MP4, title, post text and relevant settings to Buffer when you confirm a
        draft transfer. This may make them visible to members of your Buffer organisation. We do not
        publish them automatically.
      </p>
      <p>
        Disconnect in Studio to remove the local connection. You can also revoke the app in Buffer’s
        settings. Delete transferred files and drafts separately in Buffer. For its data practices,
        see <a href="https://buffer.com/legal">Buffer’s policies</a>.
      </p>
      <h2>Control and support</h2>
      <p>
        Use Export account for saved project data and draft receipts. Deleting a project removes it
        from the active workspace. Receipts stay with the account to prevent duplicate transfers.
        Use Delete account to remove your online projects, sessions, keys, connections and receipts.
        Technical logs and backups may remain subject to provider retention. This does not remove
        your local downloads, local workspaces or passkeys in your device manager.
      </p>
      <p>
        For access, correction, deletion, objections, complaints or reports of misuse, contact{' '}
        <a href="mailto:creative@mpdee.co.uk">creative@mpdee.co.uk</a>. UK users can also contact
        the <a href="https://ico.org.uk/">Information Commissioner’s Office</a>.
      </p>
      <Link href="/create">Return to the editor</Link>
    </main>
  );
}
