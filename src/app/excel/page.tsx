import { ArrowRight, Download, Play, FileSpreadsheet } from "lucide-react";
import styles from "./library.module.css";

export const metadata = {
  title: "Free Excel practice files | MPDEE Studio",
  description: "Work through ten Excel problems with the data from our video lessons.",
  alternates: { canonical: "https://mpdee-creative.co.uk/excel" },
};
const lessons = [
  ["Duplicate invoices", "Find the extra £540 without deleting a row.", "lbAPo899c3U"],
  ["Numbers stored as text", "Recover the missing £285 in a SUM.", "-uTwh7hW1YY"],
  ["When XLOOKUP misses", "Compare a numeric code with its text equivalent.", "Vz1bbuyW1sk"],
  ["Day or month first?", "Use a known date and catch an impossible one.", "Jk83S9bC15s"],
  ["Combine weekly exports", "Extract the ZIP. Select the Weekly folder with two CSVs, then copy Week3.csv from Later into Weekly.", "Pqc8RffG9l4"],
  ["A live sales dashboard", "Add a £45 print sale and watch the chart change.", "O4xh2oU-v3g"],
  ["Compare two order lists", "Find missing orders, a repeat and an unexpected scan.", "etIexQgKOSs"],
  ["Test an AI formula", "Try a deadline one second early, exactly on time and one second late.", "lK6TMNj1qes"],
  ["Missing PivotTable rows", "Build a report from A1 to C5, then expand the source.", "H6DSo0sftT4"],
  ["A monthly report in one click", "Check the old rows before refreshing February.", "8tBXdY2eZ_M"],
];
export default function Library() {
 return <main className={styles.library}>
   <header><div className={styles.brand}><FileSpreadsheet/> MPDEE STUDIO</div>
   <h1>Excel practice files</h1>
   <p>Follow along with real spreadsheets and fictional data. Each workbook has a problem to solve and a way to check your answer.</p>
   <a className={styles.pack} href="/excel/MPDEE-Excel.zip" download><Download size={18}/>Download all 10 workbooks and 3 CSVs</a>
   <small>Free ZIP download · No macros · Desktop Excel for Windows recommended</small>
   <a className={styles.help} href="/excel/help">Need a formula fix? Excel help for UK businesses <ArrowRight size={16} aria-hidden="true"/></a></header>
   <ol>{lessons.map(([title,copy,id],i)=>{
     const n=String(i+1).padStart(2,"0");
     return <li key={id} id={"lesson-"+n}><span>{n}</span><div><h2>{title}</h2><p>{copy}</p>
     {n==="05" && <a className={styles.csvPack} href="/excel/MPDEE-Excel.zip" download>
       <Download size={16} aria-hidden="true"/>Download ZIP with practice CSVs
     </a>}</div>
     <nav aria-label={title}><a href={"https://youtu.be/"+id} aria-label={"Watch "+title}><Play size={15}/>Watch</a>
     <a href={"/excel/"+n+".xlsx"} download aria-label={"XLSX workbook for "+title}><Download size={16}/>XLSX</a></nav></li>
   })}</ol>
 </main>
}
