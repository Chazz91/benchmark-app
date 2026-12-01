import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import { downloadFile, fileExists } from './storage';

// The master CSA template lives in S3 (same private bucket as resumes/tickets/agreements),
// not in source control - it's the company's real legal document with real contact info, and
// this repo is public. Admins upload it once via Admin -> CSA Template; re-uploading replaces
// it in place, so a wording change never needs a code change or redeploy.
export const CSA_TEMPLATE_KEY = 'templates/consulting-services-agreement.docx';

export async function csaTemplateExists(): Promise<boolean> {
  return fileExists(CSA_TEMPLATE_KEY);
}

export function formatCsaDate(date: Date): string {
  return date.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
}

export interface CsaData {
  companyName: string;
  companyAddress: string;
  gstNumber: string;
  principalName: string;
  effectiveDate: Date;
  contractStart: Date;
  contractEnd: Date;
}

// Fills the master CSA template with one consultant's business info and this generation's
// dates, and returns the resulting .docx as a buffer. No PDF conversion - that would need
// LibreOffice, which isn't available in Vercel's serverless runtime (unlike the Benchmark
// resume, which builds its own PDF directly with pdfkit instead of converting a Word doc). A
// generated CSA is a one-time document to sign, not something viewed repeatedly on mobile the
// way a resume is, so a .docx-only deliverable is an acceptable tradeoff here.
export async function generateCsaDocx(data: CsaData): Promise<Buffer> {
  const templateBuffer = await downloadFile(CSA_TEMPLATE_KEY);
  const zip = new PizZip(templateBuffer);
  // The template uses {{doubleBrace}} tags - docxtemplater's default delimiter is a single
  // brace, which reads "{{" as two back-to-back open tags.
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
  });

  doc.render({
    companyName: data.companyName,
    companyAddress: data.companyAddress,
    gstNumber: data.gstNumber,
    principalName: data.principalName,
    effectiveDate: formatCsaDate(data.effectiveDate),
    contractStart: formatCsaDate(data.contractStart),
    contractEnd: formatCsaDate(data.contractEnd),
  });

  return doc.getZip().generate({ type: 'nodebuffer' });
}
