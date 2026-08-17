import { jsPDF } from "jspdf";

interface BuyerFormData {
  formType?: "buyer";
  firstName: string;
  lastName: string;
  country: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  postalCode: string;
  phone?: string;
  email: string;
  instagram?: string;
  insuranceYesNo?: string;
  insuranceAmount?: number;
  customsValue?: number;
  signatureRequired: string;
  items: Array<{ name: string; price: string }>;
  notes?: string;
  signature: string;
  submissionId: number;
}

interface SellerFormData {
  formType: "seller";
  firstName: string;
  lastName: string;
  country: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  postalCode: string;
  phone?: string;
  email: string;
  instagram?: string;
  payoutMethod: string;
  paymentAddress: string;
  items: Array<{ name: string; price: string }>;
  itemPhotos?: string[];
  notes?: string;
  signature: string;
  submissionId: number;
}

interface FanaticsFormData {
  formType: "fanatics";
  firstName: string;
  lastName: string;
  email: string;
  instagram?: string;
  cardDetails: Array<{ cardName: string; gradingCompany: string; certNumber: string }>;
  totalEstimatedValue: string;
  itemPhotos?: string[];
  shippingTrackingNumber: string;
  payoutMethod: string;
  paymentInfo: string;
  submissionId?: number;
}

type FormData = BuyerFormData | SellerFormData | FanaticsFormData;

export function generateAgreementPDF(data: FormData): void {
  if (data.formType === "seller") {
    generateSellerPDF(data);
  } else if (data.formType === "fanatics") {
    generateFanaticsPDF(data);
  } else {
    generateBuyerPDF(data);
  }
}

