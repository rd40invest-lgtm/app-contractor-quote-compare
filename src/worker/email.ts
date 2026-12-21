export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Slot for a future provider. v1 does not send mail. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export const noopEmailSender: EmailSender = {
  async send() {
    return undefined;
  },
};

export function createEmailSender(): EmailSender {
  return noopEmailSender;
}
