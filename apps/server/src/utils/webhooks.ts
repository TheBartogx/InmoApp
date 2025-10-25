import { prisma } from "../db";

export async function sendPublicationEvent(companyId: number, event: string, payload: any) {
  await enqueue(companyId, event, payload);
}

export async function sendLeadEvent(companyId: number, event: string, payload: any) {
  await enqueue(companyId, event, payload);
}

async function enqueue(companyId: number, eventType: string, payload: any) {
  const endpoints = await prisma.webhookEndpoint.findMany({ where: { companyId, active: true } });
  if (!endpoints.length) return;
  for (const ep of endpoints) {
    if (ep.events && !ep.events.includes(eventType)) continue;
    await prisma.webhookEvent.create({ data: { companyId, endpointId: ep.id, eventType, payload } });
  }
}
