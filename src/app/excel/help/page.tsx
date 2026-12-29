import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Download, FileSpreadsheet } from "lucide-react";
import EnquiryForm from "./EnquiryForm";
import styles from "./help.module.css";

export const metadata: Metadata = {
  title: "£12 Excel formula help for UK businesses | MPDEE Studio",
  description:
    "Ask MPDEE Studio about a £12 fixed-price fix for one Excel formula. Free scope check first, with no payment or booking on this page.",
  alternates: { canonical: "https://mpdee-creative.co.uk/excel/help" },
};

export default function ExcelHelpPage() {
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <a className={styles.back} href="/excel">
          <ArrowLeft size={16} aria-hidden="true" /> Excel practice files
        </a>
        <header className={styles.hero}>
          <div>
            <p className={styles.brand}><FileSpreadsheet size={23} aria-hidden="true" /> MPDEE STUDIO</p>
            <h1>Help with one Excel formula</h1>
            <p className={styles.intro}>
              For UK businesses. Get one corrected formula, a plain-English explanation and a small
              worked example by email.
            </p>
            <a className={styles.primary} href="#enquiry">
              Ask about a £12 fix <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
          <div className={styles.price}>
            <p className={styles.label}>Fixed price</p>
            <p className={styles.amount}>£12 <span>total</span></p>
            <p>Free scope check first. If it fits, we agree the delivery date and invoicing with you by email before any work begins.</p>
            <p className={styles.priceNote}>Enquiry only. No payment or commitment here. Once we agree the work, you can pay by PayPal or UK bank transfer.</p>
          </div>
        </header>

        <div className={styles.columns}>
          <section className={styles.card} aria-labelledby="example">
            <p className={styles.label}>Free worked example</p>
            <h2 id="example">Why is SUM missing a number?</h2>
            <p>
              In this fictional sample from the practice workbook, B3 looks like a number but is
              stored as text. <code>=SUM(B2:B4)</code> adds only the numeric cells and returns <strong>165</strong>.
            </p>
            <table className={styles.table} aria-label="Fictional sample values and how Excel stores them">
              <thead><tr><th scope="col">Cell</th><th scope="col">Value</th><th scope="col">Stored as</th></tr></thead>
              <tbody>
                <tr><th scope="row">B2</th><td>125</td><td>Number</td></tr>
                <tr><th scope="row">B3</th><td>75</td><td>Text</td></tr>
                <tr><th scope="row">B4</th><td>40</td><td>Number</td></tr>
              </tbody>
            </table>
            <p>To try it from scratch, type <code>125</code> in B2, <code>&apos;75</code> in B3 and <code>40</code> in B4.
              The leading apostrophe tells Excel to store 75 as text. Only 75 appears in the cell.
              Enter this formula in D2 and fill down to D4:</p>
            <code className={styles.formula}>=IF(ISNUMBER(B2),B2,VALUE(B2))</code>
            <p>
              If <code>ISNUMBER</code> is true, the formula keeps the number as is. Otherwise, <code>VALUE</code> converts numeric
              text to a number using Excel&apos;s regional settings. If Excel can&apos;t interpret text
              as a number, the error stays visible instead of being counted as zero.
              Now <code>=SUM(D2:D4)</code> returns <strong>240</strong>.
            </p>
            <a className={styles.download} href="/excel/02.xlsx" download>
              <Download size={17} aria-hidden="true" /> Download the free practice workbook (.xlsx)
            </a>
          </section>

          <section className={styles.card} aria-labelledby="enquiry">
            <p className={styles.label}>Free scope check</p>
            <h2 id="enquiry" tabIndex={-1}>Tell us what your formula should do</h2>
            <p>Include the formula if you can safely share it, what Excel returns now and what you expected instead.</p>
            <EnquiryForm />
            <small>Provided by Matthew Duffill trading as MPDEE Group. We use your details to respond to your enquiry and manage any agreed work.</small>
          </section>
        </div>
      </div>
    </main>
  );
}
