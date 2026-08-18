import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { ulid } from "ulid";
import {
  insertBuyerSubmission,
  setBuyerSubmissionPdfUrl,
  insertSellerSubmission,
  setSellerSubmissionPdfUrl,
  insertFanaticsSubmission,
  setFanaticsSubmissionPdfUrl,
} from "./db";
import { generatePDFBuffer } from "./pdfGenerator";
import { sendFormSubmissionEmail } from "./emailService";
import { storagePut, storagePutBase64 } from "./storage";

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
        const submissionId = ulid();
        const createdAt = new Date().toISOString();

        // Signature stays base64 in the S3 object; DynamoDB only gets the key.
        const signatureKey = input.signature
          ? await storagePutBase64(`signatures/${submissionId}`, input.signature)
          : null;

        await insertBuyerSubmission({
          submissionId,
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
          items: input.items,
          notes: input.notes || null,
          signature: signatureKey,
          pdfUrl: null,
          agreedToTerms: input.agreedToTerms,
          createdAt,
        });

        // Generate PDF (still fed the original base64 signature - the S3
        // round-trip above is for storage, not for the PDF renderer).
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
          const { key } = await storagePut(
            `pdfs/buyer-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = key;
          await setBuyerSubmissionPdfUrl(submissionId, pdfUrl);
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
          // Continue anyway - submission is already saved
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
        const submissionId = ulid();
        const createdAt = new Date().toISOString();

        let signatureKey: string | null = null;
        let photoKeys: string[] = [];
        try {
          signatureKey = input.signature
            ? await storagePutBase64(`signatures/${submissionId}`, input.signature)
            : null;
          photoKeys = await Promise.all(
            input.itemPhotos.map((photo, index) =>
              storagePutBase64(`photos/${submissionId}/${index}`, photo)
            )
          );
        } catch (error) {
          console.error("[Seller Form] Failed to upload photos/signature to S3:", error);
          throw error;
        }

        try {
          await insertSellerSubmission({
            submissionId,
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
            items: input.items,
            itemPhotos: photoKeys,
            notes: input.notes || null,
            signature: signatureKey,
            pdfUrl: null,
            agreedToTerms: input.agreedToTerms,
            createdAt,
          });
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

        // Generate PDF for seller (still fed the original base64 photos)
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
          const { key } = await storagePut(
            `pdfs/seller-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = key;
          await setSellerSubmissionPdfUrl(submissionId, pdfUrl);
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
          // Continue anyway - submission is already saved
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
        const submissionId = ulid();
        const createdAt = new Date().toISOString();

        const photoKeys = await Promise.all(
          input.itemPhotos.map((photo, index) =>
            storagePutBase64(`photos/${submissionId}/${index}`, photo)
          )
        );

        await insertFanaticsSubmission({
          submissionId,
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          instagram: input.instagram || null,
          cardDetails: input.cardDetails,
          totalEstimatedValue: input.totalEstimatedValue,
          itemPhotos: photoKeys,
          shippingTrackingNumber: input.shippingTrackingNumber,
          payoutMethod: input.payoutMethod,
          paymentInfo: input.paymentInfo,
          pdfUrl: null,
          agreedToTerms: input.agreedToTerms,
          createdAt,
        });

        // Generate PDF (still fed the original base64 photos)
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
          const { key } = await storagePut(
            `pdfs/fanatics-${submissionId}-${suffix}.pdf`,
            pdfBuffer,
            "application/pdf"
          );
          pdfUrl = key;
          await setFanaticsSubmissionPdfUrl(submissionId, pdfUrl);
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
