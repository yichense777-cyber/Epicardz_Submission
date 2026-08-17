import PDFDocument from "pdfkit";

interface CardDetail {
  cardName: string;
  gradingCompany: string;
  grade?: string;
  certNumber: string;
}

interface FanaticsFormData {
  firstName: string;
  lastName: string;
  email: string;
  instagram?: string;
  cardDetails: CardDetail[];
  totalEstimatedValue: string;
  itemPhotos: string[];
  shippingTrackingNumber: string;
  payoutMethod: string;
  paymentInfo: string;
  submissionId: number;
}

export async function generateFanaticsPDF(data: FanaticsFormData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const FOOTER_HEIGHT = 50;

    const doc = new PDFDocument({
      margin: 50,
      size: "LETTER",
      autoFirstPage: false,
      bufferPages: true,
    });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);

    const primaryColor = "#1a1a2e";
    const darkGray = "#333333";
    const mutedGray = "#666666";
    const lightGray = "#f5f5f5";

    const margin = 50;
    let contentBottom = 0;

    const newPage = () => {
      doc.addPage({ margin, size: "LETTER" });
      contentBottom = doc.page.height - FOOTER_HEIGHT - 15;
    };

    // ─── Helper: Section Header ────────────────────────────────────────────────
    const sectionHeader = (title: string) => {
      if (doc.y + 40 > contentBottom) newPage();
      doc.moveDown(0.5);
      const headerY = doc.y;
      const pw = doc.page.width;
      const cw = pw - margin * 2;
      doc.rect(margin, headerY, cw, 24).fill(primaryColor);
      doc.fontSize(11).fillColor("#ffffff").font("Helvetica-Bold")
        .text(title, margin + 8, headerY + 5, { width: cw - 16, lineBreak: false });
      doc.y = headerY + 30;
      doc.fillColor(darkGray);
    };

    // ─── Helper: Field Row ─────────────────────────────────────────────────────
    const fieldRow = (label: string, value: string | undefined) => {
      if (doc.y + 20 > contentBottom) newPage();
      const rowY = doc.y;
      const pw = doc.page.width;
      const cw = pw - margin * 2;
      doc.fontSize(9).fillColor(mutedGray).font("Helvetica")
        .text(label.toUpperCase(), margin + 8, rowY, { width: 150, lineBreak: false });
      doc.fontSize(10).fillColor(darkGray).font("Helvetica")
        .text(value || "—", margin + 165, rowY, { width: cw - 165 });
      doc.moveDown(0.6);
    };

    // ═══════════════════════════════════════════════════════════════════════════
    // PAGE 1: Header + Submission Data
    // ═══════════════════════════════════════════════════════════════════════════
    newPage();

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - margin * 2;

    // Header banner
    doc.rect(0, 0, pageWidth, 100).fill(primaryColor);
    doc.fontSize(22).fillColor("#ffffff").font("Helvetica-Bold")
      .text("EpiCardz X Fanatics Collect", margin, 25, { align: "center", width: contentWidth });
    doc.fontSize(13).fillColor("#cccccc").font("Helvetica")
      .text("Weekly Auction Submission Form", margin, 52, { align: "center", width: contentWidth });
    doc.fontSize(10).fillColor("#aaaaaa")
      .text(
        `Submission ID: #${data.submissionId}  •  ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
        margin, 75,
        { align: "center", width: contentWidth }
      );

    doc.y = 115;

    // Section 1: Personal Information
    sectionHeader("Personal Information");
    fieldRow("Full Name", `${data.firstName} ${data.lastName}`);
    fieldRow("Email Address", data.email);
    if (data.instagram) fieldRow("Instagram", data.instagram);

    // Section 2: Consignment Details
    sectionHeader("Consignment Details");
    fieldRow("Total Estimated Value", data.totalEstimatedValue);

    // Card Details Table
    const filledCards = data.cardDetails.filter(c => c.cardName || c.gradingCompany || c.certNumber);
    if (filledCards.length > 0) {
      doc.moveDown(0.3);
      doc.fontSize(9).fillColor(mutedGray).font("Helvetica")
        .text("CARD DETAILS", margin + 8, doc.y);
      doc.moveDown(0.4);

      const col1 = margin + 8;      // Card Name
      const col2 = margin + 200;    // Grading Company
      const col3 = margin + 310;    // Grade
      const col4 = margin + 380;    // Cert Number
      const tableWidth = contentWidth - 8;

      // Table header
      const tableHeaderY = doc.y;
      doc.rect(col1, tableHeaderY, tableWidth, 20).fill("#e8e8e8");
      doc.fontSize(9).fillColor(darkGray).font("Helvetica-Bold")
        .text("Card Name", col1 + 4, tableHeaderY + 5, { lineBreak: false })
        .text("Grading Company", col2, tableHeaderY + 5, { lineBreak: false })
        .text("Grade", col3, tableHeaderY + 5, { lineBreak: false })
        .text("Cert Number", col4, tableHeaderY + 5, { lineBreak: false });
      doc.y = tableHeaderY + 22;

      filledCards.forEach((card, i) => {
        if (doc.y + 20 > contentBottom) newPage();
        const rowY = doc.y + 2;
        if (i % 2 === 0) {
          doc.rect(col1, rowY - 2, tableWidth, 18).fill(lightGray);
        }
        doc.fontSize(9).fillColor(darkGray).font("Helvetica")
          .text(card.cardName || "—", col1 + 4, rowY, { width: 185, lineBreak: false })
          .text(card.gradingCompany || "—", col2, rowY, { width: 100, lineBreak: false })
          .text(card.grade || "—", col3, rowY, { width: 60, lineBreak: false })
          .text(card.certNumber || "—", col4, rowY, { width: contentWidth - 380, lineBreak: false });
        doc.y = rowY + 16;
      });
      doc.moveDown(0.3);
    }

    // Section 3: Shipping
    sectionHeader("Shipping Information");
    fieldRow("Tracking Number", data.shippingTrackingNumber);

    doc.moveDown(0.2);
    if (doc.y + 80 > contentBottom) newPage();
    const boxTop = doc.y;
    doc.rect(margin + 8, boxTop, contentWidth - 8, 68).fill("#eef4ff");
    doc.fontSize(9).fillColor(mutedGray).font("Helvetica-Bold")
      .text("SHIPPED TO:", margin + 18, boxTop + 8, { lineBreak: false });
    doc.fontSize(10).fillColor(primaryColor).font("Helvetica")
      .text("EpiCardz MARKETPLACE ID#2481100", margin + 18, boxTop + 22, { lineBreak: false })
      .text("7560 SW DURHAM RD", margin + 18, boxTop + 34, { lineBreak: false })
      .text("TIGARD, OR, 97224", margin + 18, boxTop + 46, { lineBreak: false });
    doc.y = boxTop + 76;

    // Section 4: Payout Information
    sectionHeader("Payout Information");
    fieldRow("Payout Method", data.payoutMethod);
    fieldRow("Payment Details", data.paymentInfo);

    // ═══════════════════════════════════════════════════════════════════════════
    // PHOTO PAGE(S): full width, one per page
    // ═══════════════════════════════════════════════════════════════════════════
    if (data.itemPhotos.length > 0) {
      for (let i = 0; i < data.itemPhotos.length; i++) {
        newPage();

        const pw = doc.page.width;
        const cw = pw - margin * 2;

        // Photo page header banner
        doc.rect(0, 0, pw, 60).fill(primaryColor);
        doc.fontSize(14).fillColor("#ffffff").font("Helvetica-Bold")
          .text(
            `Item Photo${data.itemPhotos.length > 1 ? ` ${i + 1} of ${data.itemPhotos.length}` : ""}`,
            margin, 18,
            { align: "center", width: cw }
          );
        doc.fontSize(9).fillColor("#aaaaaa").font("Helvetica")
          .text(`Submission ID: #${data.submissionId}`, margin, 40, { align: "center", width: cw });

        // Available area: between header (60) and footer zone
        const imgAreaTop = 75;
        const imgAreaBottom = doc.page.height - FOOTER_HEIGHT - 15;
        const maxImgWidth = cw;
        const maxImgHeight = imgAreaBottom - imgAreaTop;

        try {
          const photoData = data.itemPhotos[i];
          const base64Data = photoData.includes(",") ? photoData.split(",")[1] : photoData;
          const imgBuffer = Buffer.from(base64Data, "base64");

          doc.image(imgBuffer, margin, imgAreaTop, {
            fit: [maxImgWidth, maxImgHeight],
            align: "center",
            valign: "center",
          });
        } catch {
          doc.rect(margin, imgAreaTop, maxImgWidth, 200).stroke("#cccccc");
          doc.fontSize(10).fillColor(mutedGray)
            .text("[Photo could not be embedded]", margin, imgAreaTop + 90, { align: "center", width: maxImgWidth });
        }

        // Reset y to stay within content area (don't let image push past footer zone)
        doc.y = Math.min(doc.y, contentBottom - 5);
      }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // TERMS PAGE(S): Service Agreement
    // ═══════════════════════════════════════════════════════════════════════════
    newPage();

    sectionHeader("Service Agreement — Weekly Auction Submission Form");
    doc.moveDown(0.3);
    doc.fontSize(8).fillColor(mutedGray).font("Helvetica")
      .text("Last Updated: February 2026", margin + 8, doc.y);
    doc.moveDown(0.6);

    const termsText = [
      {
        title: "1. INTRODUCTION",
        body: 'This Service Agreement ("Agreement") governs the terms under which you ("Customer") engage Miko Collectibles and Analytics LLC, operating under the brand Epicardz ("the Company"), to facilitate the sale of items. By submitting this form, you agree to the terms outlined in this Agreement. The Customer acknowledges that the Company acts solely as a service-based broker and does not operate as a physical warehouse or shipping hub.',
      },
      {
        title: "2. SHIPPING AND POSSESSION LIABILITY",
        body: "The Customer is responsible for shipping items directly to the designated Fanatics (formerly PWCC) facility. The Company does not take physical possession, custody, or control of any items at any point in the process. Consequently, the Company is not liable for any loss, theft, or damage that occurs during transit or while items are held by Fanatics. Any claims regarding the physical condition or loss of items must be handled between the Customer, the shipping carrier, and/or Fanatics.",
      },
      {
        title: "3. AUTHENTICITY AND BROKERAGE ROLE",
        body: "The Company's role is strictly limited to administrative curation, account management, and facilitation of the auction listing on the Fanatics platform. The Customer warrants that all items provided are authentic and unaltered. If an item is rejected by Fanatics for authenticity or condition issues, the Customer is responsible for all associated return shipping costs and any administrative penalties assessed by Fanatics.",
      },
      {
        title: "4. PAYOUTS AND FEES",
        body: "The Company will adhere to the payout percentages and calculation rules as displayed on the Epicardz Weekly Auction Submission Form. By submitting this form, the Customer acknowledges and agrees to these established rates. All payout rates are as referenced in the payout chart on the submission form, unless a different rate has been explicitly agreed upon in a separate written or recorded conversation between the Customer and the Company prior to submission. Payment will be made via the option the Customer selected in the form. All third-party transaction fees (including but not limited to Wire fees, PayPal fees, or Wise conversion fees) will be deducted from the final payout.",
      },
      {
        title: "5. PAYMENT SCHEDULE",
        body: "Payments for sold items will be made on the Friday following the release of funds from Fanatics. The Company is not responsible for delays caused by Fanatics' internal payout cycles or buyer non-payment.",
      },
      {
        title: "6. UNPAID ITEMS AND RE-LISTING",
        body: "If an item goes unpaid, the Customer will be notified. If the Customer does not submit a request to withdraw or reschedule the card within 48 hours, it will be listed in the next available auction block by default.",
      },
      {
        title: "7. FEES FOR WITHDRAWING CARDS",
        body: "Should the Customer choose to withdraw a card after it has been processed or after an unpaid auction, the Customer will be responsible for all withdrawal fees, storage fees, and return shipping costs as determined by Fanatics.",
      },
      {
        title: "8. LIMITATION OF LIABILITY",
        body: "The Company is a service provider only and provides no insurance for the Customer's property. The Company shall not be held liable for technical errors on the Fanatics platform, market price fluctuations, or the financial status of the auction house.",
      },
      {
        title: "9. GOVERNING LAW",
        body: "This Agreement shall be governed by and construed in accordance with the laws of the State of North Carolina. Each party expressly consents to the jurisdiction of the courts of North Carolina for any litigation arising from this Agreement.",
      },
      {
        title: "10. TAX OBLIGATIONS AND RELATIONSHIP DISCLOSURE",
        body: "The Customer is solely responsible for reporting any income arising from the sale of consigned items to applicable tax authorities, and the Company does not assume responsibility for the Customer's tax reporting obligations. Payments made to the Customer represent the transfer of proceeds from the sale of the Customer's property, net of service fees, and are not compensation for services rendered to the Company. Nothing in this Agreement shall be construed as creating an employment, partnership, or independent contractor relationship between the Company and the Customer. The Customer agrees to provide accurate identifying and tax-related information (including Form W-9 upon request) for compliance and recordkeeping purposes, and the Company maintains records of all transactions and payouts for accounting, compliance, and regulatory purposes.",
      },
    ];

    for (const section of termsText) {
      if (doc.y + 60 > contentBottom) newPage();
      doc.fontSize(9).fillColor(darkGray).font("Helvetica-Bold")
        .text(section.title, margin + 8, doc.y, { width: contentWidth - 8 });
      doc.moveDown(0.2);
      doc.fontSize(9).fillColor(mutedGray).font("Helvetica")
        .text(section.body, margin + 8, doc.y, { width: contentWidth - 8 });
      doc.moveDown(0.8);
    }

    // Customer acknowledgement
    if (doc.y + 60 > contentBottom) newPage();
    doc.moveDown(0.5);
    doc.fontSize(9).fillColor(darkGray).font("Helvetica-Bold")
      .text("Customer Agreement:", margin + 8, doc.y);
    doc.moveDown(0.3);
    doc.fontSize(9).fillColor(mutedGray).font("Helvetica")
      .text(
        `By submitting this form, ${data.firstName} ${data.lastName} (${data.email}) has agreed to the above terms and conditions.`,
        margin + 8, doc.y,
        { width: contentWidth - 8 }
      );

    // ─── Flush and draw footer on every page via bufferPages ──────────────────
    const totalPages = (doc as any).bufferedPageRange().count;
    for (let p = 0; p < totalPages; p++) {
      doc.switchToPage(p);
      const pw = doc.page.width;
      const ph = doc.page.height;
      const footerY = ph - FOOTER_HEIGHT;

      // Draw footer background rectangle
      doc.rect(0, footerY, pw, FOOTER_HEIGHT).fill(primaryColor);

      // Draw footer text using doc.text() with explicit y coordinates
      // Temporarily set bottom margin to 0 so PDFKit doesn't overflow when drawing in the footer area
      const savedY = doc.y;
      const pageMargins = (doc as any).page.margins;
      const savedBottomMargin = pageMargins.bottom;
      pageMargins.bottom = 0;

      doc.font("Helvetica").fontSize(8).fillColor("#aaaaaa");
      doc.text(
        "Miko Collectibles & Analytics LLC  \u2022  DBA EpiCardz  \u2022  mikocollectibles@gmail.com",
        margin, footerY + 12,
        { align: "center", width: pw - margin * 2, lineBreak: false }
      );
      doc.font("Helvetica").fontSize(7).fillColor("#888888");
      doc.text(
        "This document is a record of your Fanatics Auction consignment submission.",
        margin, footerY + 28,
        { align: "center", width: pw - margin * 2, lineBreak: false }
      );

      // Restore margin and cursor
      pageMargins.bottom = savedBottomMargin;
      doc.y = savedY;
    }

    doc.end();
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
}
