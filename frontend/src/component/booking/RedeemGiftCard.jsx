import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { giftCardService } from "../../services/giftCardService";
import { useTranslation } from "react-i18next";
import { LuSearch, LuPhone, LuArrowRight, LuArrowLeft, LuCheck, LuCalendar, LuGift, LuPackage, LuStar } from "react-icons/lu";
import SocialMediaLinks from "./SocialMediaLinks";
import useAnalyticsStore from "../../store/analyticsStore";
import {
  calculateTotalDuration,
  getServiceTimeline,
  getAssignableWorkersForService,
  getWorkerBusyWindowsForAppointments,
  hasValidWorkerAssignment,
  isBusinessClosedDate,
  padTime,
  formatTimeTo12Hour,
} from "../../services/timeUtils";
import useAvailableSlots from "../../hooks/useAvailableSlots";
import { initServerTime, getSalonTodayStr } from "../../services/serverTimeService";
import { formatMoney } from "../../services/currencyUtils";
import { publicBookingService } from "../../services/publicBookingService";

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
  const [eligibleReview, setEligibleReview] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewWorkerId, setReviewWorkerId] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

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

  useEffect(() => {
    if (!isSuccess || !uid || !giftCard?.recipientPhone) return;
    let active = true;
    publicBookingService.checkEligibleReview(uid, giftCard.recipientPhone).then((result) => {
      if (active) setEligibleReview(result?.eligible ? result : null);
    });
    return () => { active = false; };
  }, [isSuccess, uid, giftCard]);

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
      const [year, month, day] = getSalonTodayStr(providerInfo?.country).split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const handleNextToWorkers = () => {
    if (!selectedDate || !selectedTime) return;
    setStep(4);
  };

  const handleContinueAfterDate = () => {
    if (!selectedDate || !selectedTime) return;
    if (hasWorkers) {
      handleNextToWorkers();
    } else {
      handleConfirmBooking();
    }
  };

  const hasWorkers = workers && workers.length > 0;
  const dateOptions = useMemo(() => {
    const todayStr = getSalonTodayStr(providerInfo?.country);
    const [year, month, day] = todayStr.split('-').map(Number);
    const start = new Date(year, month - 1, day);
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return {
        date,
        dateKey,
        isClosed: isBusinessClosedDate(dateKey, providerInfo),
      };
    });
  }, [providerInfo]);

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

  const submitReview = async () => {
    if (!eligibleReview?.appointment?.id || reviewRating < 1) return;
    setIsSubmittingReview(true);
    try {
      await publicBookingService.createPublicReview(uid, {
        appointmentId: eligibleReview.appointment.id,
        phone: giftCard.recipientPhone,
        rating: reviewRating,
        comment: reviewComment,
        workerId: reviewWorkerId || null,
      });
      setEligibleReview(null);
    } catch (err) {
      console.warn("Failed to submit gift card review:", err);
    } finally {
      setIsSubmittingReview(false);
    }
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
      serviceId: selectedServicesToBook[0].id,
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
      giftCardServiceIndexes: [...selectedServiceIndexes].sort((a, b) => a - b),
      isPackage: giftCard.isPackage || false,
      packageId: null
    };

    // Use regular submitBooking so it enters the same pipeline
    const success = await submitBooking(appointmentData, uid, providerInfo, selectedServicesToBook, services);

    if (success) {
      setIsSuccess(true);
    } else {
      setStep(3);
      setSelectedTime("");
    }
    setIsSubmitting(false);
  };

  if (isSuccess) {
    const isArabic = i18n.language?.startsWith('ar');
    return (
      <div dir={isArabic ? 'rtl' : 'ltr'} className="mahjz-booking booking-page success-state booking-success-screen">
        <div className={`booking-success-layout mahjz-success-new ${eligibleReview ? "booking-success-with-review" : ""}`} dir="ltr">
          <div className="booking-success-confirmation" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="booking-success-mark flex items-center justify-center rounded-full">
              <LuCheck size={30} />
            </div>
            <h2 className="text-xl font-black leading-tight">
              {isArabic ? 'تم تأكيد حجزك بنجاح' : 'Booking confirmed'}
            </h2>
            <p className="mb-0 text-sm font-medium leading-relaxed">
              {isArabic ? 'تم تسجيل موعدكِ باستخدام بطاقة الإهداء. نتطلع إلى لقائكِ.' : 'Your gift-card booking is confirmed. We look forward to welcoming you.'}
            </p>
          </div>
          <div className="booking-success-body p-3 sm:p-4" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="booking-success-details success-details">
              <strong className="block text-xs uppercase text-mahj-muted">
                {isArabic ? 'الخدمات المحجوزة' : 'Booked services'}
              </strong>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedServicesToBook.map((service) => (
                  <span
                    key={service.id}
                    className="rounded-mahj-md border border-mahj-line bg-mahj-violet-tint px-3 py-1.5 text-sm font-bold text-mahj-violet-dark"
                  >
                    {isArabic ? service.name_ar || service.name : service.name || service.name_ar}
                  </span>
                ))}
              </div>
              <p className="mt-4">
                <strong>{isArabic ? 'التاريخ والوقت:' : 'Date & time:'}</strong>{' '}
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                  isArabic ? 'ar-SA' : 'en-US',
                  { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
                )}{' '}
                · {formatTimeTo12Hour(selectedTime, i18n.language)}
              </p>
            </div>
            {eligibleReview && (
              <div className="booking-success-review rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4 text-start">
              <h3 className="font-extrabold text-mahj-ink">
                {i18n.language?.startsWith('ar') ? 'قيّمي تجربتك' : 'Review your experience'}
              </h3>
              {eligibleReview.workers?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {eligibleReview.workers.map((worker) => (
                    <button key={worker.id} type="button" onClick={() => setReviewWorkerId(worker.id)} className={`rounded-mahj-md border px-3 py-2 text-xs font-bold ${reviewWorkerId === worker.id ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft'}`}>
                      {i18n.language?.startsWith('ar') ? worker.name : worker.nameEn || worker.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex justify-center gap-2">
                {[1,2,3,4,5].map((rating) => (
                  <button key={rating} type="button" onClick={() => setReviewRating(rating)} aria-label={`${rating}/5`}>
                    <LuStar size={26} className={rating <= reviewRating ? 'fill-mahj-clay text-mahj-clay' : 'text-mahj-line'} />
                  </button>
                ))}
              </div>
              <textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} maxLength={1000} className="mt-3 min-h-20 w-full rounded-mahj-md border border-mahj-line bg-white p-3 text-sm" />
              <button type="button" onClick={submitReview} disabled={reviewRating < 1 || isSubmittingReview} className="mt-3 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 font-extrabold text-white disabled:opacity-50">
                {isSubmittingReview ? (i18n.language?.startsWith('ar') ? 'جاري الإرسال...' : 'Submitting...') : (i18n.language?.startsWith('ar') ? 'إرسال التقييم' : 'Submit review')}
              </button>
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="booking-success-action min-h-11 rounded-mahj-md bg-mahj-ink px-4 py-3 font-bold text-white transition-colors hover:bg-mahj-ink-soft"
            >
              {isArabic ? 'العودة للرئيسية' : 'Back to home'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-container flex flex-col">
        {/* Header */}
        <div className="flex h-16 items-center gap-4 border-b border-mahj-line bg-white px-4">
          <button onClick={() => step === 1 ? onBack() : setStep(step - 1)} className="text-mahj-ink-soft hover:text-mahj-violet transition-colors p-2">
            {i18n.language?.startsWith('ar') ? <LuArrowRight size={24} /> : <LuArrowLeft size={24} />}
          </button>
          <div className="flex-1">
            <div className="flex gap-2 justify-center">
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 1 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 2 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 3 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
              <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 4 ? 'bg-emerald-500' : 'bg-white/20'}`}></div>
            </div>
          </div>
          <div className="w-10"></div>
        </div>

        <div className="p-6 flex-1">
          {step === 1 && (
            <div className="animate-fade-in py-6">
              <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="max-w-md mx-auto w-full">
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
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'بطاقة الإهداء' : 'Gift card'}</h3>
                  <p className="mt-3 text-xs leading-relaxed text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ابحث برقم الهاتف المسجل في البطاقة.' : 'Search using the phone number registered on the card.'}</p>
                </div>
              </aside>
              </div>
            </div>
          )}

          {step === 2 && giftCard && (
            <div className="animate-fade-in">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'الخدمات المتوفرة في بطاقتك' : 'Available Services in Your Card'}
              </h2>

              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-6">
                <p className="text-emerald-800 font-bold text-sm text-center">
                  {i18n.language?.startsWith('ar') ? 'يمكنك اختيار بعض الخدمات لاستخدامها الآن، والاحتفاظ بالباقي للمرات القادمة.' : 'You can select some services to use now, and keep the rest for next times.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 mb-8 sm:grid-cols-2">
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
                        className={`service-card w-full p-4 rounded-mahj-lg border transition-all flex items-center justify-between cursor-pointer ${isUsed
                            ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                            : isSelected
                              ? 'bg-mahj-violet-tint border-mahj-violet shadow-sm'
                              : 'bg-white border-mahj-line hover:border-mahj-violet/40'
                          }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-6 h-6 rounded-md flex items-center justify-center border-2 transition-colors ${isUsed ? 'bg-slate-200 border-slate-300 text-slate-400' :
                              isSelected ? 'bg-mahj-violet border-mahj-violet text-white' : 'bg-white border-mahj-line'
                            }`}>
                            {(isSelected || isUsed) && <LuCheck size={14} />}
                          </div>
                          <div className="min-w-0">
                            <span className={`block font-bold ${isUsed ? 'text-slate-500 line-through' : 'text-slate-800'}`}>
                              {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                            </span>
                            <span className="mt-0.5 block line-clamp-1 text-xs text-mahj-muted">
                              {(s.duration || 30)} {i18n.language?.startsWith('ar') ? 'دقيقة' : 'min'}
                              {(i18n.language?.startsWith('ar') ? s.description_ar : s.description) ? ` · ${i18n.language?.startsWith('ar') ? s.description_ar : s.description}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {(() => {
                            const originalPrice = Number(s.originalPrice ?? s.price ?? 0);
                            return originalPrice > 0 ? (
                              <span className="text-sm font-bold text-mahj-muted line-through">
                                {formatMoney(originalPrice, providerInfo?.currency, i18n.language)}
                              </span>
                            ) : null;
                          })()}
                          {isUsed ? (
                            <span className="text-xs font-bold text-slate-400 bg-slate-200 px-2 py-1 rounded-md">
                              {i18n.language?.startsWith('ar') ? 'مستخدمة' : 'Used'}
                            </span>
                          ) : (
                            <span className="text-[11px] font-extrabold text-mahj-ok">
                              {i18n.language?.startsWith('ar') ? 'مشمولة بالبطاقة' : 'Included'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              </section>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص البطاقة' : 'Gift card summary'}</h3>
                  <div className="mt-3 border-b border-mahj-line pb-3 text-sm font-bold text-mahj-ink">{selectedServiceIndexes.length} {i18n.language?.startsWith('ar') ? 'خدمات مختارة' : 'services selected'}</div>
                  <button type="button" onClick={() => setStep(3)} disabled={selectedServiceIndexes.length === 0} className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50">
                    {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                  </button>
                </div>
              </aside>
              </div>
              <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-mahj-line bg-white p-3 lg:hidden">
                <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
                  <div><div className="text-xs text-mahj-muted">{selectedServiceIndexes.length} {i18n.language?.startsWith('ar') ? 'خدمات محددة' : 'services selected'}</div></div>
                  <button type="button" onClick={() => setStep(3)} disabled={selectedServiceIndexes.length === 0} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">{i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}</button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && giftCard && (
            <div className="animate-fade-in">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">

              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.selectDate', 'Select Date & Time')}</h2>

              <div className="mb-5 flex gap-2 overflow-x-auto pb-2" dir={i18n.language?.startsWith('ar') ? 'rtl' : 'ltr'}>
                {dateOptions.map(({ date, dateKey, isClosed }) => {
                  const isSelected = selectedDate === dateKey;
                  const weekday = new Intl.DateTimeFormat(i18n.language?.startsWith('ar') ? 'ar-SA' : 'en-US', { weekday: 'short' }).format(date);
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      aria-label={`${weekday} ${date.getDate()}${isClosed ? `, ${i18n.language?.startsWith('ar') ? 'مغلق' : 'Closed'}` : ''}`}
                      disabled={isClosed}
                      onClick={() => { setSelectedDate(dateKey); setSelectedTime(""); }}
                      className={`flex w-16 shrink-0 flex-col items-center rounded-mahj-md border px-2 py-3 transition-colors ${isClosed ? 'cursor-not-allowed border-mahj-line bg-mahj-fill text-mahj-muted opacity-60' : isSelected ? 'border-mahj-clay bg-mahj-clay text-white' : 'border-mahj-line bg-white text-mahj-ink hover:border-mahj-clay/50'}`}
                    >
                      <span className={`text-[11px] font-semibold ${isClosed ? 'line-through decoration-mahj-clay' : isSelected ? 'text-white/85' : 'text-mahj-muted'}`}>{weekday}</span>
                      <span className={`mt-1 block text-lg font-black tabular-nums ${isClosed ? 'line-through decoration-mahj-clay' : ''}`}>{date.getDate()}</span>
                    </button>
                  );
                })}
              </div>

              {selectedDate && (
                <div className="mb-6 animate-fade-in">
                  <h3 className="text-md font-bold text-slate-700 mb-3">{t('modal.availableSlots', 'Available Slots')}</h3>
                  {isLoadingAvailableSlots ? (
                    null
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
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                      {availableSlots.map(slot => (
                        <button
                          key={slot}
                          onClick={() => setSelectedTime(slot)}
                          className={`py-2 rounded-lg text-sm font-semibold transition-all border outline-none cursor-pointer ${selectedTime === slot
                            ? "border-mahj-violet bg-mahj-violet text-white shadow-sm"
                            : "border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40"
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

              </section>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص بطاقة الإهداء' : 'Gift card summary'}</h3>
                  {selectedServicesToBook.map((s, idx) => (
                    <div key={idx} className="mt-3 flex items-start justify-between gap-3 border-b border-mahj-line pb-3 last:border-0">
                      <span className="text-sm font-bold text-mahj-ink">{i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}</span>
                    </div>
                  ))}
                  {selectedDate && selectedTime && <p className="mt-3 border-t border-mahj-line pt-3 text-xs font-bold text-mahj-clay-dark">{selectedDate} · {formatTimeTo12Hour(selectedTime, i18n.language)}</p>}
                  <button type="button" onClick={handleContinueAfterDate} disabled={!selectedDate || !selectedTime || isLoadingAvailableSlots || isSubmitting} className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50">
                    {isLoadingAvailableSlots
                      ? (i18n.language?.startsWith('ar') ? 'جاري تحميل الأوقات...' : 'Loading times...')
                      : hasWorkers
                        ? (i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue')
                        : t('common.submit', 'Confirm Booking')}
                  </button>
                </div>
              </aside>
              </div>
              <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-mahj-line bg-white p-3 lg:hidden">
                <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
                  <div><div className="text-xs text-mahj-muted">{selectedServicesToBook.length} {i18n.language?.startsWith('ar') ? 'خدمات محددة' : 'services selected'}</div>{selectedDate && selectedTime && <div className="text-sm font-black text-mahj-ink">{formatTimeTo12Hour(selectedTime, i18n.language)}</div>}</div>
                  <button type="button" onClick={handleContinueAfterDate} disabled={!selectedDate || !selectedTime || isLoadingAvailableSlots || isSubmitting} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">{isLoadingAvailableSlots ? (i18n.language?.startsWith('ar') ? 'جاري التحميل...' : 'Loading...') : hasWorkers ? (i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue') : t('common.submit', 'Confirm Booking')}</button>
                </div>
              </div>
            </div>
          )}

          {/* Workers Selection Step */}
          {step === 4 && giftCard && (
            <div className="animate-fade-in">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">
              <h2 className="text-lg font-bold text-slate-800 mb-1">{t('workers.selectWorker')}</h2>

              {validationError && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 font-medium text-sm animate-in fade-in">
                  ⚠️ {validationError}
                </div>
              )}

              {hasWorkers ? (
              <div className="space-y-5 mb-6">
                {selectedServicesToBook.map((srv) => {
                  const available = getWorkersForService(srv.id);
                  const selectedWorkerId = workerSelections[srv.id] || null;
                  return (
                    <div key={srv.id} className="rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4">
                      <h4 className="text-sm font-extrabold text-mahj-ink mb-3">
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </h4>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {!providerInfo?.useWorkerFilter && (
                          <button
                            onClick={() => handleWorkerSelection(srv.id, null)}
                            className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-mahj-md border p-3 text-center transition-colors ${!selectedWorkerId ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft'}`}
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
                            className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-mahj-md border p-3 text-center transition-colors ${selectedWorkerId === w.id ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft'}`}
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
              ) : (
                <div className="mb-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5 text-sm leading-6 text-mahj-ink-soft">
                  {i18n.language?.startsWith('ar') ? 'سيتم إسناد الموعد تلقائياً حسب التوفر.' : 'A specialist will be assigned automatically based on availability.'}
                </div>
              )}

              </section>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص بطاقة الإهداء' : 'Gift card summary'}</h3>
                  {selectedServicesToBook.map((s, idx) => <div key={idx} className="mt-3 border-b border-mahj-line pb-3 text-sm font-bold text-mahj-ink">{i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}</div>)}
                  {selectedDate && selectedTime && <p className="mt-3 text-xs font-bold text-mahj-clay-dark">{selectedDate} · {formatTimeTo12Hour(selectedTime, i18n.language)}</p>}
                  <button type="button" onClick={handleConfirmBooking} disabled={isSubmitting} className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50">{isSubmitting ? (i18n.language?.startsWith('ar') ? 'جاري التأكيد...' : 'Confirming...') : t('common.submit', 'Confirm Booking')}</button>
                </div>
              </aside>
              </div>
              <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-mahj-line bg-white p-3 lg:hidden">
                <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
                  <div><div className="text-xs text-mahj-muted">{selectedServicesToBook.length} {i18n.language?.startsWith('ar') ? 'خدمات محددة' : 'services selected'}</div>{selectedDate && selectedTime && <div className="text-sm font-black text-mahj-ink">{formatTimeTo12Hour(selectedTime, i18n.language)}</div>}</div>
                  <button type="button" onClick={handleConfirmBooking} disabled={isSubmitting} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">{t('common.submit', 'Confirm Booking')}</button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default RedeemGiftCard;
