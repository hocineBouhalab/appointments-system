import apiClient from "./apiClient";

const unwrap = (response) => response.data?.data ?? response.data;

export const superAdminApi = {
  getOverview: async () => unwrap(await apiClient.get("/superadmin/overview")),
  getAccounts: async (params) =>
    unwrap(await apiClient.get("/superadmin/accounts", { params })),
  getAccount: async (businessId) =>
    unwrap(await apiClient.get(`/superadmin/accounts/${businessId}`)),
  updateAccountStatus: async (businessId, action) =>
    unwrap(
      await apiClient.patch(`/superadmin/accounts/${businessId}/status`, {
        action,
      }),
    ),
  updateSubscription: async (businessId, data) =>
    unwrap(
      await apiClient.patch(
        `/superadmin/accounts/${businessId}/subscription`,
        data,
      ),
    ),
  updateLanding: async (businessId, data) =>
    unwrap(
      await apiClient.patch(`/superadmin/accounts/${businessId}/landing`, data),
    ),
  getAuditLog: async (limit = 50) =>
    unwrap(await apiClient.get("/superadmin/audit", { params: { limit } })),
};
