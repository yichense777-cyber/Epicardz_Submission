import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },
  test: {
    env: {
      SES_FROM_ADDRESS: "test@epicardz.com",
      ADMIN_EMAIL: "admin@epicardz.com",
      BUYER_SUBMISSIONS_TABLE: "test-buyer-table",
      SELLER_SUBMISSIONS_TABLE: "test-seller-table",
      FANATICS_SUBMISSIONS_TABLE: "test-fanatics-table",
      FILES_BUCKET: "test-files-bucket",
    },
  },
});