function generateBuyerPDF(data: BuyerFormData): void {
  const doc = new jsPDF();
  let yPos = 20;
  const lineHeight = 7;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;

  const addText = (text: string, fontSize: number = 10, isBold: boolean = false) => {
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, yPos);
    yPos += lines.length * lineHeight;
  };

  const checkPageBreak = (_requiredSpace: number = 20) => {
    if (yPos > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      yPos = 20;
    }
  };

  // Header
  addText("MIDDLEMAN AGREEMENT", 18, true);
  addText("Buyer Form", 12);
  yPos += 5;

  // Submission metadata
  addText(`Submission ID: ${data.submissionId}`, 9);
  addText(`Date: ${new Date().toLocaleString()}`, 9);
  yPos += 5;

  // Personal Information
  checkPageBreak();
  addText("Personal Information", 14, true);
  addText(`Name: ${data.firstName} ${data.lastName}`);
  addText(`Email: ${data.email}`);
  if (data.phone) addText(`Phone: ${data.phone}`);
  if (data.instagram) addText(`Instagram: ${data.instagram}`);
  yPos += 5;

  // Shipping Address
  checkPageBreak();
  addText("Shipping Address", 14, true);
  addText(data.address1);
  if (data.address2) addText(data.address2);
  addText(`${data.city}, ${data.state} ${data.postalCode}`);
  addText(data.country);
  yPos += 5;

  // Shipping Options
  checkPageBreak();
  addText("Shipping Options", 14, true);
  if (data.country === "United States") {
    if (data.insuranceYesNo) addText(`Purchase Shipping Insurance: ${data.insuranceYesNo}`);
    if (data.insuranceAmount !== undefined) addText(`Insurance Amount: $${data.insuranceAmount}`);
  } else {
    if (data.customsValue !== undefined) addText(`Customs Declaration Value: $${data.customsValue}`);
  }
  if (data.signatureRequired) addText(`Signature Required on Delivery: ${data.signatureRequired}`);
  yPos += 5;

  // Item Details
  checkPageBreak();
  addText("Item Details", 14, true);
  data.items.forEach((item, index) => {
    checkPageBreak();
    addText(`${index + 1}. ${item.name} — ${item.price}`);
  });
  yPos += 5;

  // Additional Notes
  if (data.notes) {
    checkPageBreak();
    addText("Additional Notes", 14, true);
    addText(data.notes);
    yPos += 5;
  }

  // Terms & Conditions — Buyer section only
  checkPageBreak(40);
  addText("TERMS & CONDITIONS", 16, true);
  addText("Full agreement: epicardz.com/terms — Last Updated: February 2026", 9);
  yPos += 5;

  const buyerTermsSections = [
    {
      title: "WEBSITE TERMS & CONDITIONS",
      subsections: [
        { heading: "1. Acceptance of Terms", body: `By accessing and using the EpiCardz website and services (operated by Miko Collectibles and Analytics LLC), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to these terms, please do not use our services. EpiCardz is a brand of Miko Collectibles and Analytics LLC.` },
        { heading: "2. Use of Services", body: `EpiCardz provides a consignment marketplace platform for trading cards. Users must be at least 18 years old or have parental consent to use our services. You agree to provide accurate information and maintain the security of your account credentials.` },
        { heading: "3. Consignment Terms", body: `All items consigned through EpiCardz remain the property of the consignor until sold. EpiCardz acts as an agent to facilitate sales. Commission rates and payout terms vary by consignment program and are disclosed prior to consignment acceptance.` },
        { heading: "4. Listing Accuracy", body: `While we strive to provide accurate descriptions and images of all listed items, EpiCardz does not guarantee the accuracy of third-party grading services or card authenticity. Buyers are encouraged to review all available information before purchase.` },
        { heading: "5. Payment and Fees", body: `Payment terms, processing fees, and commission structures are disclosed at the time of consignment or purchase. EpiCardz reserves the right to modify fee structures with 30 days notice to active consignors.` },
        { heading: "6. Shipping and Insurance", body: `Consignors are responsible for shipping items to EpiCardz according to provided instructions. Insurance recommendations will be provided based on item value. EpiCardz is not liable for items lost or damaged during consignor shipping.` },
        { heading: "7. Limitation of Liability", body: `EpiCardz shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of our services. Our total liability shall not exceed the fees paid by you in the twelve months preceding the claim.` },
        { heading: "8. Intellectual Property", body: `All content on the EpiCardz website, including logos, designs, text, and images (excluding user-submitted content), is the property of EpiCardz and protected by copyright laws. Unauthorized use is prohibited.` },
        { heading: "9. Modifications to Terms", body: `EpiCardz reserves the right to modify these terms at any time. Continued use of our services after changes constitutes acceptance of the modified terms. Material changes will be communicated via email to registered users.` },
      ],
    },
    {
      title: "MIDDLEMAN SERVICE TERMS & CONDITIONS — FOR BUYERS",
      subsections: [
        { heading: "", body: `By submitting payment or authorizing a transaction, Buyer agrees that Miko Collectibles & Analytics LLC, doing business as EpiCardz, acts solely as a middleman and not as the seller or owner of any item.\n\nAll transactions are final with no returns, refunds, or chargebacks permitted. EpiCardz makes no guarantees regarding authenticity, condition, grading outcomes, sealed product contents, manufacturer defects, or future value, and any inspection performed is limited to basic visual review only.\n\nBuyer is responsible for shipping costs and selection, and all risk of loss transfers to Buyer once the item is tendered to the carrier. Any shipping insurance purchased is obtained by EpiCardz solely as agent for Buyer, with Buyer as the insured party and beneficiary, and EpiCardz does not guarantee claim approval, payout, replacement, or reimbursement.\n\nEpiCardz is not liable for carrier delays, loss, or damage, sealed product risks, or market fluctuations, and its total liability shall not exceed the service fees paid. Buyer agrees not to initiate chargebacks once services begin.\n\nThis agreement shall be governed by the laws of the State of North Carolina.` },
      ],
    },
  ];

  buyerTermsSections.forEach(({ title, subsections }) => {
    checkPageBreak(30);
    addText(title, 12, true);
    yPos += 3;
    subsections.forEach(({ heading, body }) => {
      checkPageBreak(20);
      if (heading) { addText(heading, 10, true); yPos += 1; }
      addText(body, 9);
      yPos += 4;
    });
    yPos += 3;
  });

  // Customer acknowledgement
  checkPageBreak(25);
  addText("CUSTOMER ACKNOWLEDGEMENT", 11, true);
  yPos += 2;
  addText(`By submitting this form, ${data.firstName} ${data.lastName} (${data.email}) confirms having read, understood, and agreed to all terms and conditions above.`, 9);
  yPos += 4;
  addText(`Agreed on: ${new Date().toLocaleString()}`, 9);

  // Download the PDF
  const fileName = `Middleman_Agreement_Buyer_${data.lastName}_${data.submissionId}.pdf`;
  doc.save(fileName);
}

