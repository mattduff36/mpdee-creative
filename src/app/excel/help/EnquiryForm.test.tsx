import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import "@testing-library/jest-dom/jest-globals";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ExcelHelpPage, { metadata } from "./page";
import ExcelLibrary from "../page";

const originalFetch = globalThis.fetch;
const fetchMock = jest.fn<typeof fetch>();
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<ExcelHelpPage />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});

function input(name: string) {
  return container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
}

function fillEnquiry(details = "Expected 240 but SUM returns 165.") {
  input("name").value = "  Example Person  ";
  input("email").value = "example+excel@fictional.example";
  input("details").value = details;
}

function submit() {
  container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function reply(status: number, body: unknown) {
  return { status, ok: status >= 200 && status < 300, json: async () => body } satisfies Partial<Response>;
}

test("links the library, canonical page, offer, worked example and free workbook", () => {
  expect(metadata.alternates?.canonical).toBe("https://mpdee-creative.co.uk/excel/help");
  expect(container.querySelector('a[href="#enquiry"]')).toHaveTextContent("Ask about a £12 fix");
  expect(container.querySelector("h2#enquiry")).toBeInTheDocument();
  expect(container.querySelector('a[href="/excel/02.xlsx"]')).toHaveAttribute("download");
  expect(container).toHaveTextContent("=SUM(B2:B4) adds only the numeric cells and returns 165");
  expect(container).toHaveTextContent("=IF(ISNUMBER(B2),B2,VALUE(B2))");
  expect(container).toHaveTextContent("=SUM(D2:D4) returns 240");
  expect(container).toHaveTextContent("No payment or commitment here.");
  expect(container).toHaveTextContent("Don’t include sensitive data or customer records.".replace("’", "'"));
  expect(container.querySelector('input[type="file"]')).not.toBeInTheDocument();
  act(() => root.render(<ExcelLibrary />));
  expect(container.querySelector('a[href="/excel/help"]')).toHaveTextContent("Need a formula fix?");
});

test("posts the exact contact payload once while pending and confirms success", async () => {
  let resolveResponse!: (response: Response) => void;
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { resolveResponse = resolve; }));
  const details = "x".repeat(input("details").maxLength);
  fillEnquiry(details);

  await act(async () => {
    submit();
    submit();
  });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      name: "Example Person",
      email: "example+excel@fictional.example",
      projectType: "Other",
      details: `MPDEE Studio Excel help\n\n${details}`,
      mpdee_hp: "",
    }),
  });
  expect(`MPDEE Studio Excel help\n\n${details}`).toHaveLength(1000);
  expect(container.querySelector("button")).toBeDisabled();
  expect(container.querySelector('[role="status"]')).toHaveTextContent("Sending");

  await act(async () => resolveResponse(reply(200, { message: "Message sent." }) as Response));
  expect(container.querySelector('[role="status"]')).toHaveTextContent("Enquiry sent");
  expect(input("details")).toHaveValue("");
  await act(async () => submit());
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("uses the hidden contact honeypot field without exposing it to keyboard users", async () => {
  fillEnquiry("  Example with fictional numbers.  ");
  input("mpdee_hp").value = "bot";
  fetchMock.mockResolvedValueOnce(reply(200, { message: "Message sent." }) as Response);
  expect(input("mpdee_hp")).not.toBeVisible();
  expect(input("mpdee_hp")).toHaveAttribute("tabindex", "-1");
  await act(async () => submit());
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
    mpdee_hp: "bot",
    details: "MPDEE Studio Excel help\n\nExample with fictional numbers.",
  });
});

test("blocks invalid email and whitespace-only details before sending", async () => {
  fillEnquiry("   ");
  await act(async () => submit());
  expect(input("details").validationMessage).toBe("Describe the formula you need help with.");
  act(() => {
    input("details").value = "A fictional example.";
    input("details").dispatchEvent(new Event("input", { bubbles: true }));
  });
  input("email").value = "not-an-email";
  await act(async () => submit());
  expect(input("email")).toBeInvalid();
  expect(fetchMock).not.toHaveBeenCalled();
});

test.each([
  [400, { error: "Tell us what you need recorded." }, "Check your details"],
  [429, { error: "Too many messages." }, "Please wait and try again"],
  [503, { error: "Delivery failed." }, "couldn’t confirm"],
  [200, { message: "" }, "couldn’t confirm"],
])("handles an unsuccessful response (%i) without losing details, and permits retry", async (status, body, error) => {
  const details = "Expected 240 but SUM returns 165.";
  fillEnquiry(details);
  fetchMock
    .mockResolvedValueOnce(reply(status, body) as Response)
    .mockResolvedValueOnce(reply(200, { message: "Message sent." }) as Response);

  await act(async () => submit());
  expect(container.querySelector('[role="alert"]')).toHaveTextContent(error);
  expect(input("details")).toHaveValue(details);
  expect(container.querySelector("button")).toBeEnabled();
  await act(async () => submit());
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[role="status"]')).toHaveTextContent("Enquiry sent");
});

test("handles a network failure and offers the marked email fallback", async () => {
  fillEnquiry();
  fetchMock.mockRejectedValueOnce(new TypeError("offline"));
  await act(async () => submit());
  expect(container.querySelector('[role="alert"]')).toHaveTextContent("couldn’t confirm");
  expect(container.querySelector('a[href^="mailto:"]')).toHaveAttribute(
    "href", "mailto:creative@mpdee.co.uk?subject=MPDEE%20Studio%20Excel%20help",
  );
  expect(container.querySelector("button")).toBeEnabled();
});
