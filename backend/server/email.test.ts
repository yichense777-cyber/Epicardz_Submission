import { describe, expect, it } from "vitest";
import { testEmailConnection } from "./emailService";

describe("Email Service", () => {
  it("should successfully connect to SMTP server with provided credentials", async () => {
    const result = await testEmailConnection();
    expect(result).toBe(true);
  }, 30000); // 30 second timeout for network operations
});
