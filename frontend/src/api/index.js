/**
 * Centralized API layer — all backend communication goes through here.
 * Each module mirrors one backend router.
 */
export { default as apiClient } from "./apiClient";
export { default as authApi } from "./authApi";
export { default as publicBookingApi } from "./publicBookingApi";
export { default as appointmentsApi } from "./appointmentsApi";
export { default as clientsApi } from "./clientsApi";
export { default as servicesApi } from "./servicesApi";
export { default as workersApi } from "./workersApi";
export { default as offersApi } from "./offersApi";
export { default as giftCardsApi } from "./giftCardsApi";
export { default as loyaltyApi } from "./loyaltyApi";
export { default as businessApi } from "./businessApi";
export { default as packagesApi } from "./packagesApi";
export { default as notificationsApi } from "./notificationsApi";
export { default as categoriesApi } from "./categoriesApi";
export { default as reportsApi } from "./reportsApi";
