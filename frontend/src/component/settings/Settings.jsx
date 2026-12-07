import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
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
  IoCameraOutline,
  IoImageOutline,
  IoRibbonOutline,
  IoPeopleOutline,
  IoStarOutline,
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

const Settings = () => {
  const { t, i18n } = useTranslation();
  const isAR = i18n.language?.startsWith("ar");
  const { showToast } = useUiStore();
  const userInfo = useAuthStore((state) => state.user);
  const businessUid = userInfo?.businessUid || userInfo?.businessId || "";
  const user = useAnalyticsStore((state) => state.userData[0]);

  const getUserField = (fieldName) => {
    const target = user || userInfo;
    if (!target) return undefined;
    const val =
      target[fieldName] ??
      target[fieldName + " "] ??
      target[" " + fieldName] ??
      userInfo?.[fieldName];
    return typeof val === "string" ? val.trim() : val;
  };

  const getTranslatedValue = (value, translationKey) => {
    if (!value) return t("settings.notProvided", "Not Provided");
    const normalizedValue = (
      typeof value === "string" ? value.trim() : value
    ).toLowerCase();
    return t(`${translationKey}.${normalizedValue}`, value);
  };

  const clientType = getUserField("clientType");
  const subscriptionPlan = getUserField("subscriptionPlan");

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const [isEditingFullName, setIsEditingFullName] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [isEditingBrandDescription, setIsEditingBrandDescription] =
    useState(false);
  const [editFullName, setEditFullName] = useState(
    user?.displayName || userInfo?.displayName || "",
  );
  const [editPhone, setEditPhone] = useState(
    user?.phone || userInfo?.phone || "",
  );
  const [editBrandDescription, setEditBrandDescription] = useState(
    user?.brandDescription || "",
  );
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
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
    setIsUploadingPhoto(true);
    try {
      const base64 = await compressImage(file);
      await updateUserDataPhoto(businessUid, base64);
      showToast(
        t("settings.photoUpdated", "Profile photo updated!"),
        "success",
      );
    } catch {
      showToast(t("settings.photoError", "Failed to upload photo."), "error");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setIsUploadingPhoto(true);
    try {
      await updateUserDataPhoto(businessUid, "");
      showToast(
        t("settings.photoRemoved", "Profile photo removed."),
        "success",
      );
    } catch {
      showToast(t("settings.photoError", "Failed to remove photo."), "error");
    } finally {
      setIsUploadingPhoto(false);
    }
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
      await updateUserCoverImage(businessUid, base64);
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
      await updateUserCoverImage(businessUid, "");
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
    if (user?.displayName || userInfo?.displayName)
      setEditFullName(user?.displayName || userInfo?.displayName || "");
    if (user?.phone || userInfo?.phone)
      setEditPhone(user?.phone || userInfo?.phone || "");
    if (user?.brandDescription !== undefined)
      setEditBrandDescription(user.brandDescription);
  }, [user, userInfo]);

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
      } catch (e) { }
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

  const updateUserDataName = useAnalyticsStore(
    (state) => state.updateUserDataName,
  );
  const updateUserDataPhone = useAnalyticsStore(
    (state) => state.updateUserDataPhone,
  );

  const handleCopyLink = () => {
    const bookingUrl = `${window.location.origin}/book/${businessUid}`;
    navigator.clipboard.writeText(bookingUrl);
    showToast(
      t("settings.linkCopied", "Booking link copied to clipboard."),
      "success",
    );
  };

  const handleFullNameEdit = () => {
    setIsEditingFullName(true);
  };

  const handlePhoneEdit = () => {
    setIsEditingPhone(true);
  };

  const handleSaveFullName = async () => {
    if (businessUid) {
      await updateUserDataName(businessUid, editFullName);
      const currentAuthUser = useAuthStore.getState().user;
      if (currentAuthUser) {
        useAuthStore.getState().setUser({
          ...currentAuthUser,
          displayName: editFullName,
        });
      }
    }
    setIsEditingFullName(false);
  };

  const handleSavePhone = async () => {
    if (businessUid) {
      await updateUserDataPhone(businessUid, editPhone);
      const currentAuthUser = useAuthStore.getState().user;
      if (currentAuthUser) {
        useAuthStore.getState().setUser({
          ...currentAuthUser,
          phone: editPhone,
        });
      }
    }
    setIsEditingPhone(false);
  };

  const handleSaveBrandDescription = () => {
    if (businessUid)
      updateUserBrandDescription(businessUid, editBrandDescription);
    setIsEditingBrandDescription(false);
  };

  const handleCancelFullName = () => {
    setIsEditingFullName(false);
  };

  const handleCancelPhone = () => {
    setIsEditingPhone(false);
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
      <div className="settings-head head">
        <h1>{t("settings.headerTitle", "Settings")}</h1>
        <p>
          {t(
            "settings.headerDesc",
            "Manage your account settings and preferences",
          )}
        </p>
      </div>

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

      <div className="setting-info">
        <div className="profile-card">
          <div className="profile-card-head">
            <div className="profile-card-icon">
              <IoPersonOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t("settings.profileInfo")}</h1>
              <h4>{t("settings.accountDetails")}</h4>
            </div>
          </div>

          {/* Profile Photo Upload */}
          <div className="profile-photo-section">
            <div className="profile-photo-wrapper">
              <div
                className={`profile-photo-dropzone ${isDragging ? "dragging" : ""} ${user?.photoURL ? "has-photo" : ""}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    className="profile-photo-preview"
                  />
                ) : (
                  <div className="profile-photo-placeholder">
                    <IoCameraOutline size={28} />
                  </div>
                )}
                <div className="profile-photo-overlay">
                  <IoCameraOutline size={20} />
                  <span>
                    {user?.photoURL
                      ? t("settings.changePhoto", "Change")
                      : t("settings.uploadPhoto", "Upload")}
                  </span>
                </div>
                {isUploadingPhoto && (
                  <div className="profile-photo-loading">
                    <div className="spinner-small"></div>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
            </div>
            <div className="profile-photo-info">
              <h3>
                {user?.displayName ||
                  userInfo?.displayName ||
                  t("settings.profilePhoto", "Profile Photo")}
              </h3>
              <p>{t("settings.photoHint", "JPG, PNG or WebP. Max 5MB.")}</p>
              <div className="profile-photo-actions">
                <button
                  type="button"
                  className="photo-action-btn upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                >
                  <IoImageOutline size={15} />
                  {t("settings.uploadPhoto", "Upload")}
                </button>
                {user?.photoURL && (
                  <button
                    type="button"
                    className="photo-action-btn remove-btn"
                    onClick={handleRemovePhoto}
                    disabled={isUploadingPhoto}
                  >
                    <IoTrashOutline size={15} />
                    {t("common.delete", "Remove")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="profile-card-list">
            {isEditingFullName ? (
              <div className="profile-card-item edit-form">
                <div className="form-group">
                  <label className="form-label">{t("settings.fullName")}</label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="form-input"
                    placeholder={t("settings.namePlaceholder")}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="form-btn form-btn-save"
                    onClick={handleSaveFullName}
                  >
                    <IoCheckmarkOutline /> {t("common.save")}
                  </button>
                  <button
                    type="button"
                    className="form-btn form-btn-cancel"
                    onClick={handleCancelFullName}
                  >
                    <IoCloseOutline /> {t("common.cancel")}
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
                    <span className="item-label">{t("settings.fullName")}</span>
                  </div>
                </div>
                <div className="item-right item-value-actions">
                  <span className="item-value">
                    <bdi>{user?.displayName || userInfo?.displayName || ""}</bdi>
                  </span>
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
                  <span className="item-label">{t("settings.email")}</span>
                </div>
              </div>
              <div className="item-right">
                <span className="item-value">
                  <bdi>{user?.email || userInfo?.email || ""}</bdi>
                </span>
              </div>
            </div>

            {isEditingPhone ? (
              <div className="profile-card-item edit-form">
                <div className="form-group">
                  <label className="form-label">{t("settings.phone")}</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="form-input"
                    placeholder={t("settings.phonePlaceholder")}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="form-btn form-btn-save"
                    onClick={handleSavePhone}
                  >
                    <IoCheckmarkOutline /> {t("common.save")}
                  </button>
                  <button
                    type="button"
                    className="form-btn form-btn-cancel"
                    onClick={handleCancelPhone}
                  >
                    <IoCloseOutline /> {t("common.cancel")}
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
                    <span className="item-label">{t("settings.phone")}</span>
                  </div>
                </div>
                <div className="item-right item-value-actions">
                  <span className="item-value">
                    <bdi>
                      {user?.phone ||
                        userInfo?.phone ||
                        t("settings.notProvided")}
                    </bdi>
                  </span>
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
                  <IoBusinessOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t("settings.company")}</span>
                </div>
              </div>
              <div className="item-right">
                <span className="item-value">
                  <bdi>Nexus Technologies</bdi>
                </span>
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoStarOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.clientType", "Client Type")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <span
                  className={`item-badge ${clientType?.toLowerCase() === "vip" ? "badge-vip" : "badge-standard"}`}
                >
                  {getTranslatedValue(clientType, "settings.clientTypes")}
                </span>
              </div>
            </div>

            <div className="profile-card-item last-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoRibbonOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.subscriptionPlan", "Subscription Plan")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <span
                  className={`item-badge ${subscriptionPlan?.toLowerCase() === "yearly" ? "badge-yearly" : subscriptionPlan?.toLowerCase() === "monthly" ? "badge-monthly" : "badge-trial"}`}
                >
                  {getTranslatedValue(
                    subscriptionPlan,
                    "settings.subscriptionTypes",
                  )}
                </span>
              </div>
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
              <h1 className="text-slate-800 font-bold">
                {t("settings.publicBooking", "Public Booking Link")}
              </h1>
              <h4 className="text-slate-500 text-xs mt-1">
                {t(
                  "settings.publicBookingDesc",
                  "Share this link with clients to let them book appointments.",
                )}
              </h4>
            </div>
          </div>

          <div className="w-full px-1 relative z-10">
            <div className="bg-slate-50 rounded-xl border border-slate-200/60 p-1 flex items-center justify-between shadow-inner">
              <div
                className="flex-1 overflow-hidden px-3 text-slate-600 font-mono text-sm tracking-tight truncate"
                dir="ltr"
              >
                {`${window.location.origin}/book/${businessUid}`}
              </div>
              <button
                onClick={handleCopyLink}
                className="shrink-0 flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-blue-600 rounded-lg font-semibold transition-all border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-200 active:scale-95"
              >
                <IoCopyOutline size={16} />
                {t("common.copy", "Copy Link")}
              </button>
            </div>
          </div>
        </div>

        {/* Brand & Booking Portal Customization - Hidden by default, enable in APP_CONFIG */}
        {APP_CONFIG.ENABLE_BRAND_CUSTOMIZATION && (
          <div className="profile-card preference-card">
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

            <div className="profile-photo-section">
              <div
                className="profile-photo-wrapper w-full h-32 md:h-48 rounded-xl overflow-hidden relative group cursor-pointer border-2 border-dashed border-slate-300 hover:border-blue-400 transition-all bg-slate-50 flex items-center justify-center"
                onClick={() => coverFileInputRef.current?.click()}
              >
                {user?.coverImageURL ? (
                  <img
                    src={user.coverImageURL}
                    alt="Cover"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400">
                    <IoImageOutline size={40} className="mb-2 opacity-50" />
                    <span className="text-sm font-medium">
                      {t("settings.uploadCover", "Upload Cover Image")}
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-medium">
                  <IoCameraOutline size={20} />
                  <span>
                    {user?.coverImageURL
                      ? t("settings.changeCover", "Change Cover")
                      : t("settings.uploadCover", "Upload Cover")}
                  </span>
                </div>
                {isUploadingCover && (
                  <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                    <div className="spinner-small"></div>
                  </div>
                )}
              </div>
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleCoverUpload(e.target.files?.[0])}
              />
              {user?.coverImageURL && (
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    className="photo-action-btn remove-btn text-xs px-3 py-1.5 rounded-lg"
                    onClick={handleRemoveCover}
                    disabled={isUploadingCover}
                  >
                    <IoTrashOutline size={14} />
                    {t("common.delete", "Remove Cover")}
                  </button>
                </div>
              )}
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

        <div className="profile-card preference-card">
          <div className="profile-card-head">
            <div className="profile-card-icon">
              <IoSettingsOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t("settings.systemPreferences")}</h1>
              <h4>{t("settings.manageSettings")}</h4>
            </div>
          </div>

          <div className="profile-card-list">
            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoCashOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">{t("settings.currency")}</span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("currency.sar"), value: "sar" },
                    { label: t("currency.mad"), value: "mad" },
                  ]}
                  value={user?.currency}
                  onChange={handleCurrencyChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoLanguageOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.salonCountry", "Salon Country")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    {
                      label: t("settings.countries.sa", "Saudi Arabia"),
                      value: "SA",
                    },
                    {
                      label: t("settings.countries.ma", "Morocco"),
                      value: "MA",
                    },
                  ]}
                  value={user?.phoneCountry || "SA"}
                  onChange={handlePhoneCountryChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoNotificationsOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.pushNotifications")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: "on" },
                    { label: t("common.off", "معطّل"), value: "off" },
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
                  <span className="item-label">
                    {t("settings.useFixedInterval")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: "on" },
                    { label: t("common.off", "معطّل"), value: "off" },
                  ]}
                  value={useFixedInterval ? "on" : "off"}
                  onChange={handleUseFixedIntervalChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoTimeOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.use12HourFormat")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: "on" },
                    { label: t("common.off", "معطّل"), value: "off" },
                  ]}
                  value={use12HourFormat ? "on" : "off"}
                  onChange={handleUse12HourFormatChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoPeopleOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t("settings.useWorkerFilter")}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: "on" },
                    { label: t("common.off", "معطّل"), value: "off" },
                  ]}
                  value={useWorkerFilter ? "on" : "off"}
                  onChange={handleUseWorkerFilterChange}
                />
              </div>
            </div>

            <div className="profile-card-item">
              <div className="item-left">
                <div className="item-icon">
                  <IoCashOutline />
                </div>
                <div className="item-text">
                  <span className="item-label">
                    {t(
                      "settings.promoCodeEnabled",
                      "Show Promo Code Input on Booking Page",
                    )}
                  </span>
                </div>
              </div>
              <div className="item-right">
                <ProSelect
                  options={[
                    { label: t("common.on", "مفعّل"), value: "on" },
                    { label: t("common.off", "معطّل"), value: "off" },
                  ]}
                  value={promoCodeEnabled ? "on" : "off"}
                  onChange={handlePromoCodeEnabledChange}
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
                    <span className="item-label">
                      {t("settings.bookingInterval", "Booking Interval")}
                    </span>
                  </div>
                </div>
                <div className="item-right">
                  <ProSelect
                    options={[
                      { label: `5 ${t("common.minutes")}`, value: 5 },
                      { label: `10 ${t("common.minutes")}`, value: 10 },
                      { label: `15 ${t("common.minutes")}`, value: 15 },
                      { label: `30 ${t("common.minutes")}`, value: 30 },
                      { label: `45 ${t("common.minutes")}`, value: 45 },
                      { label: `60 ${t("common.minutes")}`, value: 60 },
                      { label: `90 ${t("common.minutes")}`, value: 90 },
                      { label: `120 ${t("common.minutes")}`, value: 120 },
                    ]}
                    value={slotInterval}
                    onChange={handleSlotIntervalChange}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Social Media & Contact Section */}
        <div className="profile-card preference-card social-media-card mt-8">
          <div className="profile-card-head">
            <div className="profile-card-icon bg-pink-50">
              <IoShareSocialOutline className="profile-icon text-pink-600" />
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
              <div className="flex flex-col gap-3 p-4 bg-slate-50 border border-slate-100 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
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
              <div className="flex flex-col gap-3 p-4 bg-slate-50 border border-slate-100 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-fuchsia-100 text-fuchsia-600 flex items-center justify-center shrink-0">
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
              <div className="flex flex-col gap-3 p-4 bg-slate-50 border border-slate-100 rounded-xl relative overflow-visible!">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-800 flex items-center justify-center shrink-0">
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

        {/* WhatsApp Templates Section - Hidden by default, enable in APP_CONFIG */}
        {APP_CONFIG.ENABLE_WHATSAPP_TEMPLATES && (
          <div className="profile-card preference-card mt-8">
            <div className="profile-card-head border-b border-slate-100 pb-4 mb-4 flex items-center justify-between">
              <div className="flex items-center gap-4 flex-1">
                <div className="profile-card-icon bg-green-50">
                  <IoLogoWhatsapp className="profile-icon text-green-600" />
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
        <div className="profile-card preference-card mt-8 w-full">
          <div className="profile-card-head border-b border-slate-100 pb-4 mb-4 relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <div className="profile-card-icon bg-red-50">
                <IoNotificationsOutline className="profile-icon text-red-600" />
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

        {/* Business Hours Section */}
        <div className="profile-card business-card mt-8">
          <div className="profile-card-head">
            <div className="profile-card-icon business-icon-bg">
              <IoTimeOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t("settings.workingHours")}</h1>
              <h4>{t("settings.workingHoursDesc")}</h4>
            </div>
          </div>

          <div className="profile-card-list">
            {Object.keys(workingHours).map((day) => (
              <div key={day} className="profile-card-item working-hour-item">
                <div className="item-left">
                  <span className="day-name">{t(`settings.days.${day}`)}</span>
                </div>
                <div
                  className={`working-hours-controls ${workingHours[day].isOpen === false ? "is-day-closed" : ""}`}
                >
                  {workingHours[day].isOpen !== false && (
                    <div className="flex flex-col gap-3 w-full">
                      {/* Main Hours */}
                      <div className="time-inputs-row flex items-center justify-between w-full">
                        <div className="time-inputs">
                          <input
                            type="time"
                            value={workingHours[day].start}
                            onChange={(e) =>
                              handleWorkingHoursChange(
                                day,
                                "start",
                                e.target.value,
                              )
                            }
                            className="time-input"
                          />
                          <span className="time-separator text-xs opacity-50 px-1">
                            {t("common.to")}
                          </span>
                          <input
                            type="time"
                            value={workingHours[day].end}
                            onChange={(e) =>
                              handleWorkingHoursChange(
                                day,
                                "end",
                                e.target.value,
                              )
                            }
                            className="time-input"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            className={`break-toggle-btn flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${workingHours[day].hasBreak ? "bg-orange-50 text-orange-600 ring-1 ring-orange-200" : "bg-slate-50 text-slate-500 hover:bg-slate-100"}`}
                            onClick={() =>
                              handleWorkingHoursChange(
                                day,
                                "hasBreak",
                                !workingHours[day].hasBreak,
                              )
                            }
                          >
                            <IoExitOutline
                              size={14}
                              className={
                                workingHours[day].hasBreak ? "rotate-180" : ""
                              }
                            />
                            {workingHours[day].hasBreak
                              ? t("settings.removeBreak")
                              : t("settings.addBreak")}
                          </button>

                          <button
                            className={`toggle-closed-btn ${workingHours[day].isOpen === false ? "is-closed" : ""}`}
                            onClick={() =>
                              handleWorkingHoursChange(
                                day,
                                "isOpen",
                                !workingHours[day].isOpen,
                              )
                            }
                          >
                            {workingHours[day].isOpen === false
                              ? t("common.open")
                              : t("common.close")}
                          </button>
                        </div>
                      </div>

                      {/* Break Hours */}
                      {workingHours[day].hasBreak && (
                        <div className="break-inputs-row flex items-center gap-4 pl-4 border-l-2 border-orange-200 animate-in fade-in slide-in-from-left-2 duration-200">
                          <div className="flex items-center gap-2 text-orange-600">
                            <IoExitOutline size={14} className="rotate-180" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">
                              {t("settings.breakTime")}:
                            </span>
                          </div>
                          <div className="time-inputs break-time-inputs">
                            <input
                              type="time"
                              value={workingHours[day].breakStart}
                              onChange={(e) =>
                                handleWorkingHoursChange(
                                  day,
                                  "breakStart",
                                  e.target.value,
                                )
                              }
                              className="time-input break-input"
                            />
                            <span className="time-separator text-xs opacity-50 px-1">
                              {t("common.to")}
                            </span>
                            <input
                              type="time"
                              value={workingHours[day].breakEnd}
                              onChange={(e) =>
                                handleWorkingHoursChange(
                                  day,
                                  "breakEnd",
                                  e.target.value,
                                )
                              }
                              className="time-input break-input"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {workingHours[day].isOpen === false && (
                    <div className="flex items-center justify-between w-full">
                      <span className="closed-label text-slate-400 italic text-sm">
                        {t("common.closed")}
                      </span>
                      <button
                        className={`toggle-closed-btn ${workingHours[day].isOpen === false ? "is-closed" : ""}`}
                        onClick={() =>
                          handleWorkingHoursChange(
                            day,
                            "isOpen",
                            !workingHours[day].isOpen,
                          )
                        }
                      >
                        {workingHours[day].isOpen === false
                          ? t("common.open")
                          : t("common.close")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="profile-card-item save-section">
              <button
                className="form-btn form-btn-save w-full justify-center"
                onClick={saveWorkingHours}
              >
                <IoCheckmarkOutline /> {t("settings.saveWorkingHours")}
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
              <h1>{t("settings.holidays")}</h1>
              <h4>{t("settings.holidaysDesc")}</h4>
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
                    {t("common.hijriDate")}: {getHijriDate(newHoliday)}
                  </span>
                )}
              </div>
              <button className="add-holiday-btn" onClick={addHoliday}>
                <IoAddOutline /> {t("common.add")}
              </button>
            </div>

            <div className="holidays-list p-4 flex flex-wrap gap-2">
              {holidays.length === 0 ? (
                <p className="text-gray-400 text-sm italic">
                  {t("settings.noHolidays")}
                </p>
              ) : (
                holidays.map((holiday) => (
                  <div key={holiday} className="holiday-tag">
                    <div className="holiday-tag-info">
                      <span className="holiday-date">{holiday}</span>
                      <span className="holiday-hijri">
                        {getHijriDate(holiday)}
                      </span>
                    </div>
                    <button
                      className="remove-holiday-btn"
                      onClick={() => removeHoliday(holiday)}
                    >
                      <IoCloseOutline />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="profile-card-item save-section">
              <button
                className="form-btn form-btn-save w-full justify-center"
                onClick={saveHolidays}
              >
                <IoCheckmarkOutline /> {t("settings.saveHolidays")}
              </button>
            </div>
          </div>
        </div>

        {/* Data Management Section */}
        {(APP_CONFIG.ENABLE_CLIENT_MIGRATION ||
          APP_CONFIG.ENABLE_ACCOUNT_TRIAL_RESET) && (
            <div className="profile-card mt-8 ring-1 ring-amber-100 shadow-sm border-amber-50">
              <div className="profile-card-head border-b border-slate-50 pb-4">
                <div className="profile-card-icon bg-amber-50 text-amber-600 shadow-sm">
                  <IoPeopleOutline className="profile-icon" />
                </div>
                <div className="profile-card-text">
                  <h1 className="text-slate-800 font-bold">
                    {t("settings.dataManagement", "Data Management")}
                  </h1>
                  <h4 className="text-slate-500 text-xs mt-1">
                    {t(
                      "settings.dataManagementDesc",
                      "Tools to manage and sync your client and booking data.",
                    )}
                  </h4>
                </div>
              </div>

              <div className="profile-card-list">
                {APP_CONFIG.ENABLE_CLIENT_MIGRATION && (
                  <div
                    className="profile-card-item"
                    style={{ borderBottom: "none" }}
                  >
                    <div className="w-full">
                      <p className="text-sm text-slate-600 mb-4">
                        {t(
                          "settings.migrateClientsInfo",
                          "If you have previous bookings that didn't create client records, use this tool to scan your history and sync them.",
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={handleMigratePublicClients}
                        disabled={isMigratingClients}
                        className="form-btn form-btn-save w-full justify-center"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "12px",
                          borderRadius: "12px",
                          fontWeight: 700,
                          cursor: isMigratingClients ? "not-allowed" : "pointer",
                          opacity: isMigratingClients ? 0.7 : 1,
                        }}
                      >
                        <IoPeopleOutline size={18} />
                        {isMigratingClients
                          ? t(
                            "settings.migrateClientsLoading",
                            "Syncing clients...",
                          )
                          : t(
                            "settings.migrateClientsButton",
                            "Sync Clients From Bookings",
                          )}
                      </button>
                    </div>
                  </div>
                )}

                {APP_CONFIG.ENABLE_ACCOUNT_TRIAL_RESET && (
                  <div
                    className="profile-card-item"
                    style={{
                      borderTop: APP_CONFIG.ENABLE_CLIENT_MIGRATION
                        ? "1px solid #f1f5f9"
                        : "none",
                      borderBottom: "none",
                      marginTop: APP_CONFIG.ENABLE_CLIENT_MIGRATION ? "8px" : "0",
                      paddingTop: APP_CONFIG.ENABLE_CLIENT_MIGRATION
                        ? "16px"
                        : "0",
                    }}
                  >
                    <div className="w-full">
                      <h5 className="text-sm font-bold text-rose-600 mb-2">
                        {t("settings.resetTrialTitle", "Reset Trial Data")}
                      </h5>
                      <button
                        type="button"
                        onClick={handleResetTrialAccount}
                        disabled={isResettingTrialData}
                        className="form-btn form-btn-cancel w-full justify-center"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "12px",
                          borderRadius: "12px",
                          background: "#fff7ed",
                          color: "#c2410c",
                          border: "1px solid #fdba74",
                          fontWeight: 700,
                          cursor: isResettingTrialData
                            ? "not-allowed"
                            : "pointer",
                          opacity: isResettingTrialData ? 0.7 : 1,
                        }}
                      >
                        <IoTrashOutline size={18} />
                        {isResettingTrialData
                          ? t(
                            "settings.resetTrialLoading",
                            "Resetting account...",
                          )
                          : t("settings.resetTrialButton", "Reset Trial Account")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* Technical Support Section */}
        <div className="profile-card mt-8 ring-1 ring-blue-50 shadow-md">
          <div className="profile-card-head border-b border-slate-50 pb-4">
            <div className="profile-card-icon bg-blue-50 text-blue-600 shadow-sm">
              <IoSettingsOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1 className="text-slate-800 font-bold">
                {t("settings.supportTitle", "Technical Support")}
              </h1>
              <h4 className="text-slate-500 text-xs mt-1">
                {t(
                  "settings.supportDesc",
                  "Have a question or facing an issue? Reach out to our team.",
                )}
              </h4>
            </div>
          </div>

          <div className="profile-card-list p-4 flex flex-col gap-3">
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
                <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-0.5">
                  {t("settings.whatsapp", "WhatsApp Support")}
                </p>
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
                <p className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-0.5">
                  {t("settings.emailSupport", "Email Support")}
                </p>
              </div>
            </a>
          </div>
        </div>

        {/* Cancel / Suspend Account */}
        <div className="profile-card mt-8" style={{ borderColor: "#fecaca" }}>
          <div className="profile-card-head">
            <div
              className="profile-card-icon"
              style={{
                background: "#fee2e2",
                color: "#dc2626",
                boxShadow: "0 4px 12px rgba(220, 38, 38, 0.15)",
              }}
            >
              <IoExitOutline
                className="profile-icon"
                style={{ color: "#dc2626" }}
              />
            </div>
            <div className="profile-card-text">
              <h1 style={{ color: "#dc2626" }}>
                {t("settings.cancelTitle", "Cancel or Suspend Account")}
              </h1>
              <h4>
                {t(
                  "settings.cancelDesc",
                  "Need to pause or cancel your subscription? Contact us.",
                )}
              </h4>
            </div>
          </div>
          <div className="profile-card-list">
            <div className="profile-card-item" style={{ borderBottom: "none" }}>
              <a
                href={`https://wa.me/213671704995?text=${encodeURIComponent(i18n.language === "ar" ? "مرحباً، أريد تعليق حسابي أو إلغاء الاشتراك في Nexus. شكراً!" : "Hello, I would like to suspend my account or cancel my Nexus subscription. Thank you!")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="form-btn form-btn-cancel w-full justify-center no-underline"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "12px",
                  borderRadius: "12px",
                  background: "#fee2e2",
                  color: "#dc2626",
                  border: "1px solid #fca5a5",
                  fontWeight: 700,
                  cursor: "pointer",
                  textDecoration: "none",
                  transition: "all 0.2s",
                }}
              >
                <IoExitOutline size={18} />
                {t("settings.cancelBtn", "Cancel or Suspend Subscription")}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
