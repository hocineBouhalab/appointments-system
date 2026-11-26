import { useEffect, useState } from "react";
import { publicBookingService } from "../services/publicBookingService";

const useAvailableSlots = (businessId, date, serviceIds) => {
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
      })
      .then((slots) => {
        if (active) setAvailableSlots(slots);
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
  }, [businessId, date, serviceIdsKey, requestVersion]);

  return {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  };
};

export default useAvailableSlots;
