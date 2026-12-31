import React, { useCallback, useEffect, useState } from "react";
import {
  IoAddOutline,
  IoTrashOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoCashOutline,
  IoTimeOutline,
  IoCheckmarkCircleOutline,
} from "react-icons/io5";
import "./offers.css";
import useServiceStore from "../../store/serviceStore";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";
import { offersApi } from "../../api/offersApi";
import { useTranslation } from "react-i18next";
import { formatMoney } from "../../services/currencyUtils";
import useAnalyticsStore from "../../store/analyticsStore";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const Offers = () => {
  const { t, i18n } = useTranslation();
  const { showToast, showConfirm } = useUiStore();
  const authUser = useAuthStore((state) => state.user);
  const businessUid = authUser?.businessUid;
  const services = useServiceStore((state) => state.services);
  const serviceLoadError = useServiceStore((state) => state.serviceLoadError);
  const isLoadingServices = useServiceStore(
    (state) => state.serviceListenerCount > 0,
  );
  const fetchService = useServiceStore((state) => state.fetchService);
  const user = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const [offers, setOffers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [isLoadingOffers, setIsLoadingOffers] = useState(true);
  const [offersLoadError, setOffersLoadError] = useState(false);
  const [isSavingOffer, setIsSavingOffer] = useState(false);
  const [isUpdatingOffer, setIsUpdatingOffer] = useState(false);
  const [expandedServices, setExpandedServices] = useState({});

  const [formData, setFormData] = useState({
    name: "",
    discountType: "percentage", // "percentage" or "fixed"
    discountValue: 10,
    dayType: "weekly", // "specific", "weekly", or "dateRange"
    specificDate: "",
    startDate: "",
    endDate: "",
    weeklyDays: [],
    promoCode: "",
    includedServices: [],
    enabled: true,
  });

  const resetForm = () => {
    setFormData({
      name: "",
      discountType: "percentage",
      discountValue: 10,
      dayType: "weekly",
      specificDate: "",
      startDate: "",
      endDate: "",
      weeklyDays: [],
      promoCode: "",
      includedServices: [],
      enabled: true,
    });
  };

  useEffect(() => {
    const unsubscribeServices = fetchService();
    const unsubscribeProfile = businessUid
      ? fetchTotalUser(businessUid)
      : undefined;

    return () => {
      if (typeof unsubscribeServices === "function") unsubscribeServices();
      if (typeof unsubscribeProfile === "function") unsubscribeProfile();
    };
  }, [businessUid, fetchService, fetchTotalUser]);

  const loadOffers = useCallback(async () => {
    setIsLoadingOffers(true);
    setOffersLoadError(false);
    try {
      const data = await offersApi.getAll();
      const loadedOffers = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : null;
      if (!loadedOffers) {
        throw new Error("Unexpected offers response");
      }
      setOffers(loadedOffers);
    } catch (err) {
      console.error("Failed to load offers:", err);
      setOffersLoadError(true);
    } finally {
      setIsLoadingOffers(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const toggleWeeklyDay = (day) => {
    setFormData((prev) => ({
      ...prev,
      weeklyDays: prev.weeklyDays.includes(day)
        ? prev.weeklyDays.filter((d) => d !== day)
        : [...prev.weeklyDays, day],
    }));
  };

  const toggleService = (serviceId) => {
    setFormData((prev) => ({
      ...prev,
      includedServices: prev.includedServices.includes(serviceId)
        ? prev.includedServices.filter((s) => s !== serviceId)
        : [...prev.includedServices, serviceId],
    }));
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      showToast(t("offers.nameRequired", "Please enter offer name"), "error");
      return false;
    }
    const discountValue = Number(formData.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      showToast(
        formData.discountType === "fixed_price"
          ? t(
              "offers.fixedPriceRequired",
              "Please enter a fixed price greater than 0",
            )
          : t(
              "offers.discountValueRequired",
              "Discount must be greater than 0",
            ),
        "error",
      );
      return false;
    }
    if (
      formData.discountType === "percentage" &&
      discountValue > 100
    ) {
      showToast(
        t("offers.invalidPercentage", "Percentage must be ≤ 100"),
        "error",
      );
      return false;
    }
    if (formData.dayType === "specific" && !formData.specificDate) {
      showToast(t("offers.dateRequired", "Please select a date"), "error");
      return false;
    }
    if (formData.dayType === "dateRange") {
      if (!formData.startDate || !formData.endDate) {
        showToast(
          t(
            "offers.dateRangeRequired",
            "Please select both start and end dates",
          ),
          "error",
        );
        return false;
      }
      if (formData.startDate > formData.endDate) {
        showToast(
          t(
            "offers.invalidDateRange",
            "End date must be after or equal to start date",
          ),
          "error",
        );
        return false;
      }
    }
    if (formData.dayType === "weekly" && formData.weeklyDays.length === 0) {
      showToast(
        t("offers.daysRequired", "Please select at least one day"),
        "error",
      );
      return false;
    }
    if (formData.dayType === "promoCode" && !formData.promoCode.trim()) {
      showToast(
        t("offers.promoCodeRequired", "Please enter a promo code"),
        "error",
      );
      return false;
    }
    if (formData.includedServices.length === 0) {
      showToast(
        t("offers.servicesRequired", "Please select at least one service"),
        "error",
      );
      return false;
    }
    return true;
  };

  const handleAddOffer = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const payload = {
      name: formData.name.trim(),
      discountType: formData.discountType,
      discountValue: Number(formData.discountValue),
      dayType: formData.dayType,
      specificDate:
        formData.dayType === "specific" ? formData.specificDate : null,
      startDate: formData.dayType === "dateRange" ? formData.startDate : null,
      endDate: formData.dayType === "dateRange" ? formData.endDate : null,
      weeklyDays: formData.dayType === "weekly" ? formData.weeklyDays : [],
      promoCode:
        formData.dayType === "promoCode"
          ? formData.promoCode.trim().toUpperCase()
          : null,
      includedServices: formData.includedServices,
      enabled: formData.enabled,
    };

    setIsSavingOffer(true);
    try {
      const created = await offersApi.create(payload);
      setOffers((currentOffers) => [...currentOffers, created]);
      showToast(
        t("offers.addedSuccess", "Offer created successfully"),
        "success",
      );
      resetForm();
      setShowForm(false);
    } catch (err) {
      console.error("Failed to add offer:", err);
      showToast(t("offers.addError", "Failed to create offer"), "error");
    } finally {
      setIsSavingOffer(false);
    }
  };

  const handleRemoveOffer = (offerId) => {
    showConfirm({
      title: t("offers.deleteConfirmTitle", "Delete this offer?"),
      text: t(
        "offers.deleteConfirmText",
        "This offer will be permanently deleted.",
      ),
      confirmButtonText: t("common.delete", "Delete"),
      cancelButtonText: t("common.cancel", "Cancel"),
      onConfirm: async () => {
        setIsUpdatingOffer(true);
        try {
          await offersApi.delete(offerId);
          setOffers((currentOffers) =>
            currentOffers.filter((offer) => offer.id !== offerId),
          );
          showToast(
            t("offers.removedSuccess", "Offer deleted successfully"),
            "success",
          );
        } catch (err) {
          console.error("Failed to remove offer:", err);
          showToast(t("offers.removeError", "Failed to delete offer"), "error");
        } finally {
          setIsUpdatingOffer(false);
        }
      },
    });
  };

  const handleToggleOffer = async (offerId, enabled) => {
    setIsUpdatingOffer(true);
    try {
      const updated = await offersApi.toggle(offerId);
      setOffers((currentOffers) =>
        currentOffers.map((offer) =>
          offer.id === offerId
            ? { ...offer, enabled: updated?.enabled ?? !enabled }
            : offer,
        ),
      );
    } catch (err) {
      console.error("Failed to toggle offer:", err);
      showToast(t("offers.updateError", "Failed to update offer"), "error");
    } finally {
      setIsUpdatingOffer(false);
    }
  };

  // Close form on Escape
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape" && showForm) {
        setShowForm(false);
        resetForm();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [showForm]);

  const formatDiscount = (offer) => {
    if (offer.discountType === "percentage") {
      return `${offer.discountValue}%`;
    }
    // Use system/user currency when showing fixed discounts or fixed prices
    const currency = user?.currency || "SAR";
    return formatMoney(offer.discountValue, currency);
  };

  const formatOfferDate = (value) => {
    if (!value) return "";
    const match = String(value).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return String(value);

    const [, year, month, day] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    const locale = i18n.language?.startsWith("ar")
      ? "ar-u-ca-gregory"
      : i18n.language || "en";
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
  };

  const formatDays = (offer) => {
    if (offer.dayType === "specific") {
      return formatOfferDate(offer.specificDate);
    }
    if (offer.dayType === "dateRange") {
      const start = formatOfferDate(offer.startDate);
      const end = formatOfferDate(offer.endDate);
      return `${start} - ${end}`;
    }
    if (offer.dayType === "promoCode") {
      return `${t("offers.promoCodeTitle", "Promo Code")}: ${offer.promoCode}`;
    }
    return (offer.weeklyDays || [])
      .map((day) =>
        t(`calendar.days.${day.toLowerCase()}`, day),
      )
      .join(", ");
  };

  const getServiceNames = (serviceIds) => {
    if (!serviceIds || !Array.isArray(serviceIds)) return [];
    if (!services || !Array.isArray(services)) return serviceIds;
    return serviceIds
      .map((id) => {
        const service = services.find((s) => s.id === id);
        if (!service) return id;
        return i18n.language?.startsWith("ar") && service.name_ar
          ? service.name_ar
          : service.name;
      });
  };

  return (
    <div className="offers-page">
      <div className="offers-container">
        {/* Header */}
        <div className="offers-header">
          <div className="offers-header-content">
            <div className="offers-icon">
              <IoCashOutline className="icon-lg" />
            </div>
            <div>
              <h1 className="app-page-title">{t("offers.title", "Offers & Discounts")}</h1>
              <p>
                {t(
                  "offers.subtitle",
                  "Create and manage special discounts for specific days or weekly recurring offers",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={showForm}
            aria-controls="offers-form"
            onClick={() => {
              setShowForm((current) => !current);
              if (showForm) resetForm();
            }}
            className="btn-add-offer offers-add-button"
          >
            <IoAddOutline /> {t("common.add", "Add")}
          </button>
        </div>

        {/* Add Offer Form */}
        {showForm && (
          <div className="offers-form-container">
            <form
              id="offers-form"
              className="offers-form"
              onSubmit={handleAddOffer}
            >
              {/* Form Title */}
              <h2 id="offers-form-title">
                {t("offers.createNew", "Create New Offer")}
              </h2>

              {/* Offer Name */}
              <div className="form-group">
                <label htmlFor="offer-name">
                  {t("offers.offerName", "Offer Name")} *
                </label>
                <input
                  id="offer-name"
                  type="text"
                  required
                  placeholder={t(
                    "offers.offerNamePlaceholder",
                    "e.g. Monday Special",
                  )}
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="form-input"
                />
              </div>

              {/* Discount Type & Value */}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="offer-discount-type">
                    {t("offers.discountType", "Discount Type")} *
                  </label>
                  <select
                    id="offer-discount-type"
                    value={formData.discountType}
                    onChange={(e) =>
                      setFormData({ ...formData, discountType: e.target.value })
                    }
                    className="form-input"
                  >
                    <option value="percentage">
                      {t("offers.percentage", "Percentage (%)")}
                    </option>
                    <option value="fixed">
                      {t("offers.fixed", "Fixed Discount")}
                    </option>
                    <option value="fixed_price">
                      {t("offers.fixedPrice", "Fixed Price")}
                    </option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="offer-discount-value">
                    {formData.discountType === "fixed_price"
                      ? t("offers.fixedPriceLabel", "Fixed Price")
                      : t("offers.discountValue", "Discount Value")}{" "}
                    *
                  </label>
                  <input
                    id="offer-discount-value"
                    type="number"
                    required
                    min="0"
                    step="any"
                    max={
                      formData.discountType === "percentage" ? 100 : undefined
                    }
                    value={formData.discountValue}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discountValue: e.target.value,
                      })
                    }
                    className="form-input"
                    placeholder={
                      formData.discountType === "fixed_price" ? "40" : "10"
                    }
                  />
                  {formData.discountType === "fixed_price" && (
                    <p className="form-hint">
                      {t(
                        "offers.fixedPriceHint",
                        "Selected services will be priced at this exact amount during the offer (e.g. 50 becomes 40).",
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Day Type Selection */}
              <div className="form-group">
                <span className="form-label">
                  {t("offers.dayType", "When to Apply")} *
                </span>
                <div
                  className="day-type-toggle"
                  role="group"
                  aria-label={t("offers.dayType", "When to Apply")}
                >
                  <button
                    type="button"
                    aria-pressed={formData.dayType === "specific"}
                    className={`toggle-btn ${formData.dayType === "specific" ? "active" : ""}`}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        dayType: "specific",
                        weeklyDays: [],
                      })
                    }
                  >
                    {t("offers.specificDate", "Specific Date")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={formData.dayType === "dateRange"}
                    className={`toggle-btn ${formData.dayType === "dateRange" ? "active" : ""}`}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        dayType: "dateRange",
                        weeklyDays: [],
                      })
                    }
                  >
                    {t("offers.dateRange", "Date Range")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={formData.dayType === "weekly"}
                    className={`toggle-btn ${formData.dayType === "weekly" ? "active" : ""}`}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        dayType: "weekly",
                        specificDate: "",
                      })
                    }
                  >
                    {t("offers.everyWeek", "Every Week")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={formData.dayType === "promoCode"}
                    className={`toggle-btn ${formData.dayType === "promoCode" ? "active" : ""}`}
                    onClick={() =>
                      setFormData({
                        ...formData,
                        dayType: "promoCode",
                        specificDate: "",
                        weeklyDays: [],
                      })
                    }
                  >
                    {t("offers.promoCode", "Promo Code")}
                  </button>
                </div>
              </div>

              {/* Specific Date Selection */}
              {formData.dayType === "specific" && (
                <div className="form-group">
                  <label htmlFor="offer-specific-date">
                    {t("offers.selectDate", "Select Date")} *
                  </label>
                  <input
                    id="offer-specific-date"
                    type="date"
                    required
                    value={formData.specificDate}
                    onChange={(e) =>
                      setFormData({ ...formData, specificDate: e.target.value })
                    }
                    className="form-input"
                  />
                </div>
              )}

              {/* Date Range Selection */}
              {formData.dayType === "dateRange" && (
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="offer-start-date">
                      {t("offers.startDate", "Start Date")} *
                    </label>
                    <input
                      id="offer-start-date"
                      type="date"
                      required
                      value={formData.startDate}
                      onChange={(e) =>
                        setFormData({ ...formData, startDate: e.target.value })
                      }
                      className="form-input"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="offer-end-date">
                      {t("offers.endDate", "End Date")} *
                    </label>
                    <input
                      id="offer-end-date"
                      type="date"
                      required
                      value={formData.endDate}
                      onChange={(e) =>
                        setFormData({ ...formData, endDate: e.target.value })
                      }
                      className="form-input"
                    />
                  </div>
                </div>
              )}

              {/* Weekly Days Selection */}
              {formData.dayType === "weekly" && (
                <div className="form-group">
                  <span className="form-label">
                    {t("offers.selectDays", "Select Days")} *
                  </span>
                  <div className="days-grid">
                    {DAYS_OF_WEEK.map((day) => (
                      <button
                        type="button"
                        key={day}
                        aria-pressed={formData.weeklyDays.includes(day)}
                        className={`day-btn ${
                          formData.weeklyDays.includes(day) ? "selected" : ""
                        }`}
                        onClick={() => toggleWeeklyDay(day)}
                      >
                        {t(
                          `calendar.days.${day.toLowerCase()}`,
                          day.substring(0, 3),
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Promo Code Selection */}
              {formData.dayType === "promoCode" && (
                <div className="form-group">
                  <label htmlFor="offer-promo-code">
                    {t("offers.enterPromoCode", "Enter Promo Code")} *
                  </label>
                  <input
                    id="offer-promo-code"
                    type="text"
                    required
                    value={formData.promoCode}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        promoCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="form-input"
                    placeholder={t(
                      "offers.promoCodePlaceholder",
                      "e.g. STUDENT15",
                    )}
                  />
                  <p className="form-hint">
                    {t(
                      "offers.promoCodeHint",
                      "Customers can enter this code during checkout to apply the discount",
                    )}
                  </p>
                </div>
              )}

              {/* Services Selection */}
              <div className="form-group">
                <label>{t("offers.selectServices", "Select Services")} *</label>
                <p className="form-hint">
                  {t(
                    "offers.servicesHint",
                    "Choose which services this discount applies to",
                  )}
                </p>
                <div className="services-grid">
                  {isLoadingServices && services.length === 0 ? (
                    <p className="offers-inline-message" role="status">
                      {t("offers.loadingServices", "Loading services...")}
                    </p>
                  ) : serviceLoadError && services.length === 0 ? (
                    <div className="offers-inline-message offers-error-message" role="alert">
                      <p>
                        {t("offers.servicesLoadError", "Unable to load services. Please try again.")}
                      </p>
                      <button
                        type="button"
                        className="offers-inline-retry"
                        onClick={fetchService}
                      >
                        {t("offers.retry", "Retry")}
                      </button>
                    </div>
                  ) : services && services.length > 0 ? (
                    services.map((service) => (
                      <label key={service.id} className="service-checkbox">
                        <input
                          type="checkbox"
                          checked={formData.includedServices.includes(
                            service.id,
                          )}
                          onChange={() => toggleService(service.id)}
                        />
                        <span className="service-name">
                          {i18n.language?.startsWith("ar") && service.name_ar
                            ? service.name_ar
                            : service.name}
                        </span>
                      </label>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      {t("offers.noServices", "No services available")}
                    </p>
                  )}
                </div>
              </div>

              {/* Enable/Disable Toggle */}
              <div className="form-group">
                <label className="offers-enable-label">
                  <input
                    type="checkbox"
                    checked={formData.enabled}
                    onChange={(e) =>
                      setFormData({ ...formData, enabled: e.target.checked })
                    }
                  />
                  <span>
                    {t("offers.enableOffer", "Enable this offer now")}
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="form-actions">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isSavingOffer}
                >
                  {isSavingOffer ? (
                    <span className="offers-button-spinner" aria-hidden="true" />
                  ) : (
                    <IoCheckmarkOutline />
                  )}
                  {t("common.create", "Create")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="btn-secondary"
                >
                  <IoCloseOutline /> {t("common.cancel", "Cancel")}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Offers List */}
        <div className="offers-list">
          {isLoadingOffers ? (
            <div className="offers-status-card" role="status">
              <span className="offers-loading-spinner" aria-hidden="true" />
              <span>{t("offers.loadingOffers", "Loading offers...")}</span>
            </div>
          ) : offersLoadError ? (
            <div className="offers-status-card offers-error-state" role="alert">
              <h3>{t("offers.loadError", "Could not load offers")}</h3>
              <p>{t("offers.loadErrorHint", "Check your connection and try again.")}</p>
              <button
                type="button"
                onClick={loadOffers}
                className="offers-retry-button"
              >
                {t("offers.retry", "Retry")}
              </button>
            </div>
          ) : offers.length === 0 ? (
            <div className="empty-state">
              <IoCashOutline className="empty-icon" />
              <h3>{t("offers.noOffers", "No offers created yet")}</h3>
              <p>
                {t(
                  "offers.createFirst",
                  "Create your first offer to get started",
                )}
              </p>
              <button
                type="button"
                className="offers-empty-action offers-add-button"
                onClick={() => setShowForm(true)}
              >
                <IoAddOutline /> {t("offers.createNew", "Create New Offer")}
              </button>
            </div>
          ) : (
            <div className="offers-grid">
              {offers.map((offer) => {
                const serviceNames = getServiceNames(offer.includedServices);
                const isServicesExpanded = Boolean(expandedServices[offer.id]);
                const visibleServiceNames = isServicesExpanded
                  ? serviceNames
                  : serviceNames.slice(0, 3);

                return (
                <div
                  key={offer.id}
                  className={`offer-card ${!offer.enabled ? "disabled" : ""}`}
                >
                  {/* Disable Badge */}
                  {!offer.enabled && (
                    <div className="offer-disabled-badge">
                      {t("common.disabled", "Disabled")}
                    </div>
                  )}

                  {/* Card Header */}
                  <div className="offer-card-header">
                    <h3>{offer.name}</h3>
                    <button
                      type="button"
                      aria-label={t(
                        offer.enabled ? "offers.disableOffer" : "offers.enableOfferAction",
                        offer.enabled ? "Disable offer" : "Enable offer",
                      )}
                      aria-pressed={Boolean(offer.enabled)}
                      onClick={() => handleToggleOffer(offer.id, offer.enabled)}
                      className="toggle-btn-card"
                      title={t(
                        offer.enabled ? "offers.disableOffer" : "offers.enableOfferAction",
                        offer.enabled ? "Disable offer" : "Enable offer",
                      )}
                      disabled={isUpdatingOffer}
                    >
                      {offer.enabled ? (
                        <IoCheckmarkCircleOutline />
                      ) : (
                        <IoCloseOutline />
                      )}
                    </button>
                  </div>

                  {/* Card Content */}
                  <div className="offer-card-body">
                    {/* Discount Display */}
                    <div className="offer-item">
                      <span className="label">
                        {offer.discountType === "fixed_price"
                          ? t("offers.fixedPriceShort", "Fixed Price")
                          : t("offers.discount", "Discount")}
                        :
                      </span>
                      <span
                        className={`value discount-badge ${offer.discountType === "fixed_price" ? "fixed-price-badge" : ""}`}
                      >
                        {formatDiscount(offer)}
                      </span>
                    </div>

                    {/* When to Apply */}
                    <div className="offer-item">
                      <span className="label">
                        {t("offers.applies", "Applies")}:
                      </span>
                      <span className="value">
                        <IoTimeOutline className="inline-icon" />{" "}
                        {formatDays(offer)}
                      </span>
                    </div>

                    {/* Services */}
                    <div className="offer-item">
                      <span className="label">
                        {t("offers.services", "Services")}:
                      </span>
                      <div className="value services-list">
                        <span>
                          {visibleServiceNames.join(", ") ||
                            t("common.noData", "No data available")}
                        </span>
                        {serviceNames.length > 3 && (
                          <button
                            type="button"
                            className="services-expand-button"
                            aria-expanded={isServicesExpanded}
                            onClick={() =>
                              setExpandedServices((current) => ({
                                ...current,
                                [offer.id]: !isServicesExpanded,
                              }))
                            }
                          >
                            {t(
                              isServicesExpanded
                                ? "offers.servicesShowLess"
                                : "offers.servicesShowMore",
                              isServicesExpanded ? "Show less" : "Show more",
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="offer-card-footer">
                    <button
                      type="button"
                      onClick={() => handleRemoveOffer(offer.id)}
                      className="btn-delete"
                      title={t("common.delete", "Delete")}
                      disabled={isUpdatingOffer}
                    >
                      <IoTrashOutline /> {t("common.delete", "Delete")}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Offers;
