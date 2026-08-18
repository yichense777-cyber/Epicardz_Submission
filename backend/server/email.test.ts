import { describe, expect, it, vi, beforeEach } from "vitest";

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock("@aws-sdk/client-sesv2", () => {
  class SESv2Client {
    send = sendMock;
  }
  class SendEmailCommand {
    input: any;
    constructor(input: any) {
      this.input = input;
    }
  }
  return { SESv2Client, SendEmailCommand };
});

import { sendEmail } from "./emailService";

describe("Email Service (SES)", () => {
  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue({});
  });

  it("sends via SES with a raw MIME message to the configured from-address", async () => {
    const result = await sendEmail({
      to: "customer@example.com",
      subject: "Test Subject",
      html: "<p>Hello</p>",
    });

    expect(result).toBe(true);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const [command] = sendMock.mock.calls[0];
    expect(command.input.FromEmailAddress).toBe(process.env.SES_FROM_ADDRESS);
    expect(command.input.Destination).toEqual({ ToAddresses: ["customer@example.com"] });
    expect(Buffer.isBuffer(command.input.Content.Raw.Data)).toBe(true);
  });

  it("includes attachments in the raw MIME message", async () => {
    await sendEmail({
      to: "customer@example.com",
      subject: "With attachment",
      text: "See attached",
      attachments: [
        { filename: "test.pdf", content: Buffer.from("pdf-bytes"), contentType: "application/pdf" },
      ],
    });

    const [command] = sendMock.mock.calls[0];
    const raw = (command.input.Content.Raw.Data as Buffer).toString("utf-8");
    expect(raw).toContain("test.pdf");
  });

  it("returns false when SES rejects the send", async () => {
    sendMock.mockRejectedValueOnce(new Error("SES error"));

    const result = await sendEmail({ to: "customer@example.com", subject: "x", text: "y" });
    expect(result).toBe(false);
  });
});
