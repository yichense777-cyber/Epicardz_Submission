import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { getDb } from "./db";
import { formSubmissions, sellerSubmissions, fanaticsSubmissions } from "../drizzle/schema";
import { sql } from "drizzle-orm";
import { generatePDFBuffer } from "./pdfGenerator";
import { sendFormSubmissionEmail } from "./emailService";
import { storagePut } from "./storage";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  form: router({
    submit: publicProcedure
      .input(
        z.object({
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          country: z.string().min(1),
          address1: z.string().min(1),
          address2: z.string().optional(),
          city: z.string().min(1),
          state: z.string().min(1),
          postalCode: z.string().min(1),
          phone: z.string().optional(),
          email: z.string().email(),
          instagram: z.string().optional(),
          insuranceYesNo: z.string().optional(),
          insuranceAmount: z.number().optional(),
          customsValue: z.number().optional(),
          signatureRequired: z.string().min(1),
          items: z.array(
            z.object({
              name: z.string().min(1),
              price: z.string().min(1),
            })
          ),
          notes: z.string().optional(),
          signature: z.string().optional(),
          agreedToTerms: z.boolean(),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) {
          throw new Error("Database not available");
        }

        // Insert into database
        const [result] = await db.insert(formSubmissions).values({
          firstName: input.firstName,
          lastName: input.lastName,
          country: input.country,
          address1: input.address1,
          address2: input.address2 || null,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          phone: input.phone || null,
          email: input.email,
          instagram: input.instagram || null,
          insuranceYesNo: input.insuranceYesNo || null,
          insuranceAmount: input.insuranceAmount || null,
          customsValue: input.customsValue || null,
          signatureRequired: input.signatureRequired,
          items: JSON.stringify(input.items),
          notes: input.notes || null,
          signature: input.signature || null,
          agreedToTerms: input.agreedToTerms ? 1 : 0,
        }).$returningId();
        
        const submissionId = result?.id || 0;

        // Generate PDF
        const pdfBuffer = await generatePDFBuffer({
          firstName: input.firstName,
          lastName: input.lastName,
          country: input.country,
          address1: input.address1,
          address2: input.address2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          phone: input.phone,
          email: input.email,
          instagram: input.instagram,
          insuranceYesNo: input.insuranceYesNo,
          insuranceAmount: input.insuranceAmount,
          customsValue: input.customsValue,
          signatureRequired: input.signatureRequired,
          items: input.items,
          notes: input.notes,
          signature: input.signature,
          submissionId,
        });

        // Upload PDF to S3
        let pdfUrl: string | undefined;
        try {
          const suffix = Math.random().toString(36).slice(2, 8);
          const { url } = await storagePut(
            `pdfs/buyer-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = url;
          // Update database with pdfUrl
          await db.update(formSubmissions)
            .set({ pdfUrl })
            .where(sql`id = ${submissionId}`);
        } catch (s3Error) {
          console.error("Failed to upload PDF to S3:", s3Error);
        }

        // Send email with PDF attachment (wrapped in try-catch to prevent email failures from breaking submission)
        try {
          await sendFormSubmissionEmail(
            {
              firstName: input.firstName,
              lastName: input.lastName,
              email: input.email,
              phone: input.phone,
              instagram: input.instagram,
              country: input.country,
              address1: input.address1,
              address2: input.address2,
              city: input.city,
              state: input.state,
              postalCode: input.postalCode,
              insuranceYesNo: input.insuranceYesNo,
              insuranceAmount: input.insuranceAmount,
              customsValue: input.customsValue,
              signatureRequired: input.signatureRequired,
              items: input.items,
              notes: input.notes,
              submissionId,
            },
            pdfBuffer
          );
        } catch (emailError) {
          console.error("Failed to send email notification:", emailError);
          // Continue anyway - submission is already saved in database
        }

        return {
          success: true,
          submissionId,
          pdfUrl,
        };
      }),

    submitSeller: publicProcedure
      .input(
        z.object({
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          country: z.string().min(1),
          address1: z.string().min(1),
          address2: z.string().optional(),
          city: z.string().min(1),
          state: z.string().min(1),
          postalCode: z.string().min(1),
          phone: z.string().optional(),
          email: z.string().email(),
          instagram: z.string().optional(),
          payoutMethod: z.string().min(1),
          paymentAddress: z.string().min(1),
          items: z.array(
            z.object({
              name: z.string().min(1),
              price: z.string().min(1),
            })
          ).min(1, "At least one item is required"),
          itemPhotos: z.array(z.string()),
          notes: z.string().optional(),
          signature: z.string().optional(),
          agreedToTerms: z.boolean().refine(val => val === true, {
            message: "You must agree to the terms and conditions"
          }),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) {
          throw new Error("Database not available");
        }

        // Insert into database
        let submissionId = 0;
        try {
          const [result] = await db.insert(sellerSubmissions).values({
            firstName: input.firstName,
            lastName: input.lastName,
            country: input.country,
            address1: input.address1,
            address2: input.address2 || null,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
            phone: input.phone || null,
            email: input.email,
            instagram: input.instagram || null,
            payoutMethod: input.payoutMethod,
            paymentAddress: input.paymentAddress,
            items: JSON.stringify(input.items),
            itemPhotos: JSON.stringify(input.itemPhotos),
            notes: input.notes || null,
            signature: input.signature || null,
            agreedToTerms: input.agreedToTerms ? 1 : 0,
          }).$returningId();
          
          submissionId = result?.id || 0;
        } catch (error) {
          console.error("[Seller Form] Database insert error:", error);
          console.error("[Seller Form] Input data:", {
            firstName: input.firstName,
            lastName: input.lastName,
            itemsLength: input.items.length,
            photosLength: input.itemPhotos.length,
            agreedToTerms: input.agreedToTerms,
          });
          throw error;
        }

        // Send email notification to owner
        const itemsList = input.items
          .map((item, i) => `${i + 1}. ${item.name} - ${item.price}`)
          .join("\n");

        // Generate PDF for seller
        const { generateSellerPDF } = await import("./sellerPdfGenerator");
        const pdfBuffer = await generateSellerPDF({
          firstName: input.firstName,
          lastName: input.lastName,
          country: input.country,
          address1: input.address1,
          address2: input.address2,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          phone: input.phone,
          email: input.email,
          instagram: input.instagram,
          payoutMethod: input.payoutMethod,
          paymentAddress: input.paymentAddress,
          items: input.items,
          itemPhotos: input.itemPhotos,
          notes: input.notes,
          signatureDataUrl: input.signature,
          submissionId,
        });

        // Upload PDF to S3
        let pdfUrl: string | undefined;
        try {
          const suffix = Math.random().toString(36).slice(2, 8);
          const { url } = await storagePut(
            `pdfs/seller-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = url;
          await db.update(sellerSubmissions)
            .set({ pdfUrl })
            .where(sql`id = ${submissionId}`);
        } catch (s3Error) {
          console.error("Failed to upload seller PDF to S3:", s3Error);
        }

        // Send email with PDF attachment (wrapped in try-catch to prevent email failures from breaking submission)
        try {
          const { sendSellerFormSubmissionEmail } = await import("./emailService");
          await sendSellerFormSubmissionEmail(
            {
              firstName: input.firstName,
              lastName: input.lastName,
              country: input.country,
              address1: input.address1,
              address2: input.address2,
              city: input.city,
              state: input.state,
              postalCode: input.postalCode,
              email: input.email,
              phone: input.phone,
              instagram: input.instagram,
              payoutMethod: input.payoutMethod,
              paymentAddress: input.paymentAddress,
              items: input.items,
              notes: input.notes,
              submissionId,
              itemPhotos: input.itemPhotos,
            },
            pdfBuffer
          );
        } catch (emailError) {
          console.error("Failed to send seller email notification:", emailError);
          // Continue anyway - submission is already saved in database
        }

        return {
          success: true,
          submissionId,
          pdfUrl,
        };
      }),
  }),

  fanatics: router({
    submitFanatics: publicProcedure
      .input(
        z.object({
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          email: z.string().email(),
          instagram: z.string().optional(),
          cardDetails: z.array(
            z.object({
              cardName: z.string(),
              gradingCompany: z.string(),
              grade: z.string().optional().default(""),
              certNumber: z.string(),
            })
          ),
          totalEstimatedValue: z.string().min(1),
          itemPhotos: z.array(z.string()).min(1, "At least one photo is required"),
          shippingTrackingNumber: z.string().min(1),
          payoutMethod: z.string().min(1),
          paymentInfo: z.string().min(1),
          agreedToTerms: z.boolean().refine(val => val === true, {
            message: "You must agree to the terms and conditions"
          }),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) {
          throw new Error("Database not available");
        }

        // Insert into database
        const [result] = await db.insert(fanaticsSubmissions).values({
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          instagram: input.instagram || null,
          cardDetails: JSON.stringify(input.cardDetails),
          totalEstimatedValue: input.totalEstimatedValue,
          itemPhotos: JSON.stringify(input.itemPhotos),
          shippingTrackingNumber: input.shippingTrackingNumber,
          payoutMethod: input.payoutMethod,
          paymentInfo: input.paymentInfo,
          agreedToTerms: input.agreedToTerms ? 1 : 0,
        }).$returningId();

        const submissionId = result?.id || 0;

        // Generate PDF
        const { generateFanaticsPDF } = await import("./fanaticsPdfGenerator");
        const pdfBuffer = await generateFanaticsPDF({
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          instagram: input.instagram,
          cardDetails: input.cardDetails,
          totalEstimatedValue: input.totalEstimatedValue,
          itemPhotos: input.itemPhotos,
          shippingTrackingNumber: input.shippingTrackingNumber,
          payoutMethod: input.payoutMethod,
          paymentInfo: input.paymentInfo,
          submissionId,
        });

        // Upload PDF to S3
        let pdfUrl: string | undefined;
        try {
          const suffix = Math.random().toString(36).slice(2, 8);
          const { url } = await storagePut(
            `pdfs/fanatics-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = url;
          await db.update(fanaticsSubmissions)
            .set({ pdfUrl })
            .where(sql`id = ${submissionId}`);
        } catch (s3Error) {
          console.error("Failed to upload Fanatics PDF to S3:", s3Error);
        }

        // Send email with PDF attachment
        try {
          const { sendFanaticsFormSubmissionEmail } = await import("./emailService");
          await sendFanaticsFormSubmissionEmail(
            {
              firstName: input.firstName,
              lastName: input.lastName,
              email: input.email,
              instagram: input.instagram,
              cardDetails: input.cardDetails,
              totalEstimatedValue: input.totalEstimatedValue,
              shippingTrackingNumber: input.shippingTrackingNumber,
              payoutMethod: input.payoutMethod,
              paymentInfo: input.paymentInfo,
              submissionId,
              itemPhotos: input.itemPhotos,
            },
            pdfBuffer
          );
        } catch (emailError) {
          console.error("Failed to send Fanatics email notification:", emailError);
        }

        return {
          success: true,
          submissionId,
          pdfUrl,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
