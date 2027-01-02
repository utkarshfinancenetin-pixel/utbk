import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

function safeText(val, max = 60) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function formatAmount(amountRupees) {
  const num = Number(amountRupees);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `Rs. ${num.toLocaleString('en-IN')}`;
}

function formatIncomeBand(band) {
  if (band === '20000_50000') return 'Rs. 20,000 - 50,000 / month';
  if (band === '50000_100000') return 'Rs. 50,000 - 1,00,000 / month';
  if (band === '100000_PLUS') return 'Above Rs. 1,00,000 / month';
  return safeText(band, 40);
}

/**
 * Loads the official Utkarsh_Finance_Loan_Application_Revised.pdf template,
 * overlays the customer's exact submitted details across Pages 1 & 3,
 * embeds the customer's uploaded handwritten signature (PNG/JPG) on Page 1,
 * and returns a Blob URL ready for inline preview or download.
 */
export async function generateFilledApplicationPdf({
  application,
  stepPayloads = {},
  bankDetails = null,
  signatureDataUrl = '',
}) {
  const templateRes = await fetch('/forms/Utkarsh_Finance_Loan_Application_Revised.pdf');
  if (!templateRes.ok) {
    throw new Error('Could not load the official loan application PDF template.');
  }
  const templateBytes = await templateRes.arrayBuffer();
  const pdfDoc = await PDFDocument.load(templateBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.06, 0.17, 0.3);
  const muted = rgb(0.25, 0.25, 0.25);

  const pages = pdfDoc.getPages();
  const page1 = pages[0];
  const p1H = page1.getHeight();

  const draw = (page, text, x, topY, size = 8.5, isBold = false, color = ink) => {
    const clean = safeText(text, 90);
    if (!clean) return;
    page.drawText(clean, {
      x,
      y: page.getHeight() - topY,
      size,
      font: isBold ? fontBold : font,
      color,
    });
  };

  const loanReq = stepPayloads.loan_request || {};
  const personal = stepPayloads.personal_contact || {};
  const addr = stepPayloads.address_geography || {};
  const emp = stepPayloads.employment_financial || {};

  const fullName = personal.fullName || application?.customerName || '';
  const refCode = application?.referenceCode || '';
  const amountRupees =
    loanReq.requestedAmountRupees ||
    (application?.requestedAmountPaise ? Math.round(application.requestedAmountPaise / 100) : '');
  const tenureMonths = loanReq.requestedTenureMonths || application?.requestedTenureMonths || 36;
  const purpose = loanReq.purpose || application?.productTitle || '';
  const today = new Date().toLocaleDateString('en-IN');
  const place = [addr.cityName, addr.stateCode].filter(Boolean).join(', ');

  // Page 1 — Serial No., Date, Place
  draw(page1, refCode, 82, 82, 8.5, true);
  draw(page1, today, 200, 290, 8, false, muted);
  draw(page1, place, 265, 290, 8, false, muted);

  // Page 1 — Embed Applicant Signature if provided
  if (signatureDataUrl) {
    try {
      let bytes;
      let isPng = false;
      if (signatureDataUrl.startsWith('data:')) {
        isPng = signatureDataUrl.includes('image/png');
        const base64 = signatureDataUrl.split(',')[1] || '';
        const bin = atob(base64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      } else {
        const sigRes = await fetch(signatureDataUrl);
        if (sigRes.ok) {
          const ct = sigRes.headers.get('content-type') || '';
          isPng = ct.includes('png');
          bytes = new Uint8Array(await sigRes.arrayBuffer());
        }
      }
      if (bytes && bytes.length > 0) {
        const embedded = isPng
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);
        const dims = embedded.scaleToFit(95, 34);
        page1.drawImage(embedded, {
          x: 368,
          y: p1H - 283,
          width: dims.width,
          height: dims.height,
        });
      }
    } catch {
      // Skip invalid signature image without breaking PDF preview
    }
  }

  // Page 1 — Loan Details
  draw(page1, application?.productTitle || '', 185, 317, 8.5, true);
  draw(page1, formatAmount(amountRupees), 155, 353, 8.5, true);
  draw(page1, `${tenureMonths}`, 378, 353, 8.5, true);
  draw(page1, purpose, 155, 396, 8, false);

  // Page 1 — Applicant Details
  draw(page1, fullName.toUpperCase(), 150, 443, 8.5, true);
  if (personal.alternatePhone) {
    draw(page1, `Alt Mobile: ${personal.alternatePhone}`, 395, 443, 7.5, false, muted);
  }
  draw(page1, emp.employmentCategory || '', 150, 520, 8, false);
  draw(page1, formatIncomeBand(emp.monthlyIncomeBand), 150, 622, 8, false);
  if (emp.entityName) {
    draw(page1, `Employer/Firm: ${emp.entityName}`, 340, 548, 7.5, false, muted);
  }
  if (emp.udyamNumber) {
    draw(page1, `Udyam: ${emp.udyamNumber}`, 340, 594, 7.5, false, muted);
  }

  // Page 1 — Residence Address
  const addressLine = [addr.addressLine, addr.districtName].filter(Boolean).join(', ');
  draw(page1, addressLine, 150, 650, 8, false);
  draw(page1, addr.cityName || '', 150, 684, 8, false);
  draw(page1, addr.pincode || '', 415, 684, 8.5, true);
  draw(page1, addr.stateCode || '', 150, 697, 8, false);
  draw(page1, 'India', 365, 697, 8, false);

  // Page 3 — Banking Details (if submitted post-approval)
  if (pages.length >= 3 && bankDetails) {
    const page3 = pages[2];
    draw(page3, bankDetails.accountHolderName || fullName, 45, 92, 8, true);
    draw(page3, `${bankDetails.bankName || ''} - ${bankDetails.branchName || ''}`, 152, 92, 7.5, false);
    draw(page3, bankDetails.accountType || 'SAVINGS', 318, 92, 7.5, false);
    draw(page3, bankDetails.accountNumber || '', 396, 92, 8, true);
    draw(page3, `IFSC: ${bankDetails.ifscCode || ''}`, 485, 92, 7, false, muted);
  }

  // Footer summary line on Page 1 for quick visual confirmation
  draw(
    page1,
    `Digital Submission Summary | Ref: ${refCode} | Applicant: ${fullName} | Amount: ${formatAmount(amountRupees)} | Date: ${today}`,
    40,
    812,
    6.8,
    false,
    rgb(0.45, 0.45, 0.45)
  );

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  return URL.createObjectURL(blob);
}