function generateSellerPDF(data: SellerFormData): void {
  const doc = new jsPDF();
  let yPos = 20;
  const lineHeight = 7;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;

  const addText = (text: string, fontSize: number = 10, isBold: boolean = false) => {
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, yPos);
    yPos += lines.length * lineHeight;
  };

  const checkPageBreak = (_requiredSpace: number = 20) => {
    if (yPos > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      yPos = 20;
    }
  };

  // Header
  addText("MIDDLEMAN AGREEMENT", 18, true);
  addText("Seller Form", 12);
  yPos += 5;

  // Submission metadata
  addText(`Submission ID: ${data.submissionId}`, 9);
  addText(`Date: ${new Date().toLocaleString()}`, 9);
  yPos += 5;

  // Personal Information
  checkPageBreak();
  addText("Personal Information", 14, true);
  addText(`Name: ${data.firstName} ${data.lastName}`);
  addText(`Email: ${data.email}`);
  if (data.phone) addText(`Phone: ${data.phone}`);
  if (data.instagram) addText(`Instagram: ${data.instagram}`);
  yPos += 5;

  // Shipping Address
  checkPageBreak();
  addText("Shipping Address", 14, true);
  addText(data.address1);
  if (data.address2) addText(data.address2);
  addText(`${data.city}, ${data.state} ${data.postalCode}`);
  addText(data.country);
  yPos += 5;

  // Payout Information
  checkPageBreak();
  addText("Payout Information", 14, true);
  addText(`Payout Method: ${data.payoutMethod}`);
  addText(`Payment Address: ${data.paymentAddress}`);
  yPos += 5;

  // Item Details
  checkPageBreak();
  addText("Item Details", 14, true);
  data.items.forEach((item, index) => {
    checkPageBreak();
    addText(`${index + 1}. ${item.name} — ${item.price}`);
  });
  yPos += 5;

  // Item Photos Count
  if (data.itemPhotos && data.itemPhotos.length > 0) {
    checkPageBreak();
    addText(`Number of Item Photos Uploaded: ${data.itemPhotos.length}`);
    yPos += 5;
  }

  // Additional Notes
  if (data.notes) {
    checkPageBreak();
    addText("Additional Notes", 14, true);
    addText(data.notes);
    yPos += 5;
  }

  // Terms & Conditions — Seller section only
  checkPageBreak(40);
  addText("TERMS & CONDITIONS", 16, true);
  addText("Full agreement: epicardz.com/terms — Last Updated: February 2026", 9);
  yPos += 5;

  checkPageBreak(30);
  addText("MIDDLEMAN SERVICE TERMS & CONDITIONS — FOR SELLERS", 12, true);
  yPos += 3;
  addText(`By consigning or submitting items, Seller agrees that Miko Collectibles & Analytics LLC, doing business as EpiCardz, acts solely as a middleman and sales agent and does not guarantee sale price, timing, market value, or buyer demand. Seller represents and warrants that all items are authentic, lawfully owned, free of liens or encumbrances, and accurately described, and that Seller bears full responsibility for authenticity, originality, and condition. EpiCardz may perform basic visual inspection but does not authenticate, grade, or assume liability for undiscovered defects, altered items, or manufacturer issues.\n\nSeller authorizes EpiCardz to list, market, negotiate, and complete sales on Seller's behalf and to deduct agreed-upon fees, commissions, and applicable costs from sale proceeds. Payments made to Seller represent the transfer of proceeds from the sale of Seller's property, net of applicable service fees, and do not constitute compensation for services rendered to EpiCardz. Seller is solely responsible for reporting any income arising from such sales to applicable tax authorities, and EpiCardz does not assume responsibility for Seller's tax reporting obligations. Seller agrees to provide accurate identifying and tax-related information (including Form W-9 upon request) for compliance and recordkeeping purposes.\n\nPayout will be issued to Seller net of fees within the stated payout window after funds clear. All sales are final once completed, and Seller is not entitled to refunds, returns, or chargebacks. Seller agrees not to initiate chargebacks or disputes. EpiCardz is not responsible for carrier delays, loss, or damage during transit, and shipping risk transfers once items are tendered to the carrier. EpiCardz's total liability shall not exceed the service fees earned on the transaction.\n\nNothing in this Agreement shall be construed as creating an employment, partnership, or independent contractor relationship between EpiCardz and Seller. This Agreement shall be governed by the laws of the State of North Carolina.`, 9);
  yPos += 8;

  // Customer acknowledgement
  checkPageBreak(25);
  addText("CUSTOMER ACKNOWLEDGEMENT", 11, true);
  yPos += 2;
  addText(`By submitting this form, ${data.firstName} ${data.lastName} (${data.email}) confirms having read, understood, and agreed to all terms and conditions above.`, 9);
  yPos += 4;
  addText(`Agreed on: ${new Date().toLocaleString()}`, 9);

  // Download the PDF
  const fileName = `Middleman_Agreement_Seller_${data.lastName}_${data.submissionId}.pdf`;
  doc.save(fileName);
}

