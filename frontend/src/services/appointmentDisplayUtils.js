import { getServiceDisplayLabel } from "./serviceQuantityUtils";

export const getAppointmentServicesText = (appointment, isArabic = false) => {
  if (appointment?.services && Array.isArray(appointment.services) && appointment.services.length > 0) {
    const names = appointment.services
      .map((service) => getServiceDisplayLabel(service, isArabic))
      .filter(Boolean);

    if (names.length > 0) {
      return names.join(isArabic ? "، " : ", ");
    }
  }

  if (isArabic) {
    return appointment?.service_ar || appointment?.service || "";
  }

  return appointment?.service || appointment?.service_ar || "";
};
