"use client";

import { useRef, useState, type FormEvent } from "react";
import styles from "./help.module.css";

const MARKER = "MPDEE Studio Excel help";
const DETAILS_PREFIX = `${MARKER}\n\n`;
const DETAILS_LIMIT = 1000 - DETAILS_PREFIX.length;
const EMAIL_PATTERN = String.raw`[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}`;
const HEADER_UNSAFE = /[\u0000-\u001F\u007F\u2028\u2029]/;
const FALLBACK_EMAIL = "creative@mpdee.co.uk";
const SEND_ERROR = "We couldn’t confirm that your enquiry was sent. Please try again or use the email address below.";

type Submission = { status: "idle" | "pending" | "success" } | { status: "error"; message: string };

export default function EnquiryForm() {
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const locked = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const details = String(data.get("details") ?? "").trim();

    const nameError = !name ? "Enter your name." : HEADER_UNSAFE.test(name) ? "Enter your name on one line using printable characters." : "";
    if (nameError || !details) {
      const field = form.elements.namedItem(nameError ? "name" : "details");
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.setCustomValidity(nameError || "Describe the formula you need help with.");
        field.reportValidity();
      }
      return;
    }
    if (!form.reportValidity()) return;

    locked.current = true;
    setSubmission({ status: "pending" });
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name,
          email,
          projectType: "Other",
          details: DETAILS_PREFIX + details,
          mpdee_hp: String(data.get("mpdee_hp") ?? ""),
        }),
      });

      if (!response.ok) {
        const message = response.status === 429
          ? "Too many enquiries from this connection. Please wait and try again, or use the email address below."
          : response.status === 400 || response.status === 413
            ? "The enquiry could not be accepted. Check your details and try again."
            : SEND_ERROR;
        setSubmission({ status: "error", message });
        locked.current = false;
        return;
      }

      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("message" in payload) ||
        typeof payload.message !== "string" || !payload.message.trim()) {
        throw new Error("Unexpected contact response");
      }

      form.reset();
      setSubmission({ status: "success" });
    } catch {
      setSubmission({ status: "error", message: SEND_ERROR });
      locked.current = false;
    }
  }

  const pending = submission.status === "pending";
  const sent = submission.status === "success";

  return (
    <form className={styles.form} method="post" aria-labelledby="enquiry" onSubmit={handleSubmit}>
      <p id="excel-privacy" className={styles.safety}>
        Use fictional examples only. Don&apos;t include sensitive data or customer records.
        No uploads. Formula help only, not financial or tax advice.
      </p>
      <fieldset className={styles.fields} disabled={pending || sent}>
        <div hidden aria-hidden="true">
          <label htmlFor="excel-website">Company website</label>
          <input id="excel-website" name="mpdee_hp" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className={styles.field}>
          <label htmlFor="excel-name">Your name</label>
          <input
            id="excel-name"
            name="name"
            autoComplete="name"
            maxLength={100}
            required
            onInput={(event) => event.currentTarget.setCustomValidity("")}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="excel-email">Work email</label>
          <input id="excel-email" name="email" type="email" autoComplete="email" pattern={EMAIL_PATTERN} maxLength={254} required />
        </div>
        <div className={styles.field}>
          <label htmlFor="excel-details">What needs fixing?</label>
          <textarea
            id="excel-details"
            name="details"
            rows={5}
            maxLength={DETAILS_LIMIT}
            aria-describedby="excel-privacy excel-limit"
            required
            onInput={(event) => event.currentTarget.setCustomValidity("")}
          />
          <small id="excel-limit">Up to {DETAILS_LIMIT} characters.</small>
        </div>
        <button className={styles.primary} type="submit">
          {pending ? "Sending…" : sent ? "Enquiry sent" : "Send enquiry"}
        </button>
      </fieldset>
      <p className={styles.status} role="status">
        {pending ? "Sending your enquiry…" : sent ? "Enquiry sent. We’ll reply by email about the scope." : ""}
      </p>
      {submission.status === "error" && <p className={styles.error} role="alert">{submission.message}</p>}
      <p className={styles.fallback}>
        If the form doesn&apos;t work, email{" "}
        <a href={`mailto:${FALLBACK_EMAIL}?subject=${encodeURIComponent(MARKER)}`}>{FALLBACK_EMAIL}</a>.
      </p>
      <noscript><p>The form needs JavaScript. Please use the email address above.</p></noscript>
    </form>
  );
}
