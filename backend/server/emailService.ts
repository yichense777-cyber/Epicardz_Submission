import nodemailer from "nodemailer";

const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587", 10);
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASSWORD = process.env.SMTP_PASSWORD || "";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "";

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!transporter) {
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
      throw new Error("Email configuration is missing. Please configure SMTP settings.");
    }

    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: false, // true for 465, false for other ports
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASSWORD,
      },
    });
  }
  return transporter;
}

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType?: string;
  }>;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const transport = getTransporter();
    
    await transport.sendMail({
      from: `"Epicardz" <${SMTP_USER}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments,
    });

    console.log(`[Email] Successfully sent email to ${options.to}`);
    return true;
  } catch (error) {
    console.error("[Email] Failed to send email:", error);
    return false;
  }
}

export async function sendFormSubmissionEmail(
  formData: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    instagram?: string;
    country: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    postalCode: string;
    insuranceYesNo?: string;
    insuranceAmount?: number;
    customsValue?: number;
    signatureRequired: string;
    items: Array<{ name: string; price: string }>;
    notes?: string;
    submissionId: number;
  },
  pdfBuffer: Buffer
): Promise<boolean> {
  const itemsList = formData.items
    .map((item, i) => `${i + 1}. ${item.name} - ${item.price}`)
    .join("<br>");

  const shippingInfo =
    formData.country === "United States"
      ? `<strong>Insurance:</strong> ${formData.insuranceYesNo || "N/A"}<br>
         <strong>Insurance Amount:</strong> $${formData.insuranceAmount || 0}`
      : `<strong>Customs Value:</strong> $${formData.customsValue || 0}`;

  const htmlContent = `
    <h2>New Middleman Agreement Submission</h2>
    
    <h3>Buyer Information</h3>
    <p>
      <strong>Name:</strong> ${formData.firstName} ${formData.lastName}<br>
      <strong>Email:</strong> ${formData.email}<br>
      <strong>Phone:</strong> ${formData.phone || "N/A"}<br>
      <strong>Instagram:</strong> ${formData.instagram || "N/A"}
    </p>
    
    <h3>Shipping Address</h3>
    <p>
      ${formData.address1}<br>
      ${formData.address2 ? formData.address2 + "<br>" : ""}
      ${formData.city}, ${formData.state} ${formData.postalCode}<br>
      ${formData.country}
    </p>
    
    <h3>Shipping Options</h3>
    <p>
      ${shippingInfo}<br>
      <strong>Signature Required:</strong> ${formData.signatureRequired}
    </p>
    
    <h3>Items</h3>
    <p>${itemsList}</p>
    
    <h3>Additional Notes</h3>
    <p>${formData.notes || "None"}</p>
    
    <p><strong>Submission ID:</strong> ${formData.submissionId}</p>
    
    <hr>
    <p style="color: #666; font-size: 12px;">
      The completed agreement PDF is attached to this email.
    </p>
  `;

  return sendEmail({
    to: ADMIN_EMAIL,
    subject: `New Form Submission - ${formData.firstName} ${formData.lastName} (ID: ${formData.submissionId})`,
    html: htmlContent,
    attachments: [
      {
        filename: `Middleman_Agreement_${formData.lastName}_${formData.submissionId}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });
}

// Test function to verify SMTP configuration
export async function testEmailConnection(): Promise<boolean> {
  try {
    const transport = getTransporter();
    await transport.verify();
    console.log("[Email] SMTP connection verified successfully");
    return true;
  } catch (error) {
    console.error("[Email] SMTP connection failed:", error);
    return false;
  }
}

