export const ROUTE_ACCESS = {
  admin: ["/dashboard", "/appointments", "/daily-appointments", "/clients", "/client/:clientId", "/loyalty", "/offers", "/giftcards", "/reports", "/services", "/packages", "/workers", "/settings", "/staff-accounts"],
  receptionist: [
    "/dashboard",
    "/appointments",
    "/daily-appointments",
    "/giftcards",
    "/settings/change-password",
  ],
};

export const RECEPTIONIST_ALLOWED_PATHS = new Set(ROUTE_ACCESS.receptionist);

export const getUserRole = (userData) => {
  const role = userData?.role ?? "admin";
  return String(role).toLowerCase();
};

export const isReceptionistRole = (userData) => getUserRole(userData) === "receptionist";
export const isAdminRole = (userData) => getUserRole(userData) === "admin";

export const isPathAllowedForRole = (userData, pathname) => {
  if (!userData || userData.isActive === false) {
    return false;
  }

  const role = getUserRole(userData);

  if (role === "admin") {
    return true;
  }

  if (role === "receptionist") {
    if (!pathname || pathname === "/") return true;
    if (pathname === "/dashboard") return true;
    return RECEPTIONIST_ALLOWED_PATHS.has(pathname);
  }

  return false;
};
