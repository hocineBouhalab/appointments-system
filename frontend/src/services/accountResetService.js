import { businessApi } from "../api/businessApi";

export const accountResetService = {
  resetTrialAccount: async (uid) => {
    try {
      const result = await businessApi.resetTrialAccount();
      return {
        deletedAppointments: result?.deletedAppointments || 0,
        deletedPublicSlots: result?.deletedPublicSlots || 0,
        deletedClients: result?.deletedClients || 0,
        resetServices: result?.resetServices || 0,
      };
    } catch (err) {
      console.error("Failed to reset trial account via API:", err);
      throw err;
    }
  },
};

export default accountResetService;
