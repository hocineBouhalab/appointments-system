import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { giftCardService } from "../../services/giftCardService";
import { useTranslation } from "react-i18next";
import { LuSearch, LuPhone, LuArrowRight, LuArrowLeft, LuCheck, LuCalendar, LuGift, LuPackage } from "react-icons/lu";
import SocialMediaLinks from "./SocialMediaLinks";
import useAnalyticsStore from "../../store/analyticsStore";
import {
  calculateTotalDuration,
  getServiceTimeline,
  getAssignableWorkersForService,
  getWorkerBusyWindowsForAppointments,
  hasValidWorkerAssignment,
  padTime,
  formatTimeTo12Hour,
} from "../../services/timeUtils";
import useAvailableSlots from "../../hooks/useAvailableSlots";
import { initServerTime, getServerTodayStr, getServerNow } from "../../services/serverTimeService";

const RedeemGiftCard = ({ onBack }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, bookedSlots, fetchBookedSlotsForDate, submitBooking, services, workers } = usePublicBookingStore();

  const [step, setStep] = useState(1);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [giftCard, setGiftCard] = useState(null);
  const [searchError, setSearchError] = useState("");
  const [selectedServiceIndexes, setSelectedServiceIndexes] = useState([]);

  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [workerSelections, setWorkerSelections] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [validationError, setValidationError] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    setSearchError("");

    // Validation
    const cleanNumber = phoneNumber.replace(/\D/g, "");
    if (cleanNumber.length < 8) {
      setSearchError(i18n.language?.startsWith('ar') ? "الرجاء إدخال رقم هاتف صحيح" : "Please enter a valid phone number");
      return;
    }

    const searchNum = phoneNumber.trim();
    const targetUid = providerInfo?.id || uid;

    setIsSearching(true);
    setSearchError("");
    try {
      const found = await giftCardService.findGiftCardByPhone(targetUid, searchNum);
      if (found) {
        setGiftCard(found);
        setStep(2);
      } else {
        setSearchError(i18n.language?.startsWith('ar') ? "عذراً، لم نتمكن من العثور على بطاقة إهداء صالحة بهذا الرقم." : "Sorry, we couldn't find a valid gift card with this number.");
      }
    } catch (err) {
      const msg = err.message || (i18n.language?.startsWith('ar') ? "حدث خطأ أثناء البحث، يرجى المحاولة مرة أخرى." : "Error searching, please try again.");
      setSearchError(msg);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    initServerTime(); // Initialize server time offset
    if (uid && selectedDate && giftCard) {
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  }, [uid, selectedDate, giftCard, fetchBookedSlotsForDate]);

  // Use provider services logic for time slots
  const servicesMap = useMemo(() => Object.fromEntries(services?.map(s => [s.id, s]) || []), [services]);

  const selectedDayName = useMemo(() => {
    if (!selectedDate) return null;
    const [year, month, day] = selectedDate.split('-');
    return new Date(year, month - 1, day).toLocaleDateString('en-US', { weekday: 'long' });
  }, [selectedDate]);

  const cardServices = useMemo(() => {
    if (!giftCard) return [];
    if (Array.isArray(giftCard.services) && giftCard.services.length > 0) {
      return giftCard.services;
    }
    if (Array.isArray(giftCard.includedServices)) {
      return giftCard.includedServices.map((item) => {
        if (typeof item === "string") {
          const s = services?.find((srv) => srv.id === item);
          return s || { id: item, name: "خدمة", price: 0, duration: 30 };
        }
        return item;
      });
    }
    return services || [];
  }, [giftCard, services]);

  const selectedServicesToBook = useMemo(() => {
    if (!giftCard || !Array.isArray(cardServices) || cardServices.length === 0) return [];
    return cardServices.filter((_, idx) => selectedServiceIndexes.includes(idx));
  }, [giftCard, cardServices, selectedServiceIndexes]);

  const {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  } = useAvailableSlots(
    uid,
    selectedDate,
    selectedServicesToBook.map((service) => service.id),
  );

  const currentSequenceTimeline = useMemo(() => {
    if (selectedServicesToBook.length === 0) return [];
    const sequenceStart = new Date(`1970-01-01T${padTime(selectedTime || "00:00")}:00`);
    return getServiceTimeline(sequenceStart, selectedServicesToBook);
  }, [selectedServicesToBook, selectedTime]);

  const currentWorkerBusyWindows = useMemo(
    () => getWorkerBusyWindowsForAppointments(bookedSlots, servicesMap),
    [bookedSlots, servicesMap]
  );

  const getDayCapacities = () => {
    if (!selectedDate || selectedServicesToBook.length === 0) return {};
    const [year, month, day] = selectedDate.split('-');
    const localDate = new Date(year, month - 1, day);
    const dayName = localDate.toLocaleDateString('en-US', { weekday: 'long' });

    const capacities = {};
    selectedServicesToBook.forEach(srv => {
      const realSrv = servicesMap[srv.id] || srv;
      if (realSrv.capacityByDay && realSrv.capacityByDay[dayName] !== undefined) {
        capacities[srv.id] = realSrv.capacityByDay[dayName];
      } else {
        capacities[srv.id] = realSrv.capacity ?? 1;
      }
    });
    return capacities;
  };

  const getSafeLocalDate = (dateStr) => {
    if (!dateStr) {
      const now = getServerNow();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const handleNextToWorkers = () => {
    if (!selectedDate || !selectedTime) return;
    setStep(4);
  };

  const hasWorkers = workers && workers.length > 0;

  const getWorkersForService = (serviceId) => {
    if (!workers || workers.length === 0) return [];

    let filtered = workers.filter((w) => {
      const active = w.isActive !== false;
      const rawSpecs = w.specializations || w.specializedServices || [];
      const specIds = Array.isArray(rawSpecs)
        ? rawSpecs.map((s) => (typeof s === 'object' && s !== null ? s.serviceId : s))
        : [];
      return active && (specIds.length === 0 || specIds.includes(serviceId));
    });
    if (providerInfo?.useWorkerFilter && filtered.length === 0) return [];
    if (selectedDayName) filtered = filtered.filter(w => w.workingDays?.[selectedDayName]);
    if (providerInfo?.useWorkerFilter && filtered.length === 0) return [];

    if (selectedDayName && selectedTime) {
      return getAssignableWorkersForService({
        sequenceTimeline: currentSequenceTimeline,
        targetServiceId: serviceId,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: workerSelections,
      });
    }
    return filtered;
  };

  const handleWorkerSelection = (serviceId, workerId) => {
    if (!workerId) {
      setWorkerSelections((prev) => ({ ...prev, [serviceId]: null }));
      return;
    }

    if (selectedDayName && selectedTime) {
      const isValidSelection = hasValidWorkerAssignment({
        sequenceTimeline: currentSequenceTimeline,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: {
          ...workerSelections,
          [serviceId]: workerId,
        },
      });

      if (!isValidSelection) {
        setValidationError(t('workers.selectionConflict', 'This worker assignment is not possible at this time. Choose different staff members or change the time.'));
        return;
      }
    }

    setValidationError(null);
    setWorkerSelections((prev) => ({ ...prev, [serviceId]: workerId }));
  };

  const handleConfirmBooking = async () => {
    if (providerInfo?.useWorkerFilter && hasWorkers) {
      const servicesWithoutWorkers = selectedServicesToBook.filter(srv => !workerSelections[srv.id]);
      if (servicesWithoutWorkers.length > 0) {
        setValidationError(t('workers.mustSelectWorkerForEach', 'You must select a staff member for each service'));
        return;
      }
    }

    setIsSubmitting(true);

    const getWorkerName = (workerId) => {
      if (!workerId) return null;
      const w = workers.find(wr => wr.id === workerId);
      return w ? (i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)) : null;
    };

    const appointmentData = {
      name: giftCard.recipientName,
      number: giftCard.recipientPhone,
      date: selectedDate,
      time: selectedTime,
      services: selectedServicesToBook.map(s => ({
        ...s,
        id: s.id || "",
        serviceId: s.id || "",
        workerId: workerSelections[s.id] || null,
        workerName: getWorkerName(workerSelections[s.id]) || null
      })),
      serviceId: giftCard.isPackage ? giftCard.packageId : selectedServicesToBook[0].id,
      service: giftCard.isPackage ? giftCard.packageName : (selectedServicesToBook.length > 1 ? `${selectedServicesToBook[0].name} +${selectedServicesToBook.length - 1}` : selectedServicesToBook[0].name),
      service_ar: giftCard.isPackage ? giftCard.packageName_ar : (selectedServicesToBook.length > 1 ? `${selectedServicesToBook[0].name_ar || selectedServicesToBook[0].name} +${selectedServicesToBook.length - 1}` : (selectedServicesToBook[0].name_ar || selectedServicesToBook[0].name)),
      workerIds: [...new Set(Object.values(workerSelections).filter(Boolean))],
      workerId: Object.values(workerSelections).find(Boolean) || null,
      packageWorkers: workerSelections,
      price: giftCard.totalPrice,
      duration: calculateTotalDuration(selectedServicesToBook),
      status: "pending",
      notes: i18n.language?.startsWith('ar') ? `تم الحجز باستخدام بطاقة إهداء من: ${giftCard.senderName}` : `Booked via Gift Card from: ${giftCard.senderName}`,
      isGiftCard: true,
      giftCardId: giftCard.id,
      isPackage: giftCard.isPackage || false,
      packageId: giftCard.packageId || null
    };

    // Use regular submitBooking so it enters the same pipeline
    const success = await submitBooking(appointmentData, uid, providerInfo, selectedServicesToBook, services);

    if (success) {
      // Partially redeem gift card — wrap in try/catch with retry so a network hiccup
      // doesn't silently leave the card marked as available after a successful booking.
      const totalCardServicesCount = cardServices.length || 1;
      try {
        await giftCardService.redeemPartialGiftCard(uid, giftCard.id, selectedServiceIndexes, totalCardServicesCount);
      } catch (redeemErr) {
        console.error("Failed to mark gift card as used, retrying…", redeemErr);
        try {
          await giftCardService.redeemPartialGiftCard(uid, giftCard.id, selectedServiceIndexes, totalCardServicesCount);
        } catch (retryErr) {
          console.error("Retry also failed. Gift card may still appear available:", retryErr);
        }
      }
      setIsSuccess(true);
    } else {
      setStep(3);
      setSelectedTime("");
    }
    setIsSubmitting(false);
  };

  if (isSuccess) {
    return (
      <div className="booking-page success-state p-6">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-lg mx-auto text-center border border-slate-100">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <LuCheck size={40} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 mb-2">
            {i18n.language?.startsWith('ar') ? 'تم تأكيد حجزك بنجاح!' : 'Booking Confirmed Successfully!'}
          </h2>
          <p className="text-slate-500 font-medium mb-8">
            {i18n.language?.startsWith('ar')
              ? `بانتظارك في موعدك يوم ${selectedDate} الساعة ${formatTimeTo12Hour(selectedTime, i18n.language)}`
              : `We are waiting for you on ${selectedDate} at ${formatTimeTo12Hour(selectedTime, i18n.language)}`}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="w-full flex items-center justify-center gap-3 bg-emerald-500 text-white py-4 px-6 rounded-xl font-bold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/30"
          >
            {i18n.language?.startsWith('ar') ? 'العودة للرئيسية' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-container shadow-2xl rounded-2xl bg-white flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 p-4 rounded-t-2xl flex items-center gap-4">
          <button onClick={() => step === 1 ? onBack() : setStep(step - 1)} className="text-white/70 hover:text-white transition-colors p-2">
            {i18n.language?.startsWith('ar') ? <LuArrowRight size={24} /> : <LuArrowLeft size={24} />}
          </button>
          <div className="flex-1">
            <div className="flex gap-2 justify-center">
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 1 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 2 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 3 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              {hasWorkers && <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 4 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>}
            </div>
          </div>
          <div className="w-10"></div>
        </div>

        <div className="p-6 flex-1">
          {step === 1 && (
            <div className="animate-fade-in max-w-md mx-auto py-10">
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <LuSearch size={36} />
              </div>
              <h2 className="text-2xl font-black text-slate-800 mb-2 text-center">
                {i18n.language?.startsWith('ar') ? 'ابحث عن بطاقتك' : 'Find Your Gift Card'}
              </h2>
              <p className="text-slate-500 text-center mb-8 font-medium">
                {i18n.language?.startsWith('ar') ? 'أدخل رقم الهاتف المسجل في بطاقة الإهداء' : 'Enter the phone number registered on the gift card'}
              </p>

              <form onSubmit={handleSearch} className="space-y-4">
                <div>
                  <div className="relative">
                    <LuPhone className="absolute top-1/2 -translate-y-1/2 start-4 text-emerald-500" size={20} />
                    <input
                      type="tel" required
                      className="w-full p-4 ps-12 text-lg border-2 border-slate-200 rounded-2xl focus:border-emerald-500 outline-none transition-all"
                      placeholder={(() => {
                        const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
                        const prefix = country === 'MA' ? '212' : '966';
                        return `${prefix}xxxxxxxxx`;
                      })()}
                      value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)}
                    />
                  </div>
                  {searchError && (
                    <p className="text-rose-500 text-sm mt-2 font-medium bg-rose-50 p-2 rounded-lg">{searchError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSearching || !phoneNumber}
                  className="w-full py-4 bg-emerald-500 text-white rounded-2xl font-bold text-lg hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSearching ? <div className="spinner-small border-white mx-auto"></div> : (i18n.language?.startsWith('ar') ? 'بحث' : 'Search')}
                </button>
              </form>
            </div>
          )}

          {step === 2 && giftCard && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'الخدمات المتوفرة في بطاقتك' : 'Available Services in Your Card'}
              </h2>

              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-6">
                <p className="text-emerald-800 font-bold text-sm text-center">
                  {i18n.language?.startsWith('ar') ? 'يمكنك اختيار بعض الخدمات لاستخدامها الآن، والاحتفاظ بالباقي للمرات القادمة.' : 'You can select some services to use now, and keep the rest for next times.'}
                </p>
              </div>

              <div className="space-y-3 mb-8">
                {cardServices.length === 0 ? (
                  <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-500 font-medium">
                    {i18n.language?.startsWith('ar') ? 'لا توجد خدمات متاحة في هذه البطاقة' : 'No services available in this card'}
                  </div>
                ) : (
                  cardServices.map((s, idx) => {
                    const isUsed = (giftCard.usedServiceIndexes || []).includes(idx);
                    const isSelected = selectedServiceIndexes.includes(idx);

                    return (
                      <button
                        key={idx}
                        disabled={isUsed}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedServiceIndexes(prev => prev.filter(i => i !== idx));
                          } else {
                            setSelectedServiceIndexes(prev => [...prev, idx]);
                          }
                        }}
                        className={`w-full p-4 rounded-xl border-2 transition-all flex items-center justify-between cursor-pointer ${isUsed
                            ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                            : isSelected
                              ? 'bg-emerald-50 border-emerald-500 shadow-md'
                              : 'bg-white border-slate-200 hover:border-emerald-300'
                          }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-6 h-6 rounded-md flex items-center justify-center border-2 transition-colors ${isUsed ? 'bg-slate-200 border-slate-300 text-slate-400' :
                              isSelected ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300'
                            }`}>
                            {(isSelected || isUsed) && <LuCheck size={14} />}
                          </div>
                          <span className={`font-bold ${isUsed ? 'text-slate-500 line-through' : 'text-slate-800'}`}>
                            {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                          </span>
                        </div>
                        {isUsed && (
                          <span className="text-xs font-bold text-slate-400 bg-slate-200 px-2 py-1 rounded-md">
                            {i18n.language?.startsWith('ar') ? 'مستخدمة' : 'Used'}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <button
                onClick={() => setStep(3)}
                disabled={selectedServiceIndexes.length === 0}
                className="w-full py-4 bg-emerald-500 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/30 cursor-pointer"
              >
                {i18n.language?.startsWith('ar') ? 'التالي' : 'Next'}
              </button>
            </div>
          )}

          {step === 3 && giftCard && (
            <div className="animate-fade-in">
              {/* Gift Card Summary Card */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 rounded-2xl p-6 mb-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10"><LuGift size={100} /></div>
                <h3 className="text-emerald-800 font-bold mb-1">
                  {i18n.language?.startsWith('ar') ? `إهداء من: ${giftCard.senderName}` : `Gift from: ${giftCard.senderName}`}
                </h3>
                <p className="text-sm text-emerald-600 mb-4">
                  {i18n.language?.startsWith('ar') ? `مرحباً ${giftCard.recipientName}، الخدمات التي اخترتها:` : `Hello ${giftCard.recipientName}, the services you selected:`}
                </p>
                {giftCard.isPackage && (
                  <div className="mb-3 text-lg font-black text-emerald-900 flex items-center gap-2">
                    <LuPackage />
                    {i18n.language?.startsWith('ar') && giftCard.packageName_ar ? giftCard.packageName_ar : giftCard.packageName}
                  </div>
                )}
                <div className="space-y-2">
                  {selectedServicesToBook.map((s, idx) => (
                    <div key={idx} className="bg-white/60 backdrop-blur-sm px-3 py-2 rounded-lg text-sm font-bold text-emerald-900 border border-emerald-200/50">
                      {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                    </div>
                  ))}
                </div>
              </div>

              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.selectDate', 'Select Date & Time')}</h2>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 mb-6 relative flex items-center">
                <LuCalendar className="text-slate-400 ms-2 shrink-0" size={20} />
                <input
                  type="date"
                  className="w-full bg-transparent border-none outline-none ps-3 text-slate-700 font-medium cursor-pointer"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedTime("");
                  }}
                  min={getServerTodayStr()}
                />
              </div>

              {selectedDate && (
                <div className="mb-6 animate-fade-in">
                  <h3 className="text-md font-bold text-slate-700 mb-3">{t('modal.availableSlots', 'Available Slots')}</h3>
                  {isLoadingAvailableSlots ? (
                    <div className="flex justify-center p-4"><div className="spinner-small border-emerald-600"></div></div>
                  ) : availabilityError ? (
                    <div className="p-4 bg-rose-50 text-rose-700 rounded-lg text-center text-sm font-medium border border-rose-200">
                      {i18n.language?.startsWith("ar")
                        ? "تعذر تحميل الأوقات المتاحة. يرجى المحاولة مرة أخرى."
                        : "Could not load available times. Please try again."}
                      <button
                        type="button"
                        onClick={retryAvailableSlots}
                        className="block mx-auto mt-2 font-bold underline"
                      >
                        {i18n.language?.startsWith("ar") ? "إعادة المحاولة" : "Retry"}
                      </button>
                    </div>
                  ) : availableSlots.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {availableSlots.map(slot => (
                        <button
                          key={slot}
                          onClick={() => setSelectedTime(slot)}
                          className={`py-2 rounded-lg text-sm font-semibold transition-all border outline-none cursor-pointer ${selectedTime === slot
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-200"
                            : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-600"
                            }`}
                        >
                          {formatTimeTo12Hour(slot, i18n.language)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-rose-50 text-rose-600 rounded-lg text-center text-sm font-medium border border-rose-100">
                      {providerInfo?.holidays?.includes(selectedDate)
                        ? t('modal.holidayMsg', 'Closed on this holiday')
                        : t('modal.noSlotsMsg', 'No available slots for this date')}
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={hasWorkers ? handleNextToWorkers : handleConfirmBooking}
                disabled={!selectedDate || !selectedTime || (isSubmitting && !hasWorkers)}
                className="w-full py-4 bg-emerald-500 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/30 cursor-pointer"
              >
                {isSubmitting && !hasWorkers ? <div className="spinner-small border-white mx-auto"></div> : t('common.continue', 'Continue')}
              </button>
            </div>
          )}

          {/* Workers Selection Step */}
          {step === 4 && hasWorkers && giftCard && (
            <div className="animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-1">{t('workers.selectWorker')}</h2>

              {validationError && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 font-medium text-sm animate-in fade-in">
                  ⚠️ {validationError}
                </div>
              )}

              <div className="space-y-5 mb-6">
                {selectedServicesToBook.map((srv) => {
                  const available = getWorkersForService(srv.id);
                  const selectedWorkerId = workerSelections[srv.id] || null;
                  return (
                    <div key={srv.id} className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <h4 className="text-sm font-bold text-slate-700 mb-3">
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {!providerInfo?.useWorkerFilter && (
                          <button
                            onClick={() => handleWorkerSelection(srv.id, null)}
                            className={`p-3 rounded-xl border-2 text-start transition-all cursor-pointer ${!selectedWorkerId ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                          >
                            <span className={`text-sm font-bold ${!selectedWorkerId ? 'text-emerald-700' : 'text-slate-600'}`}>
                              {t('workers.anyAvailable')}
                            </span>
                          </button>
                        )}
                        {available.map((w) => (
                          <button
                            key={w.id}
                            onClick={() => handleWorkerSelection(srv.id, w.id)}
                            className={`p-3 rounded-xl border-2 text-start transition-all cursor-pointer ${selectedWorkerId === w.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
                          >
                            <span className={`text-sm font-bold ${selectedWorkerId === w.id ? 'text-emerald-700' : 'text-slate-600'}`}>
                              {i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={handleConfirmBooking}
                disabled={isSubmitting}
                className="w-full py-4 bg-emerald-500 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/30 cursor-pointer"
              >
                {isSubmitting ? <div className="spinner-small border-white mx-auto"></div> : t('common.submit', 'Confirm Booking')}
              </button>
            </div>
          )}

        </div>
      </div>

      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default RedeemGiftCard;
