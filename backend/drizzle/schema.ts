import { int, longtext, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Form submissions table
export const formSubmissions = mysqlTable("formSubmissions", {
  id: int("id").autoincrement().primaryKey(),
  // Personal Information
  firstName: varchar("firstName", { length: 255 }).notNull(),
  lastName: varchar("lastName", { length: 255 }).notNull(),
  // Address
  country: varchar("country", { length: 255 }).notNull(),
  address1: text("address1").notNull(),
  address2: text("address2"),
  city: varchar("city", { length: 255 }).notNull(),
  state: varchar("state", { length: 255 }).notNull(),
  postalCode: varchar("postalCode", { length: 50 }).notNull(),
  // Contact
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 320 }).notNull(),
  instagram: varchar("instagram", { length: 255 }),
  // Shipping Options
  insuranceYesNo: varchar("insuranceYesNo", { length: 10 }),
  insuranceAmount: int("insuranceAmount"),
  customsValue: int("customsValue"),
  signatureRequired: varchar("signatureRequired", { length: 10 }).notNull(),
  // Items (stored as JSON)
  items: text("items").notNull(), // JSON string of items array
  // Additional notes
  notes: text("notes"),
  // Signature (base64 encoded image, optional)
  signature: text("signature"),
  // PDF
  pdfUrl: text("pdfUrl"),
  // Agreement
  agreedToTerms: int("agreedToTerms").notNull().default(1),
  // Metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FormSubmission = typeof formSubmissions.$inferSelect;
export type InsertFormSubmission = typeof formSubmissions.$inferInsert;

// Seller form submissions table
export const sellerSubmissions = mysqlTable("sellerSubmissions", {
  id: int("id").autoincrement().primaryKey(),
  // Personal Information
  firstName: varchar("firstName", { length: 255 }).notNull(),
  lastName: varchar("lastName", { length: 255 }).notNull(),
  // Address (optional - shipping instructions provided separately)
  country: varchar("country", { length: 255 }),
  address1: text("address1"),
  address2: text("address2"),
  city: varchar("city", { length: 255 }),
  state: varchar("state", { length: 255 }),
  postalCode: varchar("postalCode", { length: 50 }),
  // Contact
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 320 }).notNull(),
  instagram: varchar("instagram", { length: 255 }),
  // Payment Information
  payoutMethod: varchar("payoutMethod", { length: 100 }).notNull(),
  paymentAddress: text("paymentAddress").notNull(),
  // Items (stored as JSON)
  items: text("items").notNull(), // JSON string of items array
  // Item photos (stored as JSON array of base64 strings)
  itemPhotos: longtext("itemPhotos").notNull(),
  // Additional notes
  notes: text("notes"),
  // Signature (base64 encoded image)
  signature: longtext("signature"),
  // PDF
  pdfUrl: text("pdfUrl"),
  // Agreement
  agreedToTerms: int("agreedToTerms").notNull().default(1),
  // Metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SellerSubmission = typeof sellerSubmissions.$inferSelect;
export type InsertSellerSubmission = typeof sellerSubmissions.$inferInsert;

// Fanatics Auction Consignment submissions table
export const fanaticsSubmissions = mysqlTable("fanaticsSubmissions", {
  id: int("id").autoincrement().primaryKey(),
  // Personal Information
  firstName: varchar("firstName", { length: 255 }).notNull(),
  lastName: varchar("lastName", { length: 255 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  instagram: varchar("instagram", { length: 255 }),
  // Card Details (stored as JSON array)
  cardDetails: text("cardDetails").notNull(), // JSON string of card details array
  // Consignment Details
  totalEstimatedValue: varchar("totalEstimatedValue", { length: 255 }).notNull(),
  // Item photos (stored as JSON array of base64 strings)
  itemPhotos: longtext("itemPhotos").notNull(),
  // Shipping
  shippingTrackingNumber: varchar("shippingTrackingNumber", { length: 255 }).notNull(),
  // Payment
  payoutMethod: varchar("payoutMethod", { length: 100 }).notNull(),
  paymentInfo: text("paymentInfo").notNull(),
  // PDF
  pdfUrl: text("pdfUrl"),
  // Agreement
  agreedToTerms: int("agreedToTerms").notNull().default(1),
  // Metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FanaticsSubmission = typeof fanaticsSubmissions.$inferSelect;
export type InsertFanaticsSubmission = typeof fanaticsSubmissions.$inferInsert;