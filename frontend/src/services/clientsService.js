import clientsApi from "../api/clientsApi";
import loyaltyApi from "../api/loyaltyApi";
import { validateName, validatePhone } from "./validationUtils";
import useAnalyticsStore from "../store/analyticsStore";

const normalizePhoneNumber = (phoneNumber) =>
  String(phoneNumber || "").replace(/\D/g, "");

// Extract the core part of the phone number to handle variations (05..., 9665..., 5...)
const getDefaultPhonePrefix = () => {
  try {
    const user = useAnalyticsStore.getState().userData?.[0] || {};
    const country = (user.phoneCountry || user.country || "SA")
      .toString()
      .toUpperCase();
    return country === "MA" ? "212" : "966";
  } catch (err) {
    return "966";
  }
};

const getPhoneCore = (phoneNumber) => {
  let normalized = String(phoneNumber || "").replace(/\D/g, "");
  // Remove leading zeros and common zero prefixes
  normalized = normalized.replace(/^0+/, "");

  // Remove configured country prefix if present
  const defaultPrefix = getDefaultPhonePrefix();
  if (
    defaultPrefix &&
    normalized.startsWith(defaultPrefix) &&
    normalized.length > 9
  ) {
    normalized = normalized.substring(defaultPrefix.length);
  }

  // Return the last 9 digits as the ultimate "core" for mobile numbers
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};

// Fallback for WhatsApp links:
// take the last 9 mobile digits and prepend Saudi country code 966.
const formatWhatsAppWithDefaultPrefix = (phoneNumber) => {
  const normalized = normalizePhoneNumber(phoneNumber);
  if (!normalized) return "";

  const core = getPhoneCore(normalized);
  const prefix = getDefaultPhonePrefix();
  if (core.length === 9) {
    return `${prefix}${core}`;
  }

  return normalized;
};

const hashValue = async (value) => {
  if (!value) return "";

  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(value);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  return value;
};

const buildAppointmentHistoryEntry = (info, now) =>
  JSON.parse(
    JSON.stringify(
      {
        ...info,
        number: normalizePhoneNumber(info.number),
        createdAt: info.createdAt || now,
      },
      (key, value) => (value === undefined ? null : value),
    ),
  );

export const clientsService = {
  normalizePhoneNumber,
  getPhoneCore,
  formatWhatsAppWithDefaultPrefix,

  buildPublicClientIndexId: async (uid, phoneNumber) => {
    const normalizedNumber = normalizePhoneNumber(phoneNumber);
    if (!uid || !normalizedNumber || normalizedNumber.length < 8) return null;
    const numberHash = await hashValue(normalizedNumber);
    return `${uid}_${numberHash}`;
  },

  countConfirmedVisitsFromAppointments: (appointments = []) => {
    const uniqueKeys = new Set();
    appointments.forEach((app) => {
      if (app?.status !== "confirmed" && app?.status !== "completed") return;
      const key =
        app.date ||
        (app.createdAt
          ? new Date(app.createdAt).toISOString().split("T")[0]
          : null);
      if (key) uniqueKeys.add(key);
    });
    return uniqueKeys.size;
  },

  /**
   * Get loyalty visit count for a public client (used in public booking page).
   * Now delegates to the backend loyalty status endpoint.
   */
  getPublicLoyaltyVisitCount: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = normalizePhoneNumber(phoneNumber);
      if (!uid || !normalizedNumber || normalizedNumber.length < 8)
        return { visitDates: [], totalConfirmed: 0 };

      const status = await loyaltyApi.getClientStatus({
        phone: normalizedNumber,
        businessId: uid,
      });
      return {
        visitDates: status?.visitDates || [],
        totalConfirmed: status?.totalConfirmed || 0,
      };
    } catch (err) {
      console.error("getPublicLoyaltyVisitCount error:", err);
      return { visitDates: [], totalConfirmed: 0 };
    }
  },

  /**
   * Find client by phone (uses backend lookup).
   */
  findClientByPhone: async (phoneNumber) => {
    try {
      const normalizedNumber = normalizePhoneNumber(phoneNumber);
      if (!normalizedNumber || normalizedNumber.length < 8) return null;

      const client = await clientsApi.lookupByPhone(normalizedNumber);
      console.log("phoneNumber", phoneNumber);
      console.log("client", client);
      console.log("client.id", client?.id);

      return client?.id || null;
    } catch (err) {
      console.error("findClientByPhone error:", err);
      return null;
    }
  },

  fetchClients: async (uid, onData, params = {}) => {
    try {
      const data = await clientsApi.getAll({ limit: 50, ...params });
      if (typeof onData === "function") {
        onData(data);
      }
      return data;
    } catch (err) {
      console.error("Failed to fetch clients:", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
    }
  },

  /**
   * Create or update client when creating an appointment from dashboard.
   * The backend now handles client sync atomically during appointment creation.
   * This is kept as a lightweight wrapper for any manual client operations.
   */
  updateClientWithAppointment: async (info, user, now) => {
    if (!validateName(info.name)) {
      throw new Error("Invalid client name (2-100 characters)");
    }
    if (!validatePhone(String(info.number))) {
      throw new Error("Invalid phone number");
    }

    const normalizedNumber = normalizePhoneNumber(info.number);

    // Try to find existing client
    let existingClient = null;
    try {
      existingClient = await clientsApi.lookupByPhone(normalizedNumber);
    } catch (e) {
      // Client not found, will create new
    }

    if (existingClient?.id) {
      // Update existing client
      await clientsApi.update(existingClient.id, {
        name: info.name,
        email: info.email || null,
        lastVisit: now,
      });
      return { type: "updated", id: existingClient.id };
    } else {
      // Create new client
      const newClient = await clientsApi.create({
        name: info.name,
        number: normalizedNumber,
        email: info.email || null,
        joinedAt: now,
        lastVisit: now,
        addedBy: user?.displayName || "System",
      });
      return { type: "created", id: newClient?.id };
    }
  },

  /**
   * Sync client from public booking — now handled server-side.
   * Kept as a no-op wrapper for backward compatibility.
   */
  syncClientFromPublicBooking: async (appointmentData, uid, now) => {
    // The backend handles this automatically when a public booking is created
    console.info("Client sync from public booking handled server-side");
    return { type: "synced", id: null };
  },

  /**
   * Sync client after appointment edit — now handled server-side.
   */
  syncClientAfterAppointmentEdit: async (
    previousAppointment,
    updatedAppointment,
    user,
    now,
  ) => {
    // The backend handles this automatically when appointments are updated
    console.info("Client sync after appointment edit handled server-side");
    return {
      clientId:
        updatedAppointment?.clientId || previousAppointment?.clientId || null,
    };
  },

  /**
   * Find public client link — now handled server-side.
   * Kept for backward compat with code that still calls it.
   */
  findPublicClientLink: async (uid, phoneNumber) => {
    const normalizedNumber = normalizePhoneNumber(phoneNumber);
    try {
      const client = await clientsApi.lookupByPhone(normalizedNumber);
      return {
        clientId: client?.id || null,
        indexId: null,
        normalizedNumber,
      };
    } catch {
      return { clientId: null, indexId: null, normalizedNumber };
    }
  },

  deleteClient: async (clientId) => {
    try {
      await clientsApi.delete(clientId);
      console.info("success delete", clientId);
    } catch (err) {
      console.error("failed to delete client", err);
      throw err;
    }
  },

  fetchClientInfo: async (clientId, onData) => {
    try {
      const data = await clientsApi.getById(clientId);
      if (data) {
        onData(data);
      }
    } catch (err) {
      console.error("failed to load data", err.message);
    }
  },
};
