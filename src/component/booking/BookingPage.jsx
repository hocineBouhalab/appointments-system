import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { useTranslation } from "react-i18next";
import useUiStore from "../../store/uiStore";
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { LuCheck, LuCalendar, LuUser, LuPhone, LuLanguages } from "react-icons/lu";
import "./booking.css";

const BookingPage = () => {
  const { uid } = useParams();
  const { t } = useTranslation();
  const { providerInfo, services, bookedSlots, isLoading, error, isSuccess, fetchProviderData, submitBooking, fetchBookedSlotsForDate } = usePublicBookingStore();
  const { showToast } = useUiStore();

  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");

  const slotIntervalMinutes = providerInfo?.slotDuration || 30;

  const toMinutes = (timeValue) => {
    const [h, m] = String(timeValue || "00:00").split(":").map(Number);
    return h * 60 + m;
  };

  const toTimeLabel = (minutes) => {
    const hours = Math.floor(minutes / 60).toString().padStart(2, "0");
    const mins = (minutes % 60).toString().padStart(2, "0");
    return `${hours}:${mins}`;
  };

  useEffect(() => {
    if (uid) {
      fetchProviderData(uid);
    }
  }, [uid, fetchProviderData]);

  useEffect(() => {
    if (uid && selectedDate) {
      fetchBookedSlotsForDate(uid, selectedDate);
      setSelectedTime("");
    }
  }, [uid, selectedDate, fetchBookedSlotsForDate]);

  if (isLoading && step === 1 && !providerInfo) {
    return (
      <div className="booking-page loading-state">
        <div className="spinner"></div>
        <p>{t('common.loading') || "Loading..."}</p>
      </div>
    );
  }

  if (error || !providerInfo) {
    return (
      <div className="booking-page error-state flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
        <div className="bg-rose-50 border border-rose-100 p-8 rounded-3xl shadow-sm max-w-md w-full">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
             <LuPhone size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 mb-2">{t('reports.error') || "Error"}</h2>
          <p className="text-slate-600 font-medium mb-6">{error || "Provider not found"}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 transition-all"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      </div>
    );
  }

  const formatPrice = (price) => formatMoney(price, providerInfo?.currency, i18n.language);

  const handleNextStep = () => {
    if (step === 1 && !selectedService) return;
    if (step === 2 && (!selectedDate || !selectedTime)) return;
    setStep(step + 1);
  };

  const generateAvailableSlots = () => {
    if (!selectedDate || !providerInfo) return [];
    
    const dateObj = new Date(selectedDate);
    const dayOfWeek = dateObj.toLocaleDateString("en-US", { weekday: "long" });
    
    if (providerInfo.holidays?.includes(selectedDate)) return [];
    
    const businessHours = providerInfo.workingHours?.[dayOfWeek];
    if (!businessHours || businessHours.isClosed) return [];

    const start = toMinutes(businessHours.start);
    const end = toMinutes(businessHours.end);
    if (start >= end) return [];

    const now = new Date();
    const isToday = selectedDate === now.toISOString().split('T')[0];
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const slots = [];
    // Changed condition from "minute + slotIntervalMinutes <= end" to "minute <= end"
    for (let minute = start; minute <= end; minute += slotIntervalMinutes) {
      if (isToday && minute <= currentMinutes) continue; // Skip past slots today
      
      const slotLabel = toTimeLabel(minute);
      if (!bookedSlots.includes(slotLabel)) {
        slots.push(slotLabel);
      }
    }
    return slots;
  };

  const availableSlots = generateAvailableSlots();

  const handleBackStep = () => {
    setStep(step - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientName || !clientPhone || !selectedDate || !selectedTime || !selectedService) return;

    const appointmentData = {
      name: clientName,
      number: clientPhone,
      date: selectedDate,
      time: selectedTime,
      serviceId: selectedService.id,
      service: selectedService.name,
      price: selectedService.price,
      status: "pending", // Default status for online bookings
      notes: "Booked via Public Link"
    };

    await submitBooking(appointmentData, uid);
  };

  if (isSuccess) {
    return (
      <div className="booking-page success-state">
        <div className="success-card shadow-xl">
          <div className="success-icon">
            <LuCheck size={40} />
          </div>
          <h2>{t('appointments.bookingSuccess', 'Booking Successful!')}</h2>
          <p>{t('appointments.bookingSuccessDesc', 'Your appointment has been sent to the provider and is pending confirmation.')}</p>
          <div className="success-details">
            <p><strong>{t('services.serviceName', 'Service')}:</strong> {selectedService?.name}</p>
            <p><strong>{t('appointments.date', 'Date')}:</strong> {new Date(selectedDate).toLocaleDateString()} {selectedTime}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-container shadow-2xl rounded-2xl">
        {/* Header */}
        <div className="booking-header bg-slate-900 text-white rounded-t-2xl p-6 text-center relative">
          {/* Language Switcher */}
          <div className="absolute top-4 end-4">
            <button 
              onClick={() => i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border border-white/10"
            >
              <LuLanguages size={14} />
              {i18n.language === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>

          <div className="provider-logo bg-blue-600 text-white w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl font-bold shadow-lg">
            {providerInfo.displayName?.charAt(0).toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold">{providerInfo.displayName}</h1>
          <p className="text-slate-300 text-sm mt-1">{t('appointments.bookAppointment', 'Book an Appointment')}</p>
        </div>

        <div className="booking-body p-6 md:p-8">
          {/* Progress Steps */}
          <div className="steps-indicator flex justify-center mb-8 gap-2">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`step-dot w-3 h-3 rounded-full transition-colors ${step >= s ? 'bg-blue-600' : 'bg-slate-200'}`}></div>
            ))}
          </div>

          {/* Step 1: Select Service */}
          {step === 1 && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('services.selectService', 'Select a Service')}</h2>
              
              {services.length === 0 ? (
                <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                  {t('services.noServices', 'No active services available.')}
                </div>
              ) : (
                <div className="services-grid gap-3 flex flex-col">
                  {services.map((srv) => (
                    <div 
                      key={srv.id}
                      onClick={() => setSelectedService(srv)}
                      className={`service-card p-4 rounded-xl border-2 cursor-pointer transition-all flex justify-between items-center ${selectedService?.id === srv.id ? 'border-blue-600 bg-blue-50' : 'border-slate-100 hover:border-slate-300'}`}
                    >
                      <div>
                        <h3 className="font-semibold text-slate-800">{srv.name}</h3>
                        <p className="text-sm text-slate-500 line-clamp-1">{srv.description}</p>
                      </div>
                      <div className="font-bold text-blue-600 shrink-0">
                        {formatPrice(srv.price)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button 
                onClick={handleNextStep} 
                disabled={!selectedService}
                className="w-full mt-6 py-3 bg-blue-600 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
              >
                {t('common.continue', 'Continue')}
              </button>
            </div>
          )}

          {/* Step 2: Select Date */}
          {step === 2 && (
            <div className="step-content animate-fade-in">
               <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.selectDate', 'Select Date & Time')}</h2>
               
               <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 mb-6 relative flex items-center">
                 <LuCalendar className="text-slate-400 ms-2 shrink-0" size={20} />
                 <input 
                   type="date" 
                   className="w-full bg-transparent border-none outline-none ps-3 text-slate-700 font-medium cursor-pointer"
                   value={selectedDate}
                   onChange={(e) => setSelectedDate(e.target.value)}
                   min={new Date().toISOString().slice(0, 10)}
                 />
               </div>

               {selectedDate && (
                 <div className="mb-6 animate-fade-in">
                   <h3 className="text-md font-bold text-slate-700 mb-3">{t('modal.availableSlots', 'Available Slots')}</h3>
                   {isLoading ? (
                     <div className="flex justify-center p-4"><div className="spinner-small border-blue-600"></div></div>
                   ) : availableSlots.length > 0 ? (
                     <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                       {availableSlots.map(slot => (
                         <button
                           key={slot}
                           type="button"
                           onClick={() => setSelectedTime(slot)}
                           className={`py-2 rounded-lg text-sm font-semibold transition-all border outline-none ${
                             selectedTime === slot
                               ? "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-200"
                               : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600"
                           }`}
                         >
                           {slot}
                         </button>
                       ))}
                     </div>
                   ) : (
                     <div className="p-4 bg-rose-50 text-rose-600 rounded-lg text-center text-sm font-medium border border-rose-100">
                       {providerInfo.holidays?.includes(selectedDate) 
                         ? t('modal.holidayMsg', 'Closed on this holiday')
                         : t('modal.noSlotsMsg', 'No available slots for this date')}
                     </div>
                   )}
                 </div>
               )}

               <div className="flex gap-3">
                <button 
                  onClick={handleBackStep} 
                  className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  {t('common.back', 'Back')}
                </button>
                <button 
                  onClick={handleNextStep} 
                  disabled={!selectedDate}
                  className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                >
                  {t('common.continue', 'Continue')}
                </button>
               </div>
            </div>
          )}

          {/* Step 3: Client Details */}
          {step === 3 && (
            <div className="step-content animate-fade-in">
               <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.yourDetails', 'Your Details')}</h2>
               
               <form onSubmit={handleSubmit}>
                 <div className="mb-4">
                   <label className="block text-sm font-medium text-slate-700 mb-1">{t('clients.infoName', 'Full Name')}</label>
                   <div className="relative">
                     <LuUser className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                     <input 
                       type="text" 
                       required
                       className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                       placeholder={t('clients.infoName', 'Full Name')}
                       value={clientName}
                       onChange={(e) => setClientName(e.target.value)}
                     />
                   </div>
                 </div>

                 <div className="mb-6">
                   <label className="block text-sm font-medium text-slate-700 mb-1">{t('clients.infoPhone', 'Phone Number')}</label>
                   <div className="relative">
                     <LuPhone className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                     <input 
                       type="tel" 
                       required
                       className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                       placeholder={t('clients.infoPhone', 'Phone Number')}
                       value={clientPhone}
                       onChange={(e) => setClientPhone(e.target.value)}
                     />
                   </div>
                 </div>

                 <div className="summary-card bg-slate-50 p-4 rounded-xl border border-slate-100 mb-6">
                   <p className="text-sm text-slate-500 flex justify-between mb-1">
                     <span>{t('services.serviceName', 'Service')}:</span>
                     <span className="font-semibold text-slate-800">{selectedService?.name}</span>
                   </p>
                   <p className="text-sm text-slate-500 flex justify-between">
                     <span>{t('services.price', 'Price')}:</span>
                     <span className="font-semibold text-blue-600">{formatPrice(selectedService?.price)}</span>
                   </p>
                 </div>

                 <div className="flex gap-3">
                  <button 
                    type="button"
                    onClick={handleBackStep} 
                    disabled={isLoading}
                    className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors disabled:opacity-50"
                  >
                    {t('common.back', 'Back')}
                  </button>
                  <button 
                    type="submit" 
                    disabled={isLoading || !clientName || !clientPhone}
                    className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-200"
                  >
                    {isLoading ? <div className="spinner-small"></div> : t('common.submit', 'Confirm Booking')}
                  </button>
                 </div>
               </form>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default BookingPage;
