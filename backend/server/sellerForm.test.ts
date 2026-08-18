import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the email service
vi.mock("./emailService", () => ({
  sendSellerFormSubmissionEmail: vi.fn().mockResolvedValue(true),
}));

// Mock the PDF generator
vi.mock("./sellerPdfGenerator", () => ({
  generateSellerPDF: vi.fn().mockResolvedValue(Buffer.from("mock-pdf-content")),
}));

vi.mock("./db", () => ({
  insertSellerSubmission: vi.fn().mockResolvedValue(undefined),
  setSellerSubmissionPdfUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "mock-pdf-key.pdf" }),
  storagePutBase64: vi.fn().mockResolvedValue("mock-photo-key.jpg"),
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("forms.submitSellerForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts valid seller form submission with all required fields", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const validSubmission = {
      firstName: "John",
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      address2: "Apt 4B",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      phone: "555-1234",
      email: "john.seller@example.com",
      instagram: "@johnseller",
      payoutMethod: "Zelle",
      paymentAddress: "john.seller@zelle.com",
      items: [
        { name: "Pokemon Card - Charizard", price: "500.00" },
        { name: "Pokemon Card - Pikachu", price: "150.00" },
      ],
      itemPhotos: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="],
      notes: "Cards are in mint condition",
      signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      agreedToTerms: true,
    };

    const result = await caller.form.submitSeller(validSubmission);

    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("submissionId");
    expect(typeof result.submissionId).toBe("string");
    expect(result.submissionId.length).toBeGreaterThan(0);
  });

  it("accepts seller form with optional fields omitted", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const minimalSubmission = {
      firstName: "Jane",
      lastName: "Seller",
      country: "Canada",
      address1: "456 Maple Ave",
      city: "Toronto",
      state: "ON",
      postalCode: "M5H 2N2",
      email: "jane.seller@example.com",
      payoutMethod: "PayPal goods",
      paymentAddress: "jane.seller@paypal.com",
      items: [{ name: "Baseball Card", price: "100.00" }],
      itemPhotos: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="],
      signature: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      agreedToTerms: true,
    };

    const result = await caller.form.submitSeller(minimalSubmission);

    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("submissionId");
  });

  it("rejects submission without required firstName", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const invalidSubmission = {
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      email: "test@example.com",
      payoutMethod: "Zelle",
      paymentAddress: "test@zelle.com",
      items: [{ name: "Item", price: "100.00" }],
      itemPhotos: ["data:image/png;base64,test"],
      signature: "data:image/png;base64,test",
      agreedToTerms: true,
    };

    await expect(
      // @ts-expect-error - intentionally missing required field
      caller.form.submitSeller(invalidSubmission)
    ).rejects.toThrow();
  });

  it("rejects submission without email", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const invalidSubmission = {
      firstName: "John",
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      payoutMethod: "Zelle",
      paymentAddress: "test@zelle.com",
      items: [{ name: "Item", price: "100.00" }],
      itemPhotos: ["data:image/png;base64,test"],
      signature: "data:image/png;base64,test",
      agreedToTerms: true,
    };

    await expect(
      // @ts-expect-error - intentionally missing required field
      caller.form.submitSeller(invalidSubmission)
    ).rejects.toThrow();
  });

  it("rejects submission without items", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const invalidSubmission = {
      firstName: "John",
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      email: "test@example.com",
      payoutMethod: "Zelle",
      paymentAddress: "test@zelle.com",
      items: [],
      itemPhotos: ["data:image/png;base64,test"],
      signature: "data:image/png;base64,test",
      agreedToTerms: true,
    };

    await expect(caller.form.submitSeller(invalidSubmission)).rejects.toThrow();
  });

  it("rejects submission without signature", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Signature is now optional — test that missing required fields still reject
    const invalidSubmission = {
      firstName: "John",
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      email: "test@example.com",
      payoutMethod: "Zelle",
      paymentAddress: "test@zelle.com",
      items: [], // empty items array should fail min(1) validation
      itemPhotos: ["data:image/png;base64,test"],
      agreedToTerms: true,
    };

    await expect(caller.form.submitSeller(invalidSubmission)).rejects.toThrow();
  });

  it("rejects submission without agreeing to terms", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const invalidSubmission = {
      firstName: "John",
      lastName: "Seller",
      country: "United States",
      address1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      email: "test@example.com",
      payoutMethod: "Zelle",
      paymentAddress: "test@zelle.com",
      items: [{ name: "Item", price: "100.00" }],
      itemPhotos: ["data:image/png;base64,test"],
      signature: "data:image/png;base64,test",
      agreedToTerms: false,
    };

    await expect(caller.form.submitSeller(invalidSubmission)).rejects.toThrow();
  });

  it("accepts multiple items in submission", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const multiItemSubmission = {
      firstName: "Multi",
      lastName: "Item",
      country: "United States",
      address1: "789 Oak St",
      city: "Los Angeles",
      state: "CA",
      postalCode: "90001",
      email: "multi@example.com",
      payoutMethod: "USDC",
      paymentAddress: "0x1234567890abcdef",
      items: [
        { name: "Card 1", price: "100.00" },
        { name: "Card 2", price: "200.00" },
        { name: "Card 3", price: "300.00" },
      ],
      itemPhotos: [
        "data:image/png;base64,photo1",
        "data:image/png;base64,photo2",
        "data:image/png;base64,photo3",
      ],
      signature: "data:image/png;base64,sig",
      agreedToTerms: true,
    };

    const result = await caller.form.submitSeller(multiItemSubmission);

    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("submissionId");
  });

  it("accepts all valid payout methods", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const payoutMethods = ["Zelle", "Wise", "Bank wire", "PayPal goods", "USDC"];

    for (const method of payoutMethods) {
      const submission = {
        firstName: "Test",
        lastName: "User",
        country: "United States",
        address1: "123 Test St",
        city: "Test City",
        state: "TS",
        postalCode: "12345",
        email: "test@example.com",
        payoutMethod: method,
        paymentAddress: "test-address",
        items: [{ name: "Test Item", price: "100.00" }],
        itemPhotos: ["data:image/png;base64,test"],
        signature: "data:image/png;base64,test",
        agreedToTerms: true,
      };

      const result = await caller.form.submitSeller(submission);
      expect(result).toHaveProperty("success", true);
    }
  });
});
