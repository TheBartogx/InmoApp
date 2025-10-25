export async function sendEmail(to: string, subject: string, text: string) {
  // TODO: Integrar proveedor (SendGrid/SMTP). Placeholder:
  console.log(`[email] to=${to} subject=${subject} text=${text.slice(0,80)}`);
}

export async function sendPush(userId: number, title: string, body: string) {
  // TODO: Integrar FCM/OneSignal. Placeholder:
  console.log(`[push] user=${userId} ${title}: ${body}`);
}

