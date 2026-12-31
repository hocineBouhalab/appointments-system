import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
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
  IoTrashOutline,
  IoLinkOutline,
  IoCopyOutline,
  IoExitOutline,
  IoCameraOutline,
  IoImageOutline,
  IoPeopleOutline,
  IoShareSocialOutline,
  IoLogoWhatsapp,
  IoLogoInstagram,
  IoLogoTiktok,
} from "react-icons/io5";
import "./settings.css";
import { APP_CONFIG } from "../../config";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useNotificationsStore from "../../store/notificationsStore";
import useUiStore from "../../store/uiStore";
import ProSelect from "../ui/ProSelect";
import AdvertisementBanner from "../booking/AdvertisementBanner";
import { advertisementService } from "../../services/advertisementService";
import { useTranslation } from "react-i18next";
import { accountResetService } from "../../services/accountResetService";
import { publicClientMigration } from "../../services/publicClientMigration";
import SettingsNavigation from "./SettingsNavigation";
import SettingsProfileSection from "./SettingsProfileSection";
import BookingLinkSection from "./BookingLinkSection";
import SettingsPreferencesSection from "./SettingsPreferencesSection";
import {
  HolidaysSection,
  WorkingHoursSection,
} from "./SettingsScheduleSections";
import SettingsAccountSections from "./SettingsAccountSections";
import StaffAccounts from "./StaffAccounts";