function generateFanaticsPDF(data: FanaticsFormData): void {
  const doc = new jsPDF();
  let yPos = 20;
  const lineHeight = 7;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;

  const addText = (text: string, fontSize: number = 10, isBold: boolean = false) => {
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.text(lines, margin, yPos);
    yPos += lines.length * lineHeight;
  };

  const checkPageBreak = (_requiredSpace: number = 20) => {
    if (yPos > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      yPos = 20;
    }
  };

  // Header
  addText("EPICARDZ X FANATICS COLLECT", 18, true);
  addText("Weekly Auction Submission Agreement", 12);
  yPos += 5;

  // Company Information
  checkPageBreak();
  addText("EpiCardz Marketplace", 14, true);
  addText("ID#2481100");
  addText("7560 SW DURHAM RD");
  addText("TIGARD, OR 97224");
  yPos += 5;

  // Personal Information
  checkPageBreak();
  addText("Personal Information", 14, true);
  addText(`Name: ${data.firstName} ${data.lastName}`);
  addText(`Email: ${data.email}`);
  if (data.instagram) addText(`Instagram: ${data.instagram}`);
  yPos += 5;

  // Card Details
  checkPageBreak();
  addText("Card Details", 14, true);
  if (data.cardDetails && data.cardDetails.length > 0) {
    data.cardDetails.forEach((card, index) => {
      checkPageBreak();
      const parts = [
        card.cardName ? `Card: ${card.cardName}` : null,
        card.gradingCompany ? `Grading: ${card.gradingCompany}` : null,
        card.certNumber ? `Cert#: ${card.certNumber}` : null,
      ].filter(Boolean).join(" | ");
      addText(`${index + 1}. ${parts || "(no details provided)"}`);
    });
  } else {
    addText("No card details provided.");
  }
  yPos += 5;

  // Consignment Details
  checkPageBreak();
  addText("Consignment Details", 14, true);
  addText(`Total Estimated Value: ${data.totalEstimatedValue}`);
  addText(`Shipping Tracking Number: ${data.shippingTrackingNumber}`);
  yPos += 5;

  // Payout Information
  checkPageBreak();
  addText("Payout Information", 14, true);
  addText(`Payout Method: ${data.payoutMethod}`);
  addText(`Payment Info: ${data.paymentInfo}`);
  yPos += 5;

  // Submission ID and Date
  checkPageBreak();
  if (data.submissionId) addText(`Submission ID: ${data.submissionId}`, 9);
  addText(`Date: ${new Date().toLocaleString()}`, 9);
  yPos += 5;

  // Item Photos — one per page
  if (data.itemPhotos && data.itemPhotos.length > 0) {
    addText(`Item Photos (${data.itemPhotos.length} total)`, 14, true);
    yPos += 3;
    data.itemPhotos.forEach((photoDataUrl, index) => {
      doc.addPage();
      yPos = 20;
      addText(`Item Photo ${index + 1} of ${data.itemPhotos!.length}`, 11, true);
      yPos += 3;
      try {
        // Determine image format from data URL prefix
        const formatMatch = photoDataUrl.match(/^data:image\/(\w+);base64,/);
        const format = formatMatch ? formatMatch[1].toUpperCase() : "JPEG";
        const imgFormat = (format === "JPG" || format === "JPEG") ? "JPEG" : (format === "PNG" ? "PNG" : "JPEG");
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const maxW = pageW - 2 * margin;
        const maxH = pageH - yPos - 20;
        doc.addImage(photoDataUrl, imgFormat, margin, yPos, maxW, Math.min(maxH, maxW * 0.75));
      } catch (err) {
        addText(`[Photo ${index + 1} could not be embedded]`, 9);
      }
    });
    doc.addPage();
    yPos = 20;
  }

  // Full Terms & Conditions
  addText("SERVICE AGREEMENT — TERMS & CONDITIONS", 16, true);
  addText("epicardz.com/fanatics-agreement", 9);
  yPos += 5;

  const sections = [
    {
      title: "1. INTRODUCTION AND SCOPE",
      body: `This Service Agreement ("Agreement") governs the terms under which you ("Customer") engage Miko Collectibles and Analytics LLC, operating under the brand Epicardz ("the Company"), to facilitate the sale of items. By submitting this form, you agree to the terms outlined in this Agreement. The Customer acknowledges that the Company acts solely as a service-based broker and does not operate as a physical warehouse or shipping hub.`,
    },
    {
      title: "2. SHIPPING AND POSSESSION LIABILITY",
      body: `The Customer is responsible for shipping items directly to the designated Fanatics (formerly PWCC) facility. The Company does not take physical possession, custody, or control of any items at any point in the process. Consequently, the Company is not liable for any loss, theft, or damage that occurs during transit or while items are held by Fanatics. Any claims regarding the physical condition or loss of items must be handled between the Customer, the shipping carrier, and/or Fanatics.\n\nSHIP TO:\nEpiCardz MARKETPLACE ID#2481100\n7560 SW DURHAM RD\nTIGARD, OR, 97224`,
    },
    {
      title: "3. AUTHENTICITY AND BROKERAGE ROLE",
      body: `The Company's role is strictly limited to administrative curation, account management, and facilitation of the auction listing on the Fanatics platform. The Customer warrants that all items provided are authentic and unaltered. If an item is rejected by Fanatics for authenticity or condition issues, the Customer is responsible for all associated return shipping costs and any administrative penalties assessed by Fanatics.`,
    },
    {
      title: "4. PAYOUTS AND FEES",
      body: `The Company will adhere to the payout percentages and calculation rules as displayed on the Epicardz Weekly Auction Submission Form. By submitting this form, the Customer acknowledges and agrees to these established rates. All payout rates are as referenced in the payout chart on the submission form, unless a different rate has been explicitly agreed upon in a separate written or recorded conversation between the Customer and the Company prior to submission. Payment will be made via the option the Customer selected in the form. All third-party transaction fees (including but not limited to Wire fees, PayPal fees, or Wise conversion fees) will be deducted from the final payout.`,
    },
    {
      title: "5. PAYMENT SCHEDULE",
      body: `Payments for sold items will be made on the Friday following the release of funds from Fanatics. The Company is not responsible for delays caused by Fanatics' internal payout cycles or buyer non-payment.`,
    },
    {
      title: "6. UNPAID ITEMS AND RE-LISTING",
      body: `If an item goes unpaid, the Customer will be notified. If the Customer does not submit a request to withdraw or reschedule the card within 48 hours, it will be listed in the next available auction block by default.`,
    },
    {
      title: "7. FEES FOR WITHDRAWING CARDS",
      body: `Should the Customer choose to withdraw a card after it has been processed or after an unpaid auction, the Customer will be responsible for all withdrawal fees, storage fees, and return shipping costs as determined by Fanatics.`,
    },
    {
      title: "8. LIMITATION OF LIABILITY",
      body: `The Company is a service provider only and provides no insurance for the Customer's property. The Company shall not be held liable for technical errors on the Fanatics platform, market price fluctuations, or the financial status of the auction house.`,
    },
    {
      title: "9. GOVERNING LAW",
      body: `This Agreement shall be governed by and construed in accordance with the laws of the State of North Carolina. Each party expressly consents to the jurisdiction of the courts of North Carolina for any litigation arising from this Agreement.`,
    },
    {
      title: "10. TAX OBLIGATIONS AND RELATIONSHIP DISCLOSURE",
      body: `The Customer is solely responsible for reporting any income arising from the sale of consigned items to applicable tax authorities, and the Company does not assume responsibility for the Customer's tax reporting obligations. Payments made to the Customer represent the transfer of proceeds from the sale of the Customer's property, net of service fees, and are not compensation for services rendered to the Company. Nothing in this Agreement shall be construed as creating an employment, partnership, or independent contractor relationship between the Company and the Customer. The Customer agrees to provide accurate identifying and tax-related information (including Form W-9 upon request) for compliance and recordkeeping purposes, and the Company maintains records of all transactions and payouts for accounting, compliance, and regulatory purposes.`,
    },
  ];

  sections.forEach(({ title, body }) => {
    checkPageBreak(30);
    addText(title, 11, true);
    yPos += 2;
    addText(body, 9);
    yPos += 5;
  });

  // Customer acknowledgement footer
  checkPageBreak(30);
  addText("CUSTOMER ACKNOWLEDGEMENT", 11, true);
  yPos += 2;
  addText(
    `By submitting this form, ${data.firstName} ${data.lastName} (${data.email}) confirms having read, understood, and agreed to all terms and conditions above.`,
    9
  );
  yPos += 4;
  addText(`Agreed on: ${new Date().toLocaleString()}`, 9);

  // Download
  const fileName = `Fanatics_Consignment_${data.lastName}${data.submissionId ? "_" + data.submissionId : ""}.pdf`;
  doc.save(fileName);
}
