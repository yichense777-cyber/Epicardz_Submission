import PDFDocument from "pdfkit";
import { Readable } from "stream";

interface FormData {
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
  signature?: string;
  submissionId: string;
}

export async function generatePDFBuffer(data: FormData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Helper function to add section header
    const addSectionHeader = (text: string) => {
      doc
        .fontSize(14)
        .font("Helvetica-Bold")
        .text(text, { underline: true })
        .moveDown(0.5);
    };

    // Helper function to add regular text
    const addText = (text: string, options: any = {}) => {
      doc.fontSize(10).font("Helvetica").text(text, options);
    };

    // Header
    doc
      .fontSize(18)
      .font("Helvetica-Bold")
      .text("MIDDLEMAN AGREEMENT", { align: "center" })
      .fontSize(12)
      .text("Buyer Form", { align: "center" })
      .moveDown(2);

    // Company Information
    addSectionHeader("Company Information");
    addText("Miko Collectibles and Analytics LLC");
    addText("10030 Green Level Church Rd");
    addText("Suite 802-222");
    addText("Cary, NC 27519");
    doc.moveDown();

    // Terms & Conditions
    addSectionHeader("Terms & Conditions");
    const terms =
      "By submitting payment or authorizing a transaction, Buyer agrees that Miko Collectibles & Analytics LLC, doing business as EpiCardz, acts solely as a middleman and not as the seller or owner of any item; all transactions are final with no returns, refunds, or chargebacks permitted; EpiCardz makes no guarantees regarding authenticity, condition, grading outcomes, sealed product contents, manufacturer defects, or future value and any inspection performed is limited to basic visual review only; Buyer is responsible for shipping costs and selection, and all risk of loss transfers to Buyer once the item is tendered to the carrier; any shipping insurance purchased is obtained by EpiCardz solely as agent for Buyer, with Buyer as the insured party and beneficiary, and EpiCardz does not guarantee claim approval, payout, replacement, or reimbursement; EpiCardz is not liable for carrier delays, loss, or damage, sealed product risks, or market fluctuations, and its total liability shall not exceed the service fees paid; Buyer agrees not to initiate chargebacks once services begin; and this agreement shall be governed by the laws of the State of North Carolina.";
    addText(terms, { align: "justify" });
    doc.moveDown();

    // Personal Information
    addSectionHeader("Personal Information");
    addText(`Name: ${data.firstName} ${data.lastName}`);
    addText(`Email: ${data.email}`);
    if (data.phone) addText(`Phone: ${data.phone}`);
    if (data.instagram) addText(`Instagram: ${data.instagram}`);
    doc.moveDown();

    // Shipping Address
    addSectionHeader("Shipping Address");
    addText(data.address1);
    if (data.address2) addText(data.address2);
    addText(`${data.city}, ${data.state} ${data.postalCode}`);
    addText(data.country);
    doc.moveDown();

    // Shipping Options
    addSectionHeader("Shipping Options");
    if (data.country === "United States") {
      if (data.insuranceYesNo) addText(`Insurance: ${data.insuranceYesNo}`);
      if (data.insuranceAmount !== undefined)
        addText(`Insurance Amount: $${data.insuranceAmount}`);
    } else {
      if (data.customsValue !== undefined)
        addText(`Customs Declaration Value: $${data.customsValue}`);
    }
    addText(`Signature Required: ${data.signatureRequired}`);
    doc.moveDown();

    // Items
    addSectionHeader("Item Details");
    data.items.forEach((item, index) => {
      addText(`${index + 1}. ${item.name} - ${item.price}`);
    });
    doc.moveDown();

    // Additional Notes
    if (data.notes) {
      addSectionHeader("Additional Notes");
      addText(data.notes);
      doc.moveDown();
    }

    // Submission ID and Date
    doc
      .fontSize(9)
      .text(`Submission ID: ${data.submissionId}`)
      .text(`Date: ${new Date().toLocaleString()}`);

    doc.end();
  });
}
