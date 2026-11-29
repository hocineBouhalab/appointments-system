import { useEffect, useState } from "react";
import { publicBookingService } from "../services/publicBookingService";

const useAvailableSlots = (businessId, date, serviceIds, options = {}) => {
  const excludeAppointmentId =
    typeof options === "string" ? options : options?.excludeAppointmentId || null;
  const serviceIdsKey = (serviceIds || []).filter(Boolean).join(",");
  const [availableSlots, setAvailableSlots] = useState([]);
  const [isLoadingAvailableSlots, setIsLoadingAvailableSlots] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(null);
  const [requestVersion, setRequestVersion] = useState(0);

  const retryAvailableSlots = () =>
    setRequestVersion((version) => version + 1);

  useEffect(() => {
    if (!businessId || !date || !serviceIdsKey) {
      // Clear any previous query before its stale results can appear as current.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAvailableSlots([]);
      setIsLoadingAvailableSlots(false);
      setAvailabilityError(null);
      return;
    }

    let active = true;
    setAvailableSlots([]);
    setIsLoadingAvailableSlots(true);
    setAvailabilityError(null);

    publicBookingService
      .fetchAvailableSlots(businessId, {
        date,
        serviceIds: serviceIdsKey.split(","),
        excludeAppointmentId,
      })
      .then((slots) => {
        if (active) {
          // Client-side safeguard: filter out past slots if date is today in client's local time
          const now = new Date();
          const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          let safeSlots = Array.isArray(slots) ? slots : [];
          if (date === todayStr) {
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            safeSlots = safeSlots.filter((slot) => {
              const [h, m] = String(slot).split(":").map(Number);
              const slotMins = (h || 0) * 60 + (m || 0);
              return slotMins > currentMinutes;
            });
          }
          setAvailableSlots(safeSlots);
        }
      })
      .catch((error) => {
        if (active) setAvailabilityError(error);
      })
      .finally(() => {
        if (active) setIsLoadingAvailableSlots(false);
      });

    return () => {
      active = false;
    };
  }, [businessId, date, serviceIdsKey, excludeAppointmentId, requestVersion]);

  return {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  };
};

export default useAvailableSlots;