export async function sendSellerFormSubmissionEmail(
  formData: {
    firstName: string;
    lastName: string;
    country: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    postalCode: string;
    email: string;
    phone?: string;
    instagram?: string;
    payoutMethod: string;
    paymentAddress: string;
    items: Array<{ name: string; price: string }>;
    notes?: string;
    submissionId: number;
    itemPhotos: string[]; // Array of base64 data URLs
  },
  pdfBuffer: Buffer
): Promise<boolean> {
  const itemsList = formData.items
    .map((item, i) => `${i + 1}. ${item.name} - ${item.price}`)
    .join("<br>");

  const htmlContent = `
    <h2>New Seller Middleman Agreement Submission</h2>
    
    <h3>Seller Information</h3>
    <p>
      <strong>Name:</strong> ${formData.firstName} ${formData.lastName}<br>
      <strong>Email:</strong> ${formData.email}<br>
      <strong>Phone:</strong> ${formData.phone || "N/A"}<br>
      <strong>Instagram:</strong> ${formData.instagram || "N/A"}
    </p>
    
    <h3>Seller Address</h3>
    <p>
      ${formData.address1}<br>
      ${formData.address2 ? formData.address2 + "<br>" : ""}
      ${formData.city}, ${formData.state} ${formData.postalCode}<br>
      ${formData.country}
    </p>
    
    <h3>Shipping Instructions</h3>
    <p style="background-color: #e3f2fd; padding: 15px; border-left: 4px solid #2196f3;">
      Please ship items to the address provided in your confirmation message.
    </p>
    
    <h3>Payout Information</h3>
    <p>
      <strong>Payout Method:</strong> ${formData.payoutMethod}<br>
      <strong>Payment Address:</strong> ${formData.paymentAddress}
    </p>
    
    <h3>Items</h3>
    <p>${itemsList}</p>
    
    <h3>Item Photos</h3>
    <p><strong>Number of Photos Uploaded:</strong> ${formData.itemPhotos.length} (see attached image below)</p>
    
    <h3>Additional Notes</h3>
    <p>${formData.notes || "None"}</p>
    
    <p><strong>Submission ID:</strong> ${formData.submissionId}</p>
    
    <hr>
    <p style="color: #666; font-size: 12px;">
      The completed seller agreement PDF is attached to this email.
    </p>
  `;

  // Build attachments: always include PDF, add first photo if present
  const attachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [
    {
      filename: `Seller_Agreement_${formData.lastName}_${formData.submissionId}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf",
    },
  ];

  if (formData.itemPhotos.length > 0) {
    const photoDataUrl = formData.itemPhotos[0];
    const matches = photoDataUrl.match(/^data:([a-zA-Z0-9+/]+\/[a-zA-Z0-9+/]+);base64,(.+)$/);
    if (matches) {
      const mimeType = matches[1];
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      const imageBuffer = Buffer.from(matches[2], "base64");
      // Only attach if under 1 MB (1,048,576 bytes)
      if (imageBuffer.byteLength <= 1_048_576) {
        attachments.push({
          filename: `Seller_Photo_${formData.lastName}_${formData.submissionId}.${ext}`,
          content: imageBuffer,
          contentType: mimeType,
        });
      }
    }
  }

  return sendEmail({
    to: ADMIN_EMAIL,
    subject: `New Seller Form Submission - ${formData.firstName} ${formData.lastName} (ID: ${formData.submissionId})`,
    html: htmlContent,
    attachments,
  });
}

export interface FanaticsFormEmailData {
  firstName: string;
  lastName: string;
  email: string;
  instagram?: string;
  cardDetails: Array<{
    cardName: string;
    gradingCompany: string;
    grade?: string;
    certNumber: string;
  }>;
  totalEstimatedValue: string;
  shippingTrackingNumber: string;
  payoutMethod: string;
  paymentInfo: string;
  submissionId: number;
  itemPhotos?: string[]; // Array of base64 data URLs
}

export async function sendFanaticsFormSubmissionEmail(
  formData: FanaticsFormEmailData,
  pdfBuffer: Buffer
): Promise<boolean> {
  const filledCards = formData.cardDetails.filter(c => c.cardName || c.gradingCompany || c.certNumber);
  const cardRows = filledCards
    .map((c, i) => `<tr style="background:${i % 2 === 0 ? "#f9f9f9" : "#ffffff"}">
      <td style="padding:6px 10px;border:1px solid #ddd;">${c.cardName || "—"}</td>
      <td style="padding:6px 10px;border:1px solid #ddd;">${c.gradingCompany || "—"}</td>
      <td style="padding:6px 10px;border:1px solid #ddd;">${c.grade || "—"}</td>
      <td style="padding:6px 10px;border:1px solid #ddd;">${c.certNumber || "—"}</td>
    </tr>`)
    .join("");

  const htmlContent = `
    <h2>New Fanatics Auction Consignment Submission</h2>
    <p><strong>Submission ID:</strong> ${formData.submissionId}</p>
    <p><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>

    <h3>Personal Information</h3>
    <p>
      <strong>Name:</strong> ${formData.firstName} ${formData.lastName}<br>
      <strong>Email:</strong> ${formData.email}<br>
      ${formData.instagram ? `<strong>Instagram:</strong> ${formData.instagram}<br>` : ""}
    </p>

    <h3>Consignment Details</h3>
    <p><strong>Total Estimated Value:</strong> ${formData.totalEstimatedValue}</p>

    ${filledCards.length > 0 ? `
    <table style="border-collapse:collapse;width:100%;margin-top:8px;">
      <thead>
        <tr style="background:#1a1a2e;color:#fff;">
          <th style="padding:8px 10px;border:1px solid #ddd;text-align:left;">Card Name</th>
          <th style="padding:8px 10px;border:1px solid #ddd;text-align:left;">Grading Company</th>
          <th style="padding:8px 10px;border:1px solid #ddd;text-align:left;">Grade</th>
          <th style="padding:8px 10px;border:1px solid #ddd;text-align:left;">Cert Number</th>
        </tr>
      </thead>
      <tbody>${cardRows}</tbody>
    </table>` : ""}

    <h3>Shipping</h3>
    <p><strong>Tracking Number:</strong> ${formData.shippingTrackingNumber}</p>

    <h3>Payout Information</h3>
    <p>
      <strong>Payout Method:</strong> ${formData.payoutMethod}<br>
      <strong>Payment Details:</strong> ${formData.paymentInfo}
    </p>

    <hr>
    <p style="color:#666;font-size:12px;">
      The completed Fanatics consignment agreement PDF is attached to this email.
    </p>
  `;

  // Build attachments: always include PDF, add photo if present
  const attachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [
    {
      filename: `Fanatics_Consignment_${formData.lastName}_${formData.submissionId}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf",
    },
  ];

  if (formData.itemPhotos && formData.itemPhotos.length > 0) {
    const photoDataUrl = formData.itemPhotos[0];
    const matches = photoDataUrl.match(/^data:([a-zA-Z0-9+/]+\/[a-zA-Z0-9+/]+);base64,(.+)$/);
    if (matches) {
      const mimeType = matches[1];
      const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      const imageBuffer = Buffer.from(matches[2], "base64");
      // Only attach if under 1 MB (1,048,576 bytes)
      if (imageBuffer.byteLength <= 1_048_576) {
        attachments.push({
          filename: `Fanatics_Photo_${formData.lastName}_${formData.submissionId}.${ext}`,
          content: imageBuffer,
          contentType: mimeType,
        });
      }
    }
  }

  return sendEmail({
    to: ADMIN_EMAIL,
    subject: `New Fanatics Consignment Submission - ${formData.firstName} ${formData.lastName} (ID: ${formData.submissionId})`,
    html: htmlContent,
    attachments,
  });
}
