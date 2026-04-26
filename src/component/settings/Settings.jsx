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
  IoExitOutline,
} from "react-icons/io5";
import "./settings.css";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useNotificationsStore from "../../store/notificationsStore";
import useUiStore from "../../store/uiStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";
import { collection, addDoc, getDocs, query, where, deleteDoc, doc } from "firebase/firestore";
import { db } from "../../firebase";

const Settings = () => {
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
  const updateSlotInterval = useAnalyticsStore((state) => state.updateSlotInterval);
  const updateCapacity = useAnalyticsStore((state) => state.updateCapacity);
  const updateUseFixedInterval = useAnalyticsStore((state) => state.updateUseFixedInterval);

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
  const [slotInterval, setSlotInterval] = useState(user?.slotInterval || 30);
  const [capacity, setCapacity] = useState(user?.capacity || 1);
  const [useFixedInterval, setUseFixedInterval] = useState(user?.useFixedInterval ?? true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user?.workingHours) setWorkingHours(user.workingHours);
    if (user?.holidays) setHolidays(user.holidays);
    if (user?.slotInterval) setSlotInterval(user.slotInterval);
    if (user?.capacity) setCapacity(user.capacity);
    if (user?.useFixedInterval !== undefined) setUseFixedInterval(user.useFixedInterval);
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

  const handleSlotIntervalChange = async (value) => {
    const val = parseInt(value);
    setSlotInterval(val);
    if (uid?.uid) {
      await updateSlotInterval(uid.uid, val);
      showToast(t('settings.slotIntervalUpdated') || "Booking interval updated", "success");
    }
  };

  const handleCapacityChange = async (value) => {
    const val = parseInt(value);
    setCapacity(val);
    if (uid?.uid) {
      await updateCapacity(uid.uid, val);
      showToast(t('settings.capacityUpdated', 'Capacity updated'), "success");
    }
  };

  const handleUseFixedIntervalChange = async (value) => {
    const isFixed = value === "on";
    setUseFixedInterval(isFixed);
    if (uid?.uid) {
      await updateUseFixedInterval(uid.uid, isFixed);
      showToast(t('settings.intervalModeUpdated', 'Interval mode updated'), "success");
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
    setIsEditingFullName(false);
  };

  const handleSavePhone = () => {
    updateUserDataPhone(uid?.uid, editPhone);
    setIsEditingPhone(false);
  };

  const handleCancelFullName = () => {
    setIsEditingFullName(false);
  };

  const handleCancelPhone = () => {
    setIsEditingPhone(false);
  };

  const [isGenerating, setIsGenerating] = useState(false);

  const generateTestData = async () => {
    if (!uid?.uid || isGenerating) return;
    setIsGenerating(true);
    showToast("Generating Realistic Salon Data...", "info");
    
    const salonServices = [
      { 
        name: "Bridal Makeup", 
        name_ar: "مكياج عروس", 
        price: 15000, 
        duration: 120, 
        isActive: true, 
        category: "Makeup", 
        description: "Full professional bridal makeup package including lashes and contouring.",
        description_ar: "باقة مكياج احترافية كاملة للعروس تشمل الرموش والكونتور."
      },
      { 
        name: "Classic Haircut & Blowout", 
        name_ar: "قص شعر سشوار", 
        price: 2500, 
        duration: 45, 
        isActive: true, 
        category: "Hair", 
        description: "Precision haircut followed by a professional blowout for a perfect finish.",
        description_ar: "قص شعر دقيق متبوع بسشوار احترافي للحصول على لمسة نهائية مثالية."
      },
      { 
        name: "Gel Manicure", 
        name_ar: "مانيكير جل", 
        price: 3500, 
        duration: 60, 
        isActive: true, 
        category: "Nails", 
        description: "Long-lasting gel polish with professional nail shaping and cuticle care.",
        description_ar: "طلاء جل يدوم طويلاً مع تشكيل احترافي للأظافر وعناية بالبشرة المحيطة."
      },
      { 
        name: "Deep Cleansing Facial", 
        name_ar: "تنظيف بشرة عميق", 
        price: 6000, 
        duration: 90, 
        isActive: true, 
        category: "Skincare", 
        description: "Revitalizing facial treatment including extraction and hydration mask.",
        description_ar: "علاج منشط للوجه يشمل الاستخراج وقناع الترطيب."
      },
      { 
        name: "Balayage Hair Color", 
        name_ar: "صبغة بالياج", 
        price: 12000, 
        duration: 180, 
        isActive: true, 
        category: "Hair", 
        description: "Hand-painted highlights for a natural, sun-kissed look.",
        description_ar: "خصلات شعر ملونة يدوياً لمظهر طبيعي جذاب."
      }
    ];

    try {
      // 1. Add Services
      const serviceIds = [];
      for (const s of salonServices) {
        const sDoc = await addDoc(collection(db, "services"), {
          ...s,
          uid: uid.uid,
          createdAt: new Date().toISOString(),
          totalBookingCount: Math.floor(Math.random() * 30),
          totalBookingPrice: Math.floor(Math.random() * 100000)
        });
        serviceIds.push({ id: sDoc.id, ...s });
      }

      // 2. Add 20 Unique Clients
      const clientNames = [
        "Amira Mansour", "Lina Benali", "Sara Ahmed", "Fatima Zohra", "Meriem Kaci", 
        "Zineb Touati", "Karima Brahimi", "Hiba Nour", "Yasmine Sediki", "Nour El Houda",
        "Salima Belkacem", "Rania Amara", "Dounia Batma", "Siham Jaber", "Kenza Farah",
        "Warda Jazairia", "Ines Abdelli", "Malika Oufkir", "Nadia Taleb", "Souad Massi"
      ];
      const phones = ["0550123456", "0661987654", "0770456123", "0540112233", "0699887766", "0555998877", "0666112233", "0777445566"];
      
      const clientIds = [];
      const now = new Date();
      const lastMonthDate = new Date();
      lastMonthDate.setMonth(now.getMonth() - 1);

      for (let i = 0; i < 20; i++) {
        // Distribute clients: 10 last month, 10 this month
        const isLastMonth = i < 10;
        const joinedDate = isLastMonth ? lastMonthDate : now;
        const joinedAt = new Date(joinedDate.getTime() - Math.floor(Math.random() * 20) * 24 * 3600000).toISOString();

        const cDoc = await addDoc(collection(db, "clients"), {
          uid: uid.uid,
          name: clientNames[i],
          number: phones[i % phones.length],
          joinedAt: joinedAt,
          lastVisit: joinedAt,
          totalSpent: 0,
          appointments: [],
          addedBy: "System Test",
          email: `${clientNames[i].replace(" ", ".").toLowerCase()}@example.com`,
          isTestData: true // Marker for cleanup
        });
        clientIds.push({ id: cDoc.id, name: clientNames[i], number: phones[i % phones.length] });
      }

      // 3. Add 60 Appointments (30 last month, 30 this month)
      const statuses = ["confirmed", "pending", "cancelled"];
      
      for (let i = 0; i < 60; i++) {
        const service = serviceIds[i % serviceIds.length];
        const randomStatus = statuses[i % 3];
        const client = clientIds[i % clientIds.length];
        
        const isLastMonth = i < 30;
        const targetDate = isLastMonth ? lastMonthDate : now;
        const appointmentDate = new Date(targetDate.getTime() - Math.floor(Math.random() * 25) * 24 * 3600000);
        
        await addDoc(collection(db, "appoinetments"), {
          uid: uid.uid,
          name: client.name,
          number: client.number,
          service: service.name.toLowerCase(),
          service_ar: service.name_ar,
          serviceId: service.id,
          price: service.price,
          status: randomStatus,
          date: appointmentDate.toISOString().split('T')[0],
          time: `${Math.floor(Math.random() * 8) + 9}:00`,
          createdAt: appointmentDate.toISOString(),
          wasConfirmed: randomStatus === "confirmed",
          isTestData: true
        });
      }
      
      showToast("Generated 20 clients and 60 appointments across 2 months!", "success");
    } catch (err) {
      console.error(err);
      showToast("Generation failed", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const clearTestData = async () => {
    if (!uid?.uid) return;
    showConfirm({
      title: i18n.language === 'ar' ? "تنظيف بيانات التجربة" : "Clean Test Data",
      text: i18n.language === 'ar' ? "هل أنت متأكد من حذف المواعيد والخدمات التي تم توليدها للتجربة؟" : "Are you sure you want to delete the generated test appointments and services?",
      onConfirm: async () => {
        showToast("Cleaning up data...", "info");
        try {
          // 1. Delete Test Appointments
          const appQuery = query(collection(db, "appoinetments"), where("uid", "==", uid.uid));
          const appSnap = await getDocs(appQuery);
          for (const d of appSnap.docs) {
            const data = d.data();
            if (data.isTestData || data.serviceId) {
              await deleteDoc(doc(db, "appoinetments", d.id));
            }
          }

          // 2. Delete Test Clients
          const clientQuery = query(collection(db, "clients"), where("uid", "==", uid.uid));
          const clientSnap = await getDocs(clientQuery);
          for (const d of clientSnap.docs) {
            const data = d.data();
            if (data.isTestData || data.addedBy === "System Test") {
              await deleteDoc(doc(db, "clients", d.id));
            }
          }

          // 3. Delete Test Services
          const serviceQuery = query(collection(db, "services"), where("uid", "==", uid.uid));
          const serviceSnap = await getDocs(serviceQuery);
          for (const d of serviceSnap.docs) {
            await deleteDoc(doc(db, "services", d.id));
          }

          showToast("Data cleaned successfully!", "success");
        } catch (err) {
          console.error(err);
          showToast("Cleanup failed", "error");
        }
      }
    });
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
            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoTimeOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.useFixedInterval', 'Enable Fixed Booking Interval')}</span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t('common.on'), value: "on" },
                    { label: t('common.off'), value: "off" },
                  ]}
                  value={useFixedInterval ? "on" : "off"}
                  onChange={handleUseFixedIntervalChange}
                />
              </div>
            </div>

            {useFixedInterval && (
              <div className="profile-card-item">
                <div className="item-left">
                  <div className="item-icon">
                    <IoTimeOutline />
                  </div>
                  <div className="item-text">
                    <span className="item-label">{t('settings.bookingInterval', 'Booking Interval')}</span>
                  </div>
                </div>
                <div className="item-right">
                  <ProSelect
                    options={[
                      { label: `5 ${t('common.minutes')}`, value: 5 },
                      { label: `10 ${t('common.minutes')}`, value: 10 },
                      { label: `15 ${t('common.minutes')}`, value: 15 },
                      { label: `30 ${t('common.minutes')}`, value: 30 },
                      { label: `45 ${t('common.minutes')}`, value: 45 },
                      { label: `60 ${t('common.minutes')}`, value: 60 },
                      { label: `90 ${t('common.minutes')}`, value: 90 },
                      { label: `120 ${t('common.minutes')}`, value: 120 },
                    ]}
                    value={slotInterval}
                    onChange={handleSlotIntervalChange}
                  />
                </div>
              </div>
            )}

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoBusinessOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t('settings.capacity', 'Max Concurrent Bookings (Capacity)')}</span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: "1", value: 1 },
                    { label: "2", value: 2 },
                    { label: "3", value: 3 },
                    { label: "4", value: 4 },
                    { label: "5", value: 5 },
                    { label: "10", value: 10 },
                  ]}
                  value={capacity}
                  onChange={handleCapacityChange}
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

        {/* Technical Support Section */}
        <div className="profile-card mt-8 ring-1 ring-blue-50 shadow-md">
          <div className="profile-card-head border-b border-slate-50 pb-4">
            <div className="profile-card-icon bg-blue-50 text-blue-600 shadow-sm">
              <IoSettingsOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1 className="text-slate-800 font-bold">{t('settings.supportTitle', 'Technical Support')}</h1>
              <h4 className="text-slate-500 text-xs mt-1">{t('settings.supportDesc', 'Have a question or facing an issue? Reach out to our team.')}</h4>
            </div>
          </div>

          <div className="profile-card-list p-4 flex flex-col gap-3">
            <button 
              onClick={generateTestData}
              disabled={isGenerating}
              className={`w-full p-4 border rounded-2xl transition-all font-bold flex items-center justify-center gap-2 shadow-sm ${isGenerating ? 'bg-slate-50 text-slate-400 border-slate-200' : 'bg-purple-50 hover:bg-purple-100 border-purple-100 text-purple-700'}`}
            >
              {isGenerating ? <div className="spinner-small" /> : "🧪"}
              {i18n.language === 'ar' ? (isGenerating ? "جاري التوليد..." : "توليد بيانات تجربة واقعية (60 موعد)") : (isGenerating ? "Generating..." : "Generate Realistic Test Data (60 Items)")}
            </button>
            
            <button 
              onClick={clearTestData}
              className="w-full p-3 bg-rose-50 hover:bg-rose-100 border border-rose-100 rounded-xl transition-all font-bold text-rose-700 flex items-center justify-center gap-2 text-sm"
            >
              🗑️ {i18n.language === 'ar' ? "حذف بيانات التجربة وتنظيف الحساب" : "Clean Test Data & Reset Account"}
            </button>
            {/* WhatsApp Support */}
            <a
              href="https://wa.me/213671704995"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 p-4 bg-emerald-50/50 hover:bg-emerald-50 border border-emerald-100 rounded-2xl transition-all group no-underline"
            >
              <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                <IoCallOutline size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-0.5">{t('settings.whatsapp', 'WhatsApp Support')}</p>
                <p className="text-sm font-semibold text-slate-700">+213 671 704 995</p>
              </div>
            </a>

            {/* Email Support */}
            <a
              href="mailto:nexustec.xyz@gmail.com"
              className="flex items-center gap-4 p-4 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 rounded-2xl transition-all group no-underline"
            >
              <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                <IoMailOutline size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-0.5">{t('settings.emailSupport', 'Email Support')}</p>
                <p className="text-sm font-semibold text-slate-700">nexustec.xyz@gmail.com</p>
              </div>
            </a>
          </div>
        </div>

        {/* Cancel / Suspend Account */}
        <div className="profile-card mt-8" style={{ borderColor: '#fecaca' }}>
          <div className="profile-card-head">
            <div className="profile-card-icon" style={{ background: '#fee2e2', color: '#dc2626', boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)' }}>
              <IoExitOutline className="profile-icon" style={{ color: '#dc2626' }} />
            </div>
            <div className="profile-card-text">
              <h1 style={{ color: '#dc2626' }}>{t('settings.cancelTitle', 'Cancel or Suspend Account')}</h1>
              <h4>{t('settings.cancelDesc', 'Need to pause or cancel your subscription? Contact us.')}</h4>
            </div>
          </div>
          <div className="profile-card-list">
            <div className="profile-card-item" style={{ borderBottom: 'none' }}>
              <a
                href={`https://wa.me/213671704995?text=${encodeURIComponent(i18n.language === 'ar' ? 'مرحباً، أريد تعليق حسابي أو إلغاء الاشتراك في Nexus. شكراً!' : 'Hello, I would like to suspend my account or cancel my Nexus subscription. Thank you!')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="form-btn form-btn-cancel w-full justify-center no-underline"
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', borderRadius: '12px', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', fontWeight: 700, cursor: 'pointer', textDecoration: 'none', transition: 'all 0.2s' }}
              >
                <IoExitOutline size={18} />
                {t('settings.cancelBtn', 'Cancel or Suspend Subscription')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
