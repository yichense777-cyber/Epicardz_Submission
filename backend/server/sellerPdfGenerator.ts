import PDFDocument from "pdfkit";

export interface SellerFormData {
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
  itemPhotos: string[]; // Array of base64 data URLs
  notes?: string;
  signatureDataUrl?: string;
  submissionId: number;
}

export function generateSellerPDF(data: SellerFormData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header with logo placeholder and title
    doc.fontSize(24).font("Helvetica-Bold").text("Middleman Agreement", { align: "center" });
    doc.fontSize(12).font("Helvetica").text("Seller Form", { align: "center" });
    doc.moveDown();

    // Submission ID
    doc.fontSize(10).text(`Submission ID: ${data.submissionId}`, { align: "right" });
    doc.moveDown();

    // Company Information
    doc.fontSize(14).font("Helvetica-Bold").text("Company Information");
    doc.fontSize(10).font("Helvetica");
    doc.text("Miko Collectibles and Analytics LLC");
    doc.text("10030 Green Level Church Rd");
    doc.text("Suite 802-222");
    doc.text("Cary, NC 27519");
    doc.moveDown();

    // Terms and Conditions
    doc.fontSize(14).font("Helvetica-Bold").text("Terms & Conditions");
    doc.fontSize(9).font("Helvetica");
    const terms = `By consigning or submitting items, Seller agrees that Miko Collectibles & Analytics LLC, doing business as EpiCardz, acts solely as a middleman and sales agent and does not guarantee sale price, timing, market value, or buyer demand; Seller represents and warrants that all items are authentic, lawfully owned, free of liens or encumbrances, and accurately described, and that Seller bears full responsibility for authenticity, originality, and condition; EpiCardz may perform basic visual inspection but does not authenticate, grade, or assume liability for undiscovered defects, altered items, or manufacturer issues; all sales are final once completed and Seller is not entitled to refunds, returns, or chargebacks; Seller authorizes EpiCardz to list, market, negotiate, and complete sales on Seller's behalf and to deduct agreed-upon fees, commissions, and applicable costs from sale proceeds; payout will be issued to Seller net of fees within the stated payout window after funds clear; EpiCardz is not responsible for carrier delays, loss, or damage during transit and shipping risk transfers once items are tendered to the carrier; EpiCardz's total liability shall not exceed the service fees earned on the transaction; Seller agrees not to initiate chargebacks or disputes; and this agreement shall be governed by the laws of the State of North Carolina.`;
    doc.text(terms, { align: "justify", lineGap: 2 });
    doc.moveDown();

    // Personal Information
    doc.addPage();
    doc.fontSize(14).font("Helvetica-Bold").text("Personal Information");
    doc.fontSize(10).font("Helvetica");
    doc.text(`Name: ${data.firstName} ${data.lastName}`);
    if (data.phone) doc.text(`Phone: ${data.phone}`);
    doc.text(`Email: ${data.email}`);
    if (data.instagram) doc.text(`Instagram: ${data.instagram}`);
    doc.moveDown();

    // Seller Address
    doc.fontSize(14).font("Helvetica-Bold").text("Seller Address");
    doc.fontSize(10).font("Helvetica");
    doc.text(data.address1);
    if (data.address2) doc.text(data.address2);
    doc.text(`${data.city}, ${data.state} ${data.postalCode}`);
    doc.text(data.country);
    doc.moveDown();

    // Shipping Instructions
    doc.fontSize(14).font("Helvetica-Bold").text("Shipping Instructions");
    doc.fontSize(10).font("Helvetica");
    doc.text("Please ship items to the address provided in your confirmation message.");
    doc.moveDown();

    // Payout Information
    doc.fontSize(14).font("Helvetica-Bold").text("Payout Information");
    doc.fontSize(10).font("Helvetica");
    doc.text(`Payout Method: ${data.payoutMethod}`);
    doc.text(`Payment Address: ${data.paymentAddress}`);
    doc.moveDown();

    // Item Details
    doc.fontSize(14).font("Helvetica-Bold").text("Item Details");
    doc.fontSize(10).font("Helvetica");
    data.items.forEach((item, index) => {
      doc.text(`${index + 1}. ${item.name} - $${item.price}`);
    });
    doc.moveDown();

    // Item Photos
    if (data.itemPhotos && data.itemPhotos.length > 0) {
      doc.fontSize(14).font("Helvetica-Bold").text("Item Photos");
      doc.fontSize(10).font("Helvetica");
      doc.text(`Number of photos: ${data.itemPhotos.length}`);
      doc.moveDown(0.5);

      // Add each photo to the PDF
      for (let i = 0; i < data.itemPhotos.length; i++) {
        try {
          const base64Data = data.itemPhotos[i].replace(/^data:image\/\w+;base64,/, "");
          const imageBuffer = Buffer.from(base64Data, "base64");
          
          // Check if we need a new page
          if (doc.y > 600) {
            doc.addPage();
          }
          
          doc.text(`Photo ${i + 1}:`);
          doc.image(imageBuffer, { width: 200, fit: [200, 200] });
          doc.moveDown(0.5);
        } catch (error) {
          console.error(`Error adding photo ${i + 1} to PDF:`, error);
          doc.text(`[Photo ${i + 1} could not be embedded]`);
        }
      }
      doc.moveDown();
    }

    // Additional Notes
    if (data.notes) {
      doc.fontSize(14).font("Helvetica-Bold").text("Additional Notes");
      doc.fontSize(10).font("Helvetica");
      doc.text(data.notes);
      doc.moveDown();
    }

    // Signature (only if provided)
    if (data.signatureDataUrl) {
      doc.fontSize(14).font("Helvetica-Bold").text("Signature");
      try {
        const base64Data = data.signatureDataUrl.replace(/^data:image\/\w+;base64,/, "");
        const imageBuffer = Buffer.from(base64Data, "base64");
        doc.image(imageBuffer, { width: 200, height: 50 });
      } catch (error) {
        console.error("Error adding signature to PDF:", error);
        doc.fontSize(10).font("Helvetica").text("[Signature image could not be embedded]");
      }
      doc.moveDown();
    }
    doc.fontSize(10).font("Helvetica");
    doc.text(`Agreed by: ${data.firstName} ${data.lastName}`);
    doc.text(`Date: ${new Date().toLocaleDateString()}`);

    doc.end();
  });
}
