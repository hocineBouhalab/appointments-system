export const getAppointmentServicesText = (appointment, isArabic = false) => {
  if (appointment?.services && Array.isArray(appointment.services) && appointment.services.length > 0) {
    const names = appointment.services
      .map((service) => {
        if (isArabic) {
          return service?.name_ar || service?.name || service?.service || "";
        }
        return service?.name || service?.service || service?.name_ar || "";
      })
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