const Settings = () => {
  const { t, i18n } = useTranslation();
  const isAR = i18n.language?.startsWith("ar");
  const [activeGroup, setActiveGroup] = useState("profile-booking");
  const { showToast } = useUiStore();
  const userInfo = useAuthStore((state) => state.user);
  const businessUid = userInfo?.businessUid || userInfo?.businessId || "";
  const user = useAnalyticsStore((state) => state.userData[0]);
  const bookingIdentifier = user?.slug || businessUid;

  const settingsNavigationItems = [
    {
      id: "profile-booking",
      label: t(
        "settings.navigation.profileBooking",
        isAR ? "الملف والحجز" : "Profile & booking",
      ),
      description: isAR
        ? "هوية النشاط ورابط الحجز العام"
        : "Business identity and public booking link",
    },
    {
      id: "booking-experience",
      label: t(
        "settings.navigation.bookingExperience",
        isAR ? "تجربة الحجز" : "Booking experience",
      ),
      description: isAR
        ? "ما تراه العميلة أثناء الحجز"
        : "What clients see while booking",
    },
    {
      id: "schedule",
      label: t(
        "settings.navigation.schedule",
        isAR ? "المواعيد" : "Schedule",
      ),
      description: isAR
        ? "ساعات العمل والعطلات والفواصل"
        : "Working hours, breaks and holidays",
    },
    {
      id: "account-support",
      label: t(
        "settings.navigation.accountSupport",
        isAR ? "الحساب والدعم" : "Account & support",
      ),
      description: isAR
        ? "تفضيلات الحساب والمساعدة والتصدير"
        : "Preferences, help and data export",
    },
    {
      id: "staff-accounts",
      label: t(
        "settings.navigation.staffAccounts",
        isAR ? "حسابات الموظفين" : "Staff accounts",
      ),
      description: isAR
        ? "إنشاء وإدارة حسابات موظفة الاستقبال"
        : "Create and manage receptionist accounts",
    },
  ];
  const handleSettingsGroupSelect = (groupId) => {
    setActiveGroup(groupId);
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    window.scrollTo({ top: 0, behavior });
  };

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const [isEditingBrandDescription, setIsEditingBrandDescription] =
    useState(false);
  const [editBusinessName, setEditBusinessName] = useState(user?.name || "");
  const [editPhone, setEditPhone] = useState(
    user?.phone || userInfo?.phone || "",
  );
  const [editGoogleMapsUrl, setEditGoogleMapsUrl] = useState(
    user?.googleMapsUrl || "",
  );
  const [editBusinessAddress, setEditBusinessAddress] = useState(
    user?.address || "",
  );
  const [editBrandDescription, setEditBrandDescription] = useState(
    user?.brandDescription || "",
  );
  const [pendingProfilePhoto, setPendingProfilePhoto] = useState(null);
  const [isProfilePhotoRemoved, setIsProfilePhotoRemoved] = useState(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const photoPreview = isProfilePhotoRemoved
    ? null
    : pendingProfilePhoto || user?.photoURL || null;
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const coverFileInputRef = useRef(null);

  const updateUserDataPhoto = useAnalyticsStore(
    (state) => state.updateUserDataPhoto,
  );
  const updateUserCoverImage = useAnalyticsStore(
    (state) => state.updateUserCoverImage,
  );
  const updateUserBrandDescription = useAnalyticsStore(
    (state) => state.updateUserBrandDescription,
  );
  const updateUserDataCurrency = useAnalyticsStore(
    (state) => state.updateUserDataCurrency,
  );
  const updateUserDataPhoneCountry = useAnalyticsStore(
    (state) => state.updateUserDataPhoneCountry,
  );
  const updateUserDataNotifications = useAnalyticsStore(
    (state) => state.updateUserDataNotifications,
  );
  const updateWorkingHours = useAnalyticsStore(
    (state) => state.updateWorkingHours,
  );
  const updateHolidays = useAnalyticsStore((state) => state.updateHolidays);
  const updateSlotInterval = useAnalyticsStore(
    (state) => state.updateSlotInterval,
  );
  const updateUseFixedInterval = useAnalyticsStore(
    (state) => state.updateUseFixedInterval,
  );
  const updateUse12HourFormat = useAnalyticsStore(
    (state) => state.updateUse12HourFormat,
  );
  const updateUseWorkerFilter = useAnalyticsStore(
    (state) => state.updateUseWorkerFilter,
  );
  const updatePromoCodeEnabled = useAnalyticsStore(
    (state) => state.updatePromoCodeEnabled,
  );
  const updateUserSocialMedia = useAnalyticsStore(
    (state) => state.updateUserSocialMedia,
  );
  const updateWhatsAppTemplates = useAnalyticsStore(
    (state) => state.updateWhatsAppTemplates,
  );

  const closeNotificationPanel = useNotificationsStore(
    (state) => state.closeNotificationPanel,
  );
  const clearNotification = useNotificationsStore(
    (state) => state.clearNotification,
  );

  // --- Profile Photo Handlers ---
  const compressImage = (file, maxWidth = 256, quality = 0.7) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/webp", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast(
        t("settings.invalidImage", "Please select a valid image file."),
        "error",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast(
        t("settings.imageTooLarge", "Image must be less than 5MB."),
        "error",
      );
      return;
    }
    setIsProcessingPhoto(true);
    try {
      const base64 = await compressImage(file);
      setPendingProfilePhoto(base64);
      setIsProfilePhotoRemoved(false);
    } catch {
      showToast(t("settings.photoError", "Failed to prepare photo."), "error");
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    if (pendingProfilePhoto) {
      setPendingProfilePhoto(null);
      setIsProfilePhotoRemoved(false);
      return;
    }
    setIsProfilePhotoRemoved(true);
  };

  const handleCoverUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast(
        t("settings.invalidImage", "Please select a valid image file."),
        "error",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast(
        t("settings.imageTooLarge", "Image must be less than 5MB."),
        "error",
      );
      return;
    }
    setIsUploadingCover(true);
    try {
      const base64 = await compressImage(file, 1200, 0.8);
      if (!(await updateUserCoverImage(businessUid, base64))) return;
      showToast(t("settings.coverUpdated", "Cover image updated!"), "success");
    } catch {
      showToast(t("settings.coverError", "Failed to upload cover."), "error");
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleRemoveCover = async () => {
    setIsUploadingCover(true);
    try {
      if (!(await updateUserCoverImage(businessUid, ""))) return;
      showToast(t("settings.coverRemoved", "Cover image removed."), "success");
    } catch {
      showToast(t("settings.coverError", "Failed to remove cover."), "error");
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePhotoUpload(file);
  };

  const normalizeWorkingHoursConfig = (config) => {
    if (!config || typeof config !== "object") return config;

    const normalized = { ...config };
    if (normalized.isOpen === undefined && normalized.isClosed !== undefined) {
      normalized.isOpen = !normalized.isClosed;
    }
    if (normalized.isClosed === undefined && normalized.isOpen !== undefined) {
      normalized.isClosed = !normalized.isOpen;
    }
    if (normalized.isOpen === undefined) normalized.isOpen = true;
    return normalized;
  };

  const getDefaultWorkingHours = () => ({
    Monday: {
      start: "09:00",
      end: "17:00",
      isOpen: true,
      isClosed: false,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Tuesday: {
      start: "09:00",
      end: "17:00",
      isOpen: true,
      isClosed: false,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Wednesday: {
      start: "09:00",
      end: "17:00",
      isOpen: true,
      isClosed: false,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Thursday: {
      start: "09:00",
      end: "17:00",
      isOpen: true,
      isClosed: false,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Friday: {
      start: "09:00",
      end: "17:00",
      isOpen: true,
      isClosed: false,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Saturday: {
      start: "09:00",
      end: "17:00",
      isOpen: false,
      isClosed: true,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
    Sunday: {
      start: "09:00",
      end: "17:00",
      isOpen: false,
      isClosed: true,
      hasBreak: false,
      breakStart: "12:00",
      breakEnd: "13:00",
    },
  });

  const [workingHours, setWorkingHours] = useState(() => {
    const fallback = getDefaultWorkingHours();
    if (!user?.workingHours) return fallback;

    return Object.fromEntries(
      Object.entries(user.workingHours).map(([day, config]) => [
        day,
        normalizeWorkingHoursConfig(config || fallback[day]),
      ]),
    );
  });

  const [holidays, setHolidays] = useState(user?.holidays || []);
  const [newHoliday, setNewHoliday] = useState("");
  const [slotInterval, setSlotInterval] = useState(user?.slotInterval || 30);
  const [useFixedInterval, setUseFixedInterval] = useState(
    user?.useFixedInterval ?? true,
  );
  const [use12HourFormat, setUse12HourFormat] = useState(
    user?.use12HourFormat ?? false,
  );
  const [useWorkerFilter, setUseWorkerFilter] = useState(
    user?.useWorkerFilter ?? false,
  );
  const [promoCodeEnabled, setPromoCodeEnabled] = useState(
    user?.promoCodeEnabled ?? true,
  );
  const [isResettingTrialData, setIsResettingTrialData] = useState(false);
  const [isMigratingClients, setIsMigratingClients] = useState(false);

  const [socialMedia, setSocialMedia] = useState(
    user?.socialMedia || {
      enabled: false,
      whatsapp: { enabled: true, value: "" },
      instagram: { enabled: true, value: "" },
      tiktok: { enabled: true, value: "" },
    },
  );

  const [whatsappTemplates, setWhatsappTemplates] = useState(
    user?.whatsappTemplates || {
      confirmed: "",
      cancelled: "",
      pending: "",
    },
  );
  // Initialize with true (enabled), will load saved state from user data
  const [showWhatsappTemplates, setShowWhatsappTemplates] = useState(true);

  useEffect(() => {
    if (user?.workingHours) {
      setWorkingHours(
        Object.fromEntries(
          Object.entries(user.workingHours).map(([day, config]) => [
            day,
            normalizeWorkingHoursConfig(
              config || getDefaultWorkingHours()[day],
            ),
          ]),
        ),
      );
    }
    if (user?.holidays) setHolidays(user.holidays);
    if (user?.slotInterval) setSlotInterval(user.slotInterval);
    if (user?.useFixedInterval !== undefined)
      setUseFixedInterval(user.useFixedInterval);
    if (user?.use12HourFormat !== undefined)
      setUse12HourFormat(user.use12HourFormat);
    if (user?.useWorkerFilter !== undefined)
      setUseWorkerFilter(user.useWorkerFilter);
    if (user?.promoCodeEnabled !== undefined)
      setPromoCodeEnabled(user.promoCodeEnabled);
    if (user?.socialMedia) setSocialMedia(user.socialMedia);
    if (user?.whatsappTemplates) setWhatsappTemplates(user.whatsappTemplates);
    // Load showWhatsappTemplates from socialMedia or whatsappTemplates - explicit boolean check
    if (user?.socialMedia?.showWhatsappTemplates === false || user?.whatsappTemplates?.enabled === false) {
      setShowWhatsappTemplates(false);
    } else if (user?.socialMedia?.showWhatsappTemplates === true || user?.whatsappTemplates?.enabled === true) {
      setShowWhatsappTemplates(true);
    }
  }, [user, userInfo]);

  useEffect(() => {
    if (user?.name !== undefined) setEditBusinessName(user.name || "");
  }, [user?.name]);

  useEffect(() => {
    if (user?.phone || userInfo?.phone)
      setEditPhone(user?.phone || userInfo?.phone || "");
  }, [user?.phone, userInfo?.phone]);

  useEffect(() => {
    if (user?.brandDescription !== undefined)
      setEditBrandDescription(user.brandDescription);
  }, [user?.brandDescription]);

  useEffect(() => {
    setEditGoogleMapsUrl(user?.googleMapsUrl || "");
  }, [user?.googleMapsUrl]);

  useEffect(() => {
    setEditBusinessAddress(user?.address || "");
  }, [user?.address]);

  const handleWorkingHoursChange = (day, field, value) => {
    setWorkingHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value },
    }));
  };

  const saveWorkingHours = async () => {
    const normalizedWorkingHours = Object.fromEntries(
      Object.entries(workingHours).map(([day, config]) => {
        const next = { ...config };
        const isOpen = next.isOpen ?? !next.isClosed;
        next.isOpen = isOpen;
        next.isClosed = !isOpen;
        return [day, next];
      }),
    );

    const invalidDay = Object.entries(normalizedWorkingHours).find(
      ([, config]) => {
        if (config.isOpen === false) return false;
        if (!config.start || !config.end) return true;

        const [startH, startM] = config.start.split(":").map(Number);
        const [endH, endM] = config.end.split(":").map(Number);

        const startDate = new Date();
        startDate.setHours(startH, startM, 0, 0);

        const endDate = new Date();
        endDate.setHours(endH, endM, 0, 0);

        // If end time is before or equal to start time, we assume it crosses midnight
        if (endDate <= startDate) {
          endDate.setDate(endDate.getDate() + 1);
        }

        // If start and end are exactly the same
        if (config.start === config.end) return true;

        // Break validation
        if (config.hasBreak) {
          if (!config.breakStart || !config.breakEnd) return true;

          const [bStartH, bStartM] = config.breakStart.split(":").map(Number);
          const [bEndH, bEndM] = config.breakEnd.split(":").map(Number);

          const bStartDate = new Date(startDate);
          bStartDate.setHours(bStartH, bStartM, 0, 0);

          // If break start is numerically less than shift start, it might be past midnight
          if (bStartDate < startDate) {
            bStartDate.setDate(bStartDate.getDate() + 1);
          }

          const bEndDate = new Date(startDate);
          bEndDate.setHours(bEndH, bEndM, 0, 0);

          // If break end is numerically less than or equal to break start, it crosses midnight
          if (bEndDate <= bStartDate) {
            bEndDate.setDate(bEndDate.getDate() + 1);
          }

          // Break start must be before break end
          if (bStartDate >= bEndDate) return true;

          // Break must be strictly within the shift
          if (bStartDate < startDate) return true;
          if (bEndDate > endDate) return true;
        }

        return false;
      },
    );

    if (invalidDay) {
      showToast(
        t("settings.invalidHoursText") || "Invalid hours format",
        "error",
      );
      return;
    }

    if (businessUid) {
      try {
        await updateWorkingHours(businessUid, normalizedWorkingHours);
      } catch (error) {
        console.error("Failed to save business working hours:", error);
        showToast(
          i18n.language?.startsWith("ar")
            ? "تعذر حفظ ساعات العمل. تحقق من الاتصال ثم أعد المحاولة."
            : "Could not save working hours. Check your connection and try again.",
          "error",
        );
        return;
      }

      setWorkingHours(normalizedWorkingHours);
      showToast(
        t("settings.hoursUpdated") || "Hours updated successfully",
        "success",
      );
    }
  };

  const addHoliday = () => {
    if (!newHoliday) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selected = new Date(`${newHoliday}T00:00:00`);
    selected.setHours(0, 0, 0, 0);

    if (selected < today) {
      showToast(t("settings.pastDateText") || "Cannot add past date", "error");
      return;
    }

    if (holidays.includes(newHoliday)) {
      showToast(
        t("settings.alreadyAddedText") || "Date already included",
        "info",
      );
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
    if (businessUid) {
      await updateHolidays(businessUid, holidays);
      showToast(
        t("settings.holidaysUpdated") || "Holidays updated successfully",
        "success",
      );
    }
  };

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const locale = i18n.language === "ar" ? "ar-SA" : "en-US";
    return new Intl.DateTimeFormat(locale, {
      calendar: "islamic-umalqura",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  };

  const handleSocialMediaToggle = async (platform, value) => {
    const updated = { ...socialMedia };
    if (platform === "enabled") {
      updated.enabled = value === "on";
    } else {
      updated[platform] = { ...updated[platform], enabled: value === "on" };
    }
    setSocialMedia(updated);
    if (businessUid) {
      await updateUserSocialMedia(businessUid, updated);
      showToast(
        t("settings.socialMediaSaved", "Social media updated successfully"),
        "success",
      );
    }
  };

  const handleSocialMediaValueChange = (platform, value) => {
    setSocialMedia((prev) => ({
      ...prev,
      [platform]: { ...prev[platform], value },
    }));
  };

  const handleSocialMediaBlur = async () => {
    if (businessUid) {
      await updateUserSocialMedia(businessUid, socialMedia);
      showToast(
        t("settings.socialMediaSaved", "Social media updated successfully"),
        "success",
      );
    }
  };

  const handleWhatsAppTemplateChange = (status, value) => {
    setWhatsappTemplates((prev) => ({
      ...prev,
      [status]: value,
    }));
  };

  const handleWhatsAppTemplateBlur = async () => {
    if (businessUid) {
      await updateWhatsAppTemplates(businessUid, whatsappTemplates);
      showToast(
        t("settings.templatesSaved", "Message templates saved successfully"),
        "success",
      );
    }
  };

  const handleToggleWhatsappTemplates = async (value) => {
    setShowWhatsappTemplates(value);
    if (businessUid) {
      try {
        // Ensure socialMedia object has all required fields
        const updated = {
          enabled: socialMedia?.enabled || false,
          whatsapp: socialMedia?.whatsapp || { enabled: true, value: "" },
          instagram: socialMedia?.instagram || { enabled: true, value: "" },
          tiktok: socialMedia?.tiktok || { enabled: true, value: "" },
          showWhatsappTemplates: value,
        };
        await updateUserSocialMedia(businessUid, updated);
        setSocialMedia(updated);
        // Also persist enabled state to whatsappTemplates for consistency
        await updateWhatsAppTemplates(businessUid, {
          ...(whatsappTemplates || {}),
          enabled: value,
        });
        showToast(
          t("settings.updated", "Settings updated successfully"),
          "success",
        );
      } catch (err) {
        console.error("Failed to update", err);
        showToast(t("settings.error", "Failed to update settings"), "error");
      }
    }
  };

  // Advertisement state
  const [advertisement, setAdvertisement] = useState({
    isEnabled: false,
    text: "",
    backgroundColor: "#111827",
    textColor: "#FFFFFF",
    speed: "very_slow",
    fontSize: 18,
  });
  const [isSavingAd, setIsSavingAd] = useState(false);

  useEffect(() => {
    if (!businessUid) return;
    let mounted = true;
    (async () => {
      try {
        const ad = await advertisementService.getAdvertisement(businessUid);
        if (mounted && ad) setAdvertisement((prev) => ({ ...prev, ...ad }));
      } catch (error) {
        console.error("Failed to fetch advertisement settings:", error);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [businessUid]);

  const handleAdvertisementChange = async (field, value) => {
    const updated = { ...advertisement, [field]: value };
    setAdvertisement(updated);

    // Auto-save isEnabled toggle
    if (field === "isEnabled" && businessUid) {
      try {
        const payload = {
          ...updated,
          backgroundColor: "#111827",
          textColor: "#FFFFFF",
        };
        await advertisementService.saveAdvertisement(businessUid, payload);
        showToast(
          t("settings.updated", "Settings updated successfully"),
          "success",
        );
      } catch (err) {
        console.error("Failed to save advertisement", err);
        showToast(
          t("settings.adSaveError", "Failed to save advertisement"),
          "error",
        );
      }
    }
  };

  const handleSaveAdvertisement = async () => {
    if (!businessUid) return;
    if (advertisement.isEnabled && !advertisement.text.trim()) {
      showToast(
        t("settings.adEmptyText", "Please enter advertisement text"),
        "error",
      );
      return;
    }
    setIsSavingAd(true);
    try {
      const payload = {
        ...advertisement,
        backgroundColor: "#111827",
        textColor: "#FFFFFF",
      };
      await advertisementService.saveAdvertisement(businessUid, payload);
      showToast(
        t("settings.adSaved", "Advertisement saved successfully"),
        "success",
      );
    } catch (err) {
      console.error("Failed saving ad", err);
      showToast(
        t("settings.adSaveError", "Failed to save advertisement"),
        "error",
      );
    } finally {
      setIsSavingAd(false);
    }
  };

  const handleCurrencyChange = async (value) => {
    if (businessUid) {
      await updateUserDataCurrency(businessUid, value);
    }
  };

  const handlePhoneCountryChange = async (value) => {
    if (businessUid) {
      await updateUserDataPhoneCountry(businessUid, value);
      showToast(
        t("settings.countryUpdated", "Salon country updated"),
        "success",
      );
    }
  };

  const handleNotificationsChange = async (value) => {
    const notificationsValue = value === "on";
    if (!notificationsValue) {
      closeNotificationPanel();
    }
    if (businessUid) {
      await updateUserDataNotifications(businessUid, notificationsValue);
    }
  };

  const handleSlotIntervalChange = async (value) => {
    const val = parseInt(value);
    setSlotInterval(val);
    if (businessUid) {
      await updateSlotInterval(businessUid, val);
      showToast(
        t("settings.slotIntervalUpdated") || "Booking interval updated",
        "success",
      );
    }
  };

  const handleUseFixedIntervalChange = async (value) => {
    const isFixed = value === "on";
    setUseFixedInterval(isFixed);
    if (businessUid) {
      await updateUseFixedInterval(businessUid, isFixed);
      showToast(
        t("settings.intervalModeUpdated", "Interval mode updated"),
        "success",
      );
    }
  };

  const handleUse12HourFormatChange = async (value) => {
    const use12H = value === "on";
    setUse12HourFormat(use12H);
    if (businessUid) {
      await updateUse12HourFormat(businessUid, use12H);
      showToast(
        t("settings.timeFormatUpdated", "Time format updated"),
        "success",
      );
    }
  };

  const handleUseWorkerFilterChange = async (value) => {
    const useWorkers = value === "on";
    setUseWorkerFilter(useWorkers);
    if (businessUid) {
      await updateUseWorkerFilter(businessUid, useWorkers);
      showToast(
        useWorkers
          ? t(
            "settings.workerFilterEnabled",
            "Worker availability filter enabled",
          )
          : t(
            "settings.workerFilterDisabled",
            "Worker availability filter disabled",
          ),
        "success",
      );
    }
  };

  const handlePromoCodeEnabledChange = async (value) => {
    const enabled = value === "on";
    const previous = promoCodeEnabled;
    setPromoCodeEnabled(enabled);
    if (businessUid) {
      const saved = await updatePromoCodeEnabled(businessUid, enabled);
      if (!saved) {
        setPromoCodeEnabled(previous);
        return;
      }
      showToast(
        enabled
          ? t(
              "settings.promoCodeEnabledMsg",
              "Promo code field enabled on booking page",
            )
          : t(
              "settings.promoCodeDisabledMsg",
              "Promo code field disabled on booking page",
            ),
        "success",
      );
    }
  };

  const updateBusinessName = useAnalyticsStore(
    (state) => state.updateBusinessName,
  );
  const updateBusinessGoogleMapsUrl = useAnalyticsStore(
    (state) => state.updateBusinessGoogleMapsUrl,
  );
  const updateBusinessAddress = useAnalyticsStore(
    (state) => state.updateBusinessAddress,
  );
  const updateUserDataPhone = useAnalyticsStore(
    (state) => state.updateUserDataPhone,
  );

  const handleCopyLink = () => {
    const bookingUrl = `${window.location.origin}/book/${bookingIdentifier}`;
    navigator.clipboard.writeText(bookingUrl);
    showToast(
      t("settings.linkCopied", "Booking link copied to clipboard."),
      "success",
    );
  };

  const handleSaveProfile = async () => {
    const name = editBusinessName.trim();
    if (!name) {
      showToast(t("settings.salonNameRequired", "Salon name is required."), "error");
      return;
    }

    if (!businessUid) {
      showToast(t("settings.businessRequired", "Business account is required."), "error");
      return;
    }

    const shouldSaveName = name !== (user?.name || "");
    const shouldSaveDescription =
      editBrandDescription !== (user?.brandDescription || "");
    const shouldSavePhone =
      editPhone.trim() !== (user?.phone || userInfo?.phone || "");
    const shouldSaveGoogleMaps =
      editGoogleMapsUrl.trim() !== (user?.googleMapsUrl || "");
    const shouldSaveAddress =
      editBusinessAddress.trim() !== (user?.address || "");
    const shouldSavePhoto =
      pendingProfilePhoto !== null || isProfilePhotoRemoved;

    if (
      !shouldSaveName &&
      !shouldSaveDescription &&
      !shouldSavePhone &&
      !shouldSaveGoogleMaps &&
      !shouldSaveAddress &&
      !shouldSavePhoto
    ) {
      return;
    }

    setIsSavingProfile(true);
    try {
      if (shouldSaveName && !(await updateBusinessName(businessUid, name))) {
        return;
      }

      if (
        shouldSaveDescription &&
        !(await updateUserBrandDescription(businessUid, editBrandDescription))
      ) {
        return;
      }

      if (
        shouldSavePhone &&
        !(await updateUserDataPhone(businessUid, editPhone.trim()))
      ) {
        return;
      }

      if (
        shouldSaveGoogleMaps &&
        !(await updateBusinessGoogleMapsUrl(
          businessUid,
          editGoogleMapsUrl.trim(),
        ))
      ) {
        return;
      }

      if (
        shouldSaveAddress &&
        !(await updateBusinessAddress(
          businessUid,
          editBusinessAddress.trim(),
        ))
      ) {
        return;
      }

      if (
        shouldSavePhoto &&
        !(await updateUserDataPhoto(
          businessUid,
          isProfilePhotoRemoved ? "" : pendingProfilePhoto,
        ))
      ) {
        return;
      }

      setPendingProfilePhoto(null);
      setIsProfilePhotoRemoved(false);
      showToast(t("settings.profileUpdated", "Profile updated successfully."), "success");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveBrandDescription = async () => {
    if (!businessUid) {
      showToast(t("settings.businessRequired", "Business account is required."), "error");
      return;
    }

    const saved = await updateUserBrandDescription(
      businessUid,
      editBrandDescription,
    );
    if (saved) {
      setIsEditingBrandDescription(false);
      showToast(t("settings.profileUpdated", "Profile updated successfully."), "success");
    }
  };

  const handleResetTrialAccount = async () => {
    if (!businessUid || isResettingTrialData) return;

    const firstConfirm = window.confirm(
      t(
        "settings.resetTrialConfirm",
        "This will permanently delete all appointments, public booking slots, and clients created during the trial, while keeping your services, workers, loyalty program, and settings. Do you want to continue?",
      ),
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      t(
        "settings.resetTrialFinalConfirm",
        "Final confirmation: reset this account now? This action cannot be undone.",
      ),
    );

    if (!secondConfirm) return;

    setIsResettingTrialData(true);
    try {
      const result = await accountResetService.resetTrialAccount(businessUid);
      clearNotification();
      closeNotificationPanel();

      const successMessage = t("settings.resetTrialSuccess", {
        deletedAppointments: result.deletedAppointments,
        deletedClients: result.deletedClients,
        resetServices: result.resetServices,
        defaultValue: `Trial account reset completed. Deleted ${result.deletedAppointments} appointments and ${result.deletedClients} clients, and reset ${result.resetServices} services.`,
      });

      showToast(successMessage, "success");
    } catch (err) {
      console.error("Failed to reset trial account:", err);
      showToast(
        t(
          "settings.resetTrialError",
          "Failed to reset trial data. Please try again.",
        ),
        "error",
      );
    } finally {
      setIsResettingTrialData(false);
    }
  };

  const handleMigratePublicClients = async () => {
    if (!businessUid || isMigratingClients) return;

    setIsMigratingClients(true);
    try {
      const result =
        await publicClientMigration.migrateProviderClients(businessUid);
      const message = i18n.language?.startsWith("ar")
        ? `تمت مزامنة العملاء بنجاح. تم ربط ${result.linkedCount} عميل بالمؤشر العام، وإنشاء ${result.createdCount} عميل، وتحديث ${result.updatedCount} عميل.`
        : `Client sync completed. Linked ${result.linkedCount} clients, created ${result.createdCount}, and updated ${result.updatedCount}.`;

      showToast(message, "success");

      if (result.hasMorePossible) {
        showToast(
          i18n.language?.startsWith("ar")
            ? "قد يكون لديك أكثر من 500 سجل. أعد تشغيل الترحيل مرة أخرى إذا لزم الأمر."
            : "You may have more than 500 records. Run the migration again if needed.",
          "info",
        );
      }
    } catch (err) {
      console.error("Failed to migrate public booking clients:", err);
      showToast(
        i18n.language?.startsWith("ar")
          ? "فشل ترحيل العملاء من الحجوزات السابقة."
          : "Failed to migrate clients from previous bookings.",
        "error",
      );
    } finally {
      setIsMigratingClients(false);
    }
  };

  useEffect(() => {
    if (!businessUid) return;

    fetchTotalUser(businessUid);
  }, [fetchTotalUser, businessUid]);

  // Helper: Return translated speed label
  const getSpeedLabel = (speedValue) => {
    return t(`settings.speed.${speedValue}`, speedValue);
  };

  return (
    <div className="settings section">
      <div className="settings-content-layout" dir={isAR ? "rtl" : "ltr"}>
        <SettingsNavigation
          items={settingsNavigationItems}
          activeId={activeGroup}
          onSelect={handleSettingsGroupSelect}
          isArabic={isAR}
          phoneCountry={user?.phoneCountry || userInfo?.phoneCountry}
          currency={user?.currency || userInfo?.currency}
        />
        <main
          className="settings-main-content"
          dir={isAR ? "rtl" : "ltr"}
        >
          <div className="settings-section-heading">
            <h2>
              {settingsNavigationItems.find((item) => item.id === activeGroup)?.label}
            </h2>
            <p>
              {settingsNavigationItems.find((item) => item.id === activeGroup)?.description}
            </p>
          </div>
          <div className="setting-info">
        {activeGroup === "profile-booking" && (
          <>
        <SettingsProfileSection
          t={t}
          user={user}
          userInfo={userInfo}
          isArabic={isAR}
          isDragging={isDragging}
          handleDragOver={handleDragOver}
          handleDragLeave={handleDragLeave}
          handleDrop={handleDrop}
          fileInputRef={fileInputRef}
          handlePhotoUpload={handlePhotoUpload}
          photoPreview={photoPreview}
          isProcessingPhoto={isProcessingPhoto}
          isSavingProfile={isSavingProfile}
          handleRemovePhoto={handleRemovePhoto}
          editBrandDescription={editBrandDescription}
          setEditBrandDescription={setEditBrandDescription}
          editBusinessName={editBusinessName}
          setEditBusinessName={setEditBusinessName}
          editPhone={editPhone}
          setEditPhone={setEditPhone}
          editGoogleMapsUrl={editGoogleMapsUrl}
          setEditGoogleMapsUrl={setEditGoogleMapsUrl}
          editBusinessAddress={editBusinessAddress}
          setEditBusinessAddress={setEditBusinessAddress}
          handleSaveProfile={handleSaveProfile}
        />
          </>
        )}

        {activeGroup === "profile-booking" && (
          <>
        <div
          id="salon-homepage-image-settings"
          className="profile-card preference-card"
        >
          <div className="profile-card-head">
            <div className="profile-card-icon settings-title-icon settings-title-icon-preferences">
              <IoImageOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t("settings.salonHomepageImage", "Salon image on homepage")}</h1>
              <h4>
                {t(
                  "settings.salonHomepageImageHint",
                  "This image appears on your salon card on the homepage.",
                )}
              </h4>
            </div>
          </div>

          <div className="profile-photo-section">
            <button
              type="button"
              className="profile-photo-wrapper salon-homepage-image-preview rounded-xl overflow-hidden relative group cursor-pointer border-2 border-dashed border-slate-300 hover:border-blue-400 transition-all bg-slate-50 flex items-center justify-center"
              onClick={() => coverFileInputRef.current?.click()}
              disabled={isUploadingCover}
            >
              {user?.coverImageURL ? (
                <img
                  src={user.coverImageURL}
                  alt={t("settings.salonHomepageImage", "Salon image on homepage")}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="flex flex-col items-center justify-center text-slate-400">
                  <IoImageOutline size={40} className="mb-2 opacity-50" />
                  <span className="text-sm font-medium">
                    {t("settings.uploadCover", "Upload salon image")}
                  </span>
                </span>
              )}
              <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-medium">
                <IoCameraOutline size={20} />
                <span>
                  {user?.coverImageURL
                    ? t("settings.changeCover", "Change image")
                    : t("settings.uploadCover", "Upload salon image")}
                </span>
              </span>
              {isUploadingCover && (
                <span className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                  <span className="spinner-small" />
                </span>
              )}
            </button>
            <input
              ref={coverFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                handleCoverUpload(file);
              }}
            />
            <p className="profile-photo-hint">
              {t(
                "settings.photoHint",
                "JPG, PNG or WebP. Max 5MB.",
              )}
            </p>
            {user?.coverImageURL && (
              <div className="salon-homepage-image-actions">
                <button
                  type="button"
                  className="photo-action-btn remove-btn text-xs px-3 py-1.5 rounded-lg"
                  onClick={handleRemoveCover}
                  disabled={isUploadingCover}
                >
                  <IoTrashOutline size={14} />
                  {t("common.delete", "Remove image")}
                </button>
              </div>
            )}
          </div>
        </div>

        <BookingLinkSection
          bookingUrl={`${window.location.origin}/book/${encodeURIComponent(bookingIdentifier)}`}
          onCopy={handleCopyLink}
          t={t}
        />

        {/* Brand & Booking Portal Customization - Hidden by default, enable in APP_CONFIG */}
        {APP_CONFIG.ENABLE_BRAND_CUSTOMIZATION && (
          <div
            id="brand-customization-settings"
            className="profile-card preference-card"
          >
            <div className="profile-card-head">
              <div className="profile-card-icon">
                <IoImageOutline className="profile-icon" />
              </div>
              <div className="profile-card-text">
                <h1>
                  {t("settings.brandCustomization", "Brand Customization")}
                </h1>
                <h4>
                  {t(
                    "settings.brandCustomizationDesc",
                    "Personalize your public booking page",
                  )}
                </h4>
              </div>
            </div>

            <div className="profile-card-list mt-6">
              {isEditingBrandDescription ? (
                <div className="profile-card-item edit-form flex-col items-start gap-3">
                  <div className="form-group w-full">
                    <label className="form-label mb-2 block">
                      {t(
                        "settings.brandDescription",
                        "Brand Description (About Us)",
                      )}
                    </label>
                    <textarea
                      value={editBrandDescription}
                      onChange={(e) => setEditBrandDescription(e.target.value)}
                      className="form-input w-full min-h-[100px] resize-y p-3"
                      placeholder={t(
                        "settings.brandDescriptionPlaceholder",
                        "Write a short description about your salon or services...",
                      )}
                    />
                  </div>
                  <div className="form-actions w-full justify-end">
                    <button
                      type="button"
                      className="form-btn form-btn-save"
                      onClick={handleSaveBrandDescription}
                    >
                      <IoCheckmarkOutline /> {t("common.save", "Save")}
                    </button>
                    <button
                      type="button"
                      className="form-btn form-btn-cancel"
                      onClick={() => setIsEditingBrandDescription(false)}
                    >
                      <IoCloseOutline /> {t("common.cancel", "Cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="profile-card-item flex-col items-start gap-2">
                  <div className="w-full flex justify-between items-center mb-1">
                    <div className="item-left">
                      <div className="item-icon">
                        <IoCreateOutline />
                      </div>
                      <div className="item-text">
                        <span className="item-label font-bold text-slate-700">
                          {t("settings.brandDescription", "Brand Description")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => setIsEditingBrandDescription(true)}
                    >
                      <IoCreateOutline />
                    </button>
                  </div>
                  <div className="w-full pl-10 pr-2">
                    <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                      {user?.brandDescription || (
                        <span className="text-slate-400 italic">
                          {t(
                            "settings.noDescription",
                            "No description added yet.",
                          )}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          </>
        )}

        {activeGroup === "booking-experience" && (
          <>
        <SettingsPreferencesSection
          user={user}
          useFixedInterval={useFixedInterval}
          use12HourFormat={use12HourFormat}
          useWorkerFilter={useWorkerFilter}
          promoCodeEnabled={promoCodeEnabled}
          slotInterval={slotInterval}
          handleCurrencyChange={handleCurrencyChange}
          handlePhoneCountryChange={handlePhoneCountryChange}
          handleNotificationsChange={handleNotificationsChange}
          handleUseFixedIntervalChange={handleUseFixedIntervalChange}
          handleUse12HourFormatChange={handleUse12HourFormatChange}
          handleUseWorkerFilterChange={handleUseWorkerFilterChange}
          handlePromoCodeEnabledChange={handlePromoCodeEnabledChange}
          handleSlotIntervalChange={handleSlotIntervalChange}
          t={t}
        />
          </>
        )}

        {/* Social Media & Contact Section */}
        {activeGroup === "booking-experience" && (
        <div
          id="contact-settings"
          className="profile-card preference-card social-media-card mt-8"
        >
          <div className="profile-card-head">
            <div className="profile-card-icon settings-title-icon settings-title-icon-social">
              <IoShareSocialOutline className="profile-icon" />
            </div>
            <div className="profile-card-text" style={{ flex: 1 }}>
              <h1>
                {t("settings.socialMediaTitle", "Contact & Social Media")}
              </h1>
              <h4>
                {t(
                  "settings.socialMediaDesc",
                  "Manage social links on booking page",
                )}
              </h4>
            </div>
            <div className="social-media-toggle">
              <ProSelect
                options={[
                  { label: t("common.on"), value: "on" },
                  { label: t("common.off"), value: "off" },
                ]}
                value={socialMedia.enabled ? "on" : "off"}
                onChange={(val) => handleSocialMediaToggle("enabled", val)}
              />
            </div>
          </div>

          {socialMedia.enabled && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-100 pt-4 mt-4 animate-fade-in">
              {/* WhatsApp */}
              <div className="social-account-card flex flex-col gap-3 p-4 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="social-account-icon social-account-icon-whatsapp">
                      <IoLogoWhatsapp size={18} />
                    </div>
                    <span className="font-bold text-slate-800 text-sm">
                      {t("settings.whatsapp", "WhatsApp")}
                    </span>
                  </div>
                  <div className="shrink-0 z-20">
                    <ProSelect
                      options={[
                        { label: t("common.on", "مفعّل"), value: "on" },
                        { label: t("common.off", "معطّل"), value: "off" },
                      ]}
                      value={socialMedia.whatsapp?.enabled ? "on" : "off"}
                      onChange={(val) =>
                        handleSocialMediaToggle("whatsapp", val)
                      }
                    />
                  </div>
                </div>
                <input
                  type="tel"
                  className="form-input w-full m-0 bg-white border-slate-200"
                  placeholder={t("settings.examplePhone", "e.g. 966500000000")}
                  value={socialMedia.whatsapp?.value || ""}
                  onChange={(e) =>
                    handleSocialMediaValueChange("whatsapp", e.target.value)
                  }
                  onBlur={handleSocialMediaBlur}
                  dir="ltr"
                />

                <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <div className="w-5 h-5 rounded-full bg-green-50 flex items-center justify-center shrink-0 mt-0.5">
                      <IoLogoWhatsapp size={12} className="text-green-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-700 leading-tight">
                        {isAR
                          ? "إظهار زر الدفع عبر الواتساب بعد الحجز"
                          : "Show WhatsApp payment button after booking"}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                        {isAR
                          ? "يكمل العميلة الدفع عبر الواتساب مع رسالة الحجز كاملة (الخدمات، الوقت، السعر والعاملات)"
                          : "Client completes payment on WhatsApp with full booking details"}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 z-20">
                    <ProSelect
                      options={[
                        { label: t("common.on", "مفعّل"), value: "on" },
                        { label: t("common.off", "معطّل"), value: "off" },
                      ]}
                      value={
                        socialMedia.whatsapp?.paymentAfterBooking ? "on" : "off"
                      }
                      onChange={(val) => {
                        const enabled = val === "on";
                        const updated = {
                          ...socialMedia,
                          whatsapp: {
                            ...(socialMedia.whatsapp || {
                              enabled: true,
                              value: "",
                            }),
                            paymentAfterBooking: enabled,
                          },
                        };
                        setSocialMedia(updated);
                        if (businessUid) {
                          updateUserSocialMedia(businessUid, updated)
                            .then(() => {
                              showToast(
                                t(
                                  "settings.updated",
                                  "Settings updated successfully",
                                ),
                                "success",
                              );
                            })
                            .catch(() => {
                              showToast(
                                t(
                                  "settings.error",
                                  "Failed to update settings",
                                ),
                                "error",
                              );
                            });
                        }
                      }}
                    />
                  </div>
                </div>

                {socialMedia.whatsapp?.paymentAfterBooking &&
                  socialMedia.whatsapp?.value && (
                    <div className="mt-2 p-2.5 rounded-lg bg-green-50 border border-green-100 flex items-start gap-2">
                      <IoCheckmarkOutline
                        size={14}
                        className="text-green-600 mt-0.5 shrink-0"
                      />
                      <p className="text-[11px] text-green-800 font-semibold leading-relaxed">
                        {(() => {
                          const country =
                            useAnalyticsStore.getState().userData?.[0]
                              ?.phoneCountry;
                          const prefix = country === "MA" ? "212" : "966";
                          return isAR
                            ? `جاهز ✔️ سيتم تحويل: ${socialMedia.whatsapp.value} إلى رقم بصيغة (${prefix} + آخر 9 أرقام) تلقائياً عند الضغط على زر الدفع`
                            : `Ready ✔️ "${socialMedia.whatsapp.value}" will auto-format to phone format (${prefix} + last 9 digits) on the payment button click`;
                        })()}
                      </p>
                    </div>
                  )}
              </div>

              {/* Instagram */}
              <div className="social-account-card flex flex-col gap-3 p-4 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="social-account-icon social-account-icon-instagram">
                      <IoLogoInstagram size={18} />
                    </div>
                    <span className="font-bold text-slate-800 text-sm">
                      {t("settings.instagram", "Instagram")}
                    </span>
                  </div>
                  <div className="shrink-0 z-20">
                    <ProSelect
                      options={[
                        { label: t("common.on", "مفعّل"), value: "on" },
                        { label: t("common.off", "معطّل"), value: "off" },
                      ]}
                      value={socialMedia.instagram?.enabled ? "on" : "off"}
                      onChange={(val) =>
                        handleSocialMediaToggle("instagram", val)
                      }
                    />
                  </div>
                </div>
                <input
                  type="text"
                  className="form-input w-full m-0 bg-white border-slate-200"
                  placeholder={t("settings.profileUrl", "Profile URL")}
                  value={socialMedia.instagram?.value || ""}
                  onChange={(e) =>
                    handleSocialMediaValueChange("instagram", e.target.value)
                  }
                  onBlur={handleSocialMediaBlur}
                  dir="ltr"
                />
              </div>

              {/* TikTok */}
              <div className="social-account-card flex flex-col gap-3 p-4 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="social-account-icon social-account-icon-tiktok">
                      <IoLogoTiktok size={18} />
                    </div>
                    <span className="font-bold text-slate-800 text-sm">
                      {t("settings.tiktok", "TikTok")}
                    </span>
                  </div>
                  <div className="shrink-0 z-20">
                    <ProSelect
                      options={[
                        { label: t("common.on", "مفعّل"), value: "on" },
                        { label: t("common.off", "معطّل"), value: "off" },
                      ]}
                      value={socialMedia.tiktok?.enabled ? "on" : "off"}
                      onChange={(val) => handleSocialMediaToggle("tiktok", val)}
                    />
                  </div>
                </div>
                <input
                  type="text"
                  className="form-input w-full m-0 bg-white border-slate-200"
                  placeholder={t("settings.profileUrl", "Profile URL")}
                  value={socialMedia.tiktok?.value || ""}
                  onChange={(e) =>
                    handleSocialMediaValueChange("tiktok", e.target.value)
                  }
                  onBlur={handleSocialMediaBlur}
                  dir="ltr"
                />
              </div>
            </div>
          )}
        </div>
        )}

        {/* WhatsApp Templates Section - Hidden by default, enable in APP_CONFIG */}
        {activeGroup === "booking-experience" &&
          APP_CONFIG.ENABLE_WHATSAPP_TEMPLATES && (
          <div
            id="whatsapp-template-settings"
            className="profile-card preference-card mt-8"
          >
            <div className="profile-card-head border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div className="flex items-center gap-4 flex-1">
                <div className="profile-card-icon settings-title-icon settings-title-icon-whatsapp">
                  <IoLogoWhatsapp className="profile-icon" />
                </div>
                <div className="profile-card-text">
                  <h1 className="text-slate-800 font-bold">
                    {t("settings.whatsappTemplatesTitle")}
                  </h1>
                  <h4 className="text-slate-500 text-xs mt-1">
                    {t("settings.whatsappTemplatesDesc")}
                  </h4>
                </div>
              </div>
              <div>
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: true },
                    { label: t("common.off", "معطّل"), value: false },
                  ]}
                  value={showWhatsappTemplates}
                  onChange={(v) => handleToggleWhatsappTemplates(v)}
                  buttonClassName="h-9 px-3 text-sm font-bold border-blue-200"
                />
              </div>
            </div>

            {showWhatsappTemplates && (
              <div className="space-y-6 pt-2">
                {/* Legend / Guide */}
                <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50">
                  <div className="flex items-center gap-2 mb-2 text-blue-700">
                    <IoSettingsOutline size={16} />
                    <span className="text-xs font-black uppercase tracking-wider">
                      {t("settings.placeholdersGuide")}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { key: "{name}", label: t("settings.placeholderName") },
                      {
                        key: "{service}",
                        label: t("settings.placeholderService"),
                      },
                      { key: "{date}", label: t("settings.placeholderDate") },
                      { key: "{time}", label: t("settings.placeholderTime") },
                      {
                        key: "{worker}",
                        label: t("settings.placeholderWorker", "Worker Name"),
                      },
                    ].map((item) => (
                      <div key={item.key} className="flex flex-col gap-0.5">
                        <code className="text-[10px] font-black text-blue-600 bg-white px-1.5 py-0.5 rounded border border-blue-100 w-fit">
                          {item.key}
                        </code>
                        <span className="text-[9px] font-bold text-slate-500">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  {[
                    {
                      id: "confirmed",
                      label: t("settings.templateConfirmed"),
                      icon: <IoCheckmarkOutline className="text-emerald-500" />,
                    },
                    {
                      id: "cancelled",
                      label: t("settings.templateCancelled"),
                      icon: <IoCloseOutline className="text-rose-500" />,
                    },
                    {
                      id: "pending",
                      label: t("settings.templatePending"),
                      icon: <IoTimeOutline className="text-amber-500" />,
                    },
                  ].map((template) => (
                    <div key={template.id} className="space-y-2">
                      <label className="flex items-center gap-2 text-sm font-black text-slate-700 px-1">
                        {template.icon}
                        {template.label}
                      </label>
                      <textarea
                        className="form-input w-full min-h-25 py-3 px-4 bg-slate-50 border-slate-200 focus:bg-white transition-all text-sm font-bold text-slate-600 leading-relaxed"
                        placeholder={t("settings.templatePlaceholder")}
                        value={whatsappTemplates[template.id] || ""}
                        onChange={(e) =>
                          handleWhatsAppTemplateChange(
                            template.id,
                            e.target.value,
                          )
                        }
                        onBlur={handleWhatsAppTemplateBlur}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Advertisement Section (standalone card) */}
        {activeGroup === "booking-experience" && (
        <div
          id="advertisement-settings"
          className="profile-card preference-card mt-8 w-full"
        >
          <div className="profile-card-head border-b border-slate-100 pb-4 mb-4 relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <div className="profile-card-icon settings-title-icon settings-title-icon-advertisement">
                <IoNotificationsOutline className="profile-icon" />
              </div>
              <div className="profile-card-text">
                <h1 className="text-slate-800 font-bold">
                  {t("settings.advertisementTitle", "Moving Advertisement")}
                </h1>
                <h4 className="text-slate-500 text-xs mt-1">
                  {t(
                    "settings.advertisementDesc",
                    "Show a moving ad at top of booking page",
                  )}
                </h4>
              </div>
            </div>
            <div>
              <ProSelect
                options={[
                  { label: t("common.on", "مفعّل"), value: true },
                  { label: t("common.off", "معطّل"), value: false },
                ]}
                value={advertisement.isEnabled}
                onChange={(v) => handleAdvertisementChange("isEnabled", v)}
                buttonClassName="h-9 px-3 text-sm font-bold border-red-200"
              />
            </div>
          </div>

          <div className="profile-card-list p-4 space-y-6">
            {advertisement.isEnabled && (
              <>
                <div className="profile-card-item">
                  <label className="form-label block text-sm font-bold mb-2">
                    {t("settings.adText", "Advertisement Text")}
                  </label>
                  <textarea
                    className="form-input w-full py-2 px-3 rounded-lg"
                    value={advertisement.text}
                    onChange={(e) =>
                      handleAdvertisementChange("text", e.target.value)
                    }
                  />
                </div>

                <div className="profile-card-item">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-bold">
                      {t("settings.fontSize", "Font Size")}
                    </label>
                    <span className="text-xs text-slate-500">
                      {advertisement.fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="12"
                    max="40"
                    value={advertisement.fontSize}
                    onChange={(e) =>
                      handleAdvertisementChange(
                        "fontSize",
                        parseInt(e.target.value),
                      )
                    }
                    className="w-full mt-2"
                  />
                </div>

                <div className="profile-card-item">
                  <label className="block text-sm font-bold mb-2">
                    {t("settings.speedLabel", "Speed")}
                  </label>
                  <div className="flex gap-2 flex-wrap">
                    {["very_slow", "slow", "medium", "fast", "very_fast"].map(
                      (spd) => (
                        <button
                          key={spd}
                          onClick={() =>
                            handleAdvertisementChange("speed", spd)
                          }
                          className={`py-2 px-3 rounded-lg text-sm font-bold ${advertisement.speed === spd ? "bg-red-600 text-white shadow-md" : "bg-slate-100 text-slate-700"}`}
                        >
                          {getSpeedLabel(spd)}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="profile-card-item">
                  <p className="text-xs font-bold text-slate-500 mb-2">
                    {t("settings.preview", "Preview:")}
                  </p>
                  <AdvertisementBanner
                    text={advertisement.text}
                    backgroundColor={advertisement.backgroundColor}
                    textColor={advertisement.textColor}
                    speed={advertisement.speed}
                    fontSize={advertisement.fontSize}
                    isPreview={true}
                  />
                </div>

                <div className="profile-card-item">
                  <button
                    onClick={handleSaveAdvertisement}
                    disabled={isSavingAd}
                    className="form-btn form-btn-save w-full justify-center py-3 rounded-lg"
                  >
                    {isSavingAd
                      ? t("settings.saving", "Saving...")
                      : t("settings.saveAdvertisement", "Save Advertisement")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        )}

        {activeGroup === "schedule" && (
        <WorkingHoursSection
          workingHours={workingHours}
          handleWorkingHoursChange={handleWorkingHoursChange}
          saveWorkingHours={saveWorkingHours}
          t={t}
        />
        )}
        {activeGroup === "schedule" && (
        <HolidaysSection
          holidays={holidays}
          newHoliday={newHoliday}
          setNewHoliday={setNewHoliday}
          addHoliday={addHoliday}
          getHijriDate={getHijriDate}
          removeHoliday={removeHoliday}
          saveHolidays={saveHolidays}
          t={t}
        />
        )}

        {activeGroup === "account-support" && (
        <SettingsAccountSections
          section="data"
          enableClientMigration={APP_CONFIG.ENABLE_CLIENT_MIGRATION}
          enableAccountTrialReset={APP_CONFIG.ENABLE_ACCOUNT_TRIAL_RESET}
          isMigratingClients={isMigratingClients}
          isResettingTrialData={isResettingTrialData}
          handleMigratePublicClients={handleMigratePublicClients}
          handleResetTrialAccount={handleResetTrialAccount}
          isArabic={i18n.language === "ar"}
          t={t}
        />
        )}
        {activeGroup === "account-support" && (
          <Link
            to="/settings/change-password"
            className="mb-6 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-inherit shadow-sm transition hover:border-blue-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <IoShieldCheckmarkOutline size={24} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-bold text-slate-800">
                {t("settings.changePassword", "Change password")}
              </span>
              <span className="text-sm text-slate-500">
                {t(
                  "settings.changePasswordDescription",
                  "Update your account password.",
                )}
              </span>
            </span>
          </Link>
        )}
        {activeGroup === "account-support" && (
          <SettingsAccountSections
            section="support"
            enableClientMigration={APP_CONFIG.ENABLE_CLIENT_MIGRATION}
            enableAccountTrialReset={APP_CONFIG.ENABLE_ACCOUNT_TRIAL_RESET}
            isMigratingClients={isMigratingClients}
            isResettingTrialData={isResettingTrialData}
            handleMigratePublicClients={handleMigratePublicClients}
            handleResetTrialAccount={handleResetTrialAccount}
            isArabic={i18n.language === "ar"}
            t={t}
          />
        )}
        {activeGroup === "staff-accounts" && <StaffAccounts />}
      </div>
        </main>
      </div>
    </div>
  );
};

export default Settings;
