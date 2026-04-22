import React, { useEffect, useState } from "react";
import {
  IoPersonOutline,
  IoMailOutline,
  IoCallOutline,
  IoShieldCheckmarkOutline,
  IoBusinessOutline,
  IoSettingsOutline,
  IoLanguageOutline,
  IoCashOutline,
  IoNotificationsOutline,
  IoCreateOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoTimeOutline,
  IoCalendarOutline,
  IoTrashOutline,
  IoAddOutline,
  IoLinkOutline,
  IoCopyOutline,
} from "react-icons/io5";
import "./settings.css";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useNotificationsStore from "../../store/notificationsStore";
import useUiStore from "../../store/uiStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

const Setttings = () => {
  const { t, i18n } = useTranslation();
  const { showToast, showConfirm } = useUiStore();
  const uid = useAuthStore((state) => state.user);
  const user = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const [isEditingFullName, setIsEditingFullName] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [editFullName, setEditFullName] = useState(user?.displayName || "");
  const [editPhone, setEditPhone] = useState(user?.phone || "");

  const updateUserDataCurrency = useAnalyticsStore((state) => state.updateUserDataCurrency);
  const updateUserDataNotifications = useAnalyticsStore(
    (state) => state.updateUserDataNotifications,
  );
  const updateWorkingHours = useAnalyticsStore((state) => state.updateWorkingHours);
  const updateHolidays = useAnalyticsStore((state) => state.updateHolidays);

  const closeNotificationPanel = useNotificationsStore(
    (state) => state.closeNotificationPanel,
  );

  const [workingHours, setWorkingHours] = useState(
    user?.workingHours || {
      Monday: { start: "09:00", end: "17:00", isClosed: false },
      Tuesday: { start: "09:00", end: "17:00", isClosed: false },
      Wednesday: { start: "09:00", end: "17:00", isClosed: false },
      Thursday: { start: "09:00", end: "17:00", isClosed: false },
      Friday: { start: "09:00", end: "17:00", isClosed: false },
      Saturday: { start: "09:00", end: "17:00", isClosed: true },
      Sunday: { start: "09:00", end: "17:00", isClosed: true },
    }
  );

  const [holidays, setHolidays] = useState(user?.holidays || []);
  const [newHoliday, setNewHoliday] = useState("");

  useEffect(() => {
    if (user?.workingHours) setWorkingHours(user.workingHours);
    if (user?.holidays) setHolidays(user.holidays);
    if (user?.displayName) setEditFullName(user.displayName);
    if (user?.phone) setEditPhone(user.phone);
  }, [user]);

  const handleWorkingHoursChange = (day, field, value) => {
    setWorkingHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value },
    }));
  };

  const saveWorkingHours = async () => {
    const invalidDay = Object.entries(workingHours).find(([, config]) => {
      if (config.isClosed) return false;
      return !config.start || !config.end || config.start >= config.end;
    });

    if (invalidDay) {
      showToast(t('settings.invalidHoursText') || "Invalid hours format", "error");
      return;
    }

    if (uid?.uid) {
      await updateWorkingHours(uid.uid, workingHours);
      showToast(t('settings.hoursUpdated') || "Hours updated successfully", "success");
    }
  };

  const addHoliday = () => {
    if (!newHoliday) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selected = new Date(`${newHoliday}T00:00:00`);
    selected.setHours(0, 0, 0, 0);

    if (selected < today) {
      showToast(t('settings.pastDateText') || "Cannot add past date", "error");
      return;
    }

    if (holidays.includes(newHoliday)) {
      showToast(t('settings.alreadyAddedText') || "Date already included", "info");
      return;
    }

    const updatedHolidays = [...holidays, newHoliday].sort();
    setHolidays(updatedHolidays);
    setNewHoliday("");
  };

  const removeHoliday = (holiday) => {
    setHolidays(holidays.filter((h) => h !== holiday));
  };

  const saveHolidays = async () => {
    if (uid?.uid) {
      await updateHolidays(uid.uid, holidays);
      showToast(t('settings.holidaysUpdated') || "Holidays updated successfully", "success");
    }
  };

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-u-ca-islamic-uma-nu-latn', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  };



  const handleCurrencyChange = async (value) => {
    if (uid?.uid) {
      await updateUserDataCurrency(uid.uid, value);
    }
  };

  const handleNotificationsChange = async (value) => {
    const notificationsValue = value === "on";
    if (!notificationsValue) {
      closeNotificationPanel();
    }
    if (uid?.uid) {
      await updateUserDataNotifications(uid.uid, notificationsValue);
    }
  };

  const updateUserDataName = useAnalyticsStore((state) => state.updateUserDataName);
  const updateUserDataPhone = useAnalyticsStore((state) => state.updateUserDataPhone);


  const handleCopyLink = () => {
    const bookingUrl = `${window.location.origin}/book/${uid?.uid}`;
    navigator.clipboard.writeText(bookingUrl);
    showToast(t('settings.linkCopied', 'Booking link copied to clipboard.'), "success");
  };

  const handleFullNameEdit = () => {
    setIsEditingFullName(true);
  };

  const handlePhoneEdit = () => {
    setIsEditingPhone(true);
  };

  const handleSaveFullName = () => {
    updateUserDataName(uid?.uid, editFullName);
    console.log("Saving full name:", editFullName);
    setIsEditingFullName(false);
  };

  const handleSavePhone = () => {
    updateUserDataPhone(uid?.uid, editPhone);
    console.log("Saving phone:", editPhone);
    setIsEditingPhone(false);
  };

  const handleCancelFullName = () => {
    setIsEditingFullName(false);
  };

  const handleCancelPhone = () => {
    setIsEditingPhone(false);
  };

  useEffect(() => {
    if (!uid?.uid) return;

    const unsubscribe = fetchTotalUser(uid.uid);
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [fetchTotalUser, uid?.uid]);
  

  return (
    <div className="settings section">
      <div className="settings-head head">
        <h1>{t('settings.title')}</h1>
        <p>{t('settings.subtitle')}</p>
      </div>

      <div className="setting-info">
        <div className="profile-card">
          <div className="profile-card-head">
            <div className="profile-card-icon">
              <IoPersonOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t('settings.profileInfo')}</h1>
              <h4>{t('settings.accountDetails')}</h4>
            </div>
          </div>

          <div className="profile-card-list">
            {isEditingFullName ? (
              <div className="profile-card-item edit-form">
                <div className="form-group">
                  <label className="form-label">{t('settings.fullName')}</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="form-input"
                    placeholder={t('settings.namePlaceholder')}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="form-btn form-btn-save"
                    onClick={handleSaveFullName}
                  >
                    <IoCheckmarkOutline /> {t('common.save')}
                  </button>
                  <button
                    type="button"
                    className="form-btn form-btn-cancel"
                    onClick={handleCancelFullName}
                  >
                    <IoCloseOutline /> {t('common.cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="profile-card-item">
                <div className="item-left">
                  <div className="item-icon">
                    <IoPersonOutline />
                  </div>
                  <div className="item-text">
                    <span className="item-label">{t('settings.fullName')}</span>
                  </div>
                </div>
                <div className="item-right item-value-actions">
                  <span className="item-value">{user?.displayName}</span>
                  <button
                    type="button"
                    className="edit-btn"
                    onClick={handleFullNameEdit}
                  >
                    <IoCreateOutline />
                  </button>
                </div>
              </div>
            )}

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoMailOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.email')}</span>
                </div>
              </div>
              <span className="item-value">{user?.email}</span>
            </div>

            {isEditingPhone ? (
              <div className="profile-card-item edit-form">
                <div className="form-group">
                  <label className="form-label">{t('settings.phone')}</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="form-input"
                    placeholder={t('settings.phonePlaceholder')}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="form-btn form-btn-save"
                    onClick={handleSavePhone}
                  >
                    <IoCheckmarkOutline /> {t('common.save')}
                  </button>
                  <button
                    type="button"
                    className="form-btn form-btn-cancel"
                    onClick={handleCancelPhone}
                  >
                    <IoCloseOutline /> {t('common.cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="profile-card-item">
                <div className="item-left">
                  <div className="item-icon">
                    <IoCallOutline />
                  </div>
                  <div className="item-text">
                    <span className="item-label">{t('settings.phone')}</span>
                  </div>
                </div>
                <div className="item-right item-value-actions">
                  <span className="item-value">{user?.phone || t('settings.notProvided')}</span>
                  <button
                    type="button"
                    className="edit-btn"
                    onClick={handlePhoneEdit}
                  >
                    <IoCreateOutline />
                  </button>
                </div>
              </div>
            )}

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoShieldCheckmarkOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.role')}</span>
                </div>
              </div>
              <span className="item-value">{user?.role}</span>
            </div>

            <div className="profile-card-item last-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoBusinessOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.company')}</span>
                </div>
              </div>
              <span className="item-value">Nexus Technologies</span>
            </div>
          </div>
        </div>


        <div className="profile-card preference-card relative overflow-hidden ring-1 ring-blue-100 shadow-sm border-blue-50/50">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
          <div className="profile-card-head border-b border-slate-100 pb-4 mb-4 relative z-10">
            <div className="profile-card-icon shadow-xs">
              <IoLinkOutline className="profile-icon text-blue-600" />
            </div>
            <div className="profile-card-text">
              <h1 className="text-slate-800 font-bold">{t('settings.publicBooking', 'Public Booking Link')}</h1>
              <h4 className="text-slate-500 text-xs mt-1">{t('settings.publicBookingDesc', 'Share this link with clients to let them book appointments.')}</h4>
            </div>
          </div>
          
          <div className="w-full px-1 relative z-10">
            <div className="bg-slate-50 rounded-xl border border-slate-200/60 p-1 flex items-center justify-between shadow-inner">
              <div className="flex-1 overflow-hidden px-3 text-slate-600 font-mono text-sm tracking-tight truncate" dir="ltr">
                {`${window.location.origin}/book/${uid?.uid}`}
              </div>
              <button 
                onClick={handleCopyLink}
                className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-blue-600 rounded-lg font-semibold transition-all border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-200 active:scale-95"
              >
                <IoCopyOutline size={16} />
                {t('common.copy', 'Copy Link')}
              </button>
            </div>
          </div>
        </div>

        <div className="profile-card preference-card">
          <div className="profile-card-head">
            <div className="profile-card-icon">
              <IoSettingsOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t('settings.systemPreferences')}</h1>
              <h4>{t('settings.manageSettings')}</h4>
            </div>
          </div>

          <div className="profile-card-list">


            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoCashOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.currency')}</span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: "USD ($)", value: "usd" },
                    { label: "EUR (€)", value: "eur" },
                    { label: "GBP (£)", value: "gbp" },
                    { label: "DZD (DA)", value: "dzd" },
                    { label: "SAR (﷼)", value: "sar" },
                    { label: "AED (د.إ)", value: "aed" },
                  ]}
                  value={user?.currency}
                  onChange={handleCurrencyChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoNotificationsOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.pushNotifications')}</span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t('common.on'), value: "on" },
                    { label: t('common.off'), value: "off" },
                  ]}
                  value={user?.notificationsEnabled ? "on" : "off"}
                  onChange={handleNotificationsChange}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Business Hours Section */}
        <div className="profile-card business-card mt-8">
          <div className="profile-card-head">
            <div className="profile-card-icon business-icon-bg">
              <IoTimeOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t('settings.workingHours')}</h1>
              <h4>{t('settings.workingHoursDesc')}</h4>
            </div>
          </div>

          <div className="profile-card-list">
            {Object.keys(workingHours).map((day) => (
              <div key={day} className="profile-card-item working-hour-item">
                <div className="item-left">
                  <span className="day-name">{t(`settings.days.${day}`)}</span>
                </div>
                <div className="item-right working-hours-controls">
                  {!workingHours[day].isClosed ? (
                    <div className="time-inputs">
                      <input
                        type="time"
                        value={workingHours[day].start}
                        onChange={(e) => handleWorkingHoursChange(day, "start", e.target.value)}
                        className="time-input"
                      />
                      <span className="time-separator">{t('common.to')}</span>
                      <input
                        type="time"
                        value={workingHours[day].end}
                        onChange={(e) => handleWorkingHoursChange(day, "end", e.target.value)}
                        className="time-input"
                      />
                    </div>
                  ) : (
                    <span className="closed-label">{t('common.closed')}</span>
                  )}
                  <button
                    className={`toggle-closed-btn ${workingHours[day].isClosed ? 'is-closed' : ''}`}
                    onClick={() => handleWorkingHoursChange(day, "isClosed", !workingHours[day].isClosed)}
                  >
                    {workingHours[day].isClosed ? t('common.open') : t('common.close')}
                  </button>
                </div>
              </div>
            ))}
            <div className="profile-card-item save-section">
              <button className="form-btn form-btn-save w-full justify-center" onClick={saveWorkingHours}>
                <IoCheckmarkOutline /> {t('settings.saveWorkingHours')}
              </button>
            </div>
          </div>
        </div>

        {/* Holidays Section */}
        <div className="profile-card holiday-card mt-8">
          <div className="profile-card-head">
            <div className="profile-card-icon holiday-icon-bg">
              <IoCalendarOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t('settings.holidays')}</h1>
              <h4>{t('settings.holidaysDesc')}</h4>
            </div>
          </div>

          <div className="profile-card-list">
            <div className="profile-card-item holiday-input-section">
              <div className="holiday-input-group">
                <input
                  type="date"
                  value={newHoliday}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setNewHoliday(e.target.value)}
                  className="form-input"
                />
                {newHoliday && (
                  <span className="hijri-preview text-xs text-blue-600 mt-1 block">
                    {t('common.hijriDate')}: {getHijriDate(newHoliday)}
                  </span>
                )}
              </div>
              <button className="add-holiday-btn" onClick={addHoliday}>
                <IoAddOutline /> {t('common.add')}
              </button>
            </div>

            <div className="holidays-list p-4 flex flex-wrap gap-2">
              {holidays.length === 0 ? (
                <p className="text-gray-400 text-sm italic">{t('settings.noHolidays')}</p>
              ) : (
                holidays.map((holiday) => (
                  <div key={holiday} className="holiday-tag">
                    <div className="holiday-tag-info">
                      <span className="holiday-date">{holiday}</span>
                      <span className="holiday-hijri">{getHijriDate(holiday)}</span>
                    </div>
                    <button className="remove-holiday-btn" onClick={() => removeHoliday(holiday)}>
                      <IoCloseOutline />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="profile-card-item save-section">
              <button className="form-btn form-btn-save w-full justify-center" onClick={saveHolidays}>
                <IoCheckmarkOutline /> {t('settings.saveHolidays')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Setttings;
