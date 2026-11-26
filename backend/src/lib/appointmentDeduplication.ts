type AppointmentDeduplicationInput = {
  businessId: string;
  clientId?: string | null;
  clientPhone?: string | null;
  date?: unknown;
  time?: unknown;
  duration?: unknown;
  services: unknown[];
};

function normalizedText(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function normalizedService(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "number") {
    const id = String(value).trim();
    return id ? `id:${id}` : null;
  }

  if (!value || typeof value !== "object") return null;

  const service = value as Record<string, unknown>;
  const serviceId = service.serviceId ?? service.id;
  const name =
    service.name ?? service.name_ar ?? service.serviceName ?? service.service;
  const identity = serviceId
    ? `id:${String(serviceId).trim()}`
    : normalizedText(name)
      ? `name:${normalizedText(name)}`
      : null;
  if (!identity) return null;

  const workerValues = Array.isArray(service.workerIds)
    ? service.workerIds
    : [service.workerId ?? service.worker];
  const workers = workerValues
    .map((worker) => String(worker ?? "").trim())
    .filter(Boolean)
    .sort();
  const quantity = Number(service.selectedQuantity ?? service.quantity) || 1;

  return JSON.stringify([identity, workers, quantity]);
}

export function getAppointmentDeduplicationKey(
  input: AppointmentDeduplicationInput,
): string | null {
  const phoneDigits = String(input.clientPhone ?? "").replace(/\D/g, "");
  const phoneCore =
    phoneDigits.length > 9 ? phoneDigits.slice(-9) : phoneDigits;
  const clientIdentity = input.clientId?.trim()
    ? `id:${input.clientId.trim()}`
    : phoneCore
      ? `phone:${phoneCore}`
      : null;
  const businessId = input.businessId.trim();
  const date = String(input.date ?? "").trim();
  const time = String(input.time ?? "").trim();

  if (!businessId || !clientIdentity || !date || !time || !input.services.length) {
    return null;
  }

  const services = input.services.map(normalizedService);
  if (services.some((service) => service === null)) return null;

  services.sort();
  const duration = Number(input.duration) || 30;

  return JSON.stringify([
    businessId,
    clientIdentity,
    date,
    time,
    duration,
    services,
  ]);
}
