import React, { useEffect, useState, useRef } from "react";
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
import ProSelect from "../ui/ProSelect";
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
  const { showToast } = useUiStore();
  const uid = useAuthStore((state) => state.user);
  const userInfo = uid.user;
  const bussinesUid = userInfo.bussinesUid;
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const user = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const [offers, setOffers] = useState([]);
  const [showForm, setShowForm] = useState(false);

  // Fetch services and offers when component mounts
  useEffect(() => {
    fetchService();
    offersApi
      .getAll()
      .then((data) => setOffers(Array.isArray(data) ? data : data?.data || []))
      .catch((err) => console.error("Failed to load offers:", err));
  }, [fetchService]);

  // Form state for new offer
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

  const formRef = useRef(null);

  // Initialize form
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
    fetchTotalUser(bussinesUid);
  });

  useEffect(() => {
    if (user?.offers) {
      setOffers(user.offers);
    }
  }, [user]);

  // Toggle day in weekly mode
  const toggleWeeklyDay = (day) => {
    setFormData((prev) => ({
      ...prev,
      weeklyDays: prev.weeklyDays.includes(day)
        ? prev.weeklyDays.filter((d) => d !== day)
        : [...prev.weeklyDays, day],
    }));
  };

  // Toggle service inclusion
  const toggleService = (serviceId) => {
    setFormData((prev) => ({
      ...prev,
      includedServices: prev.includedServices.includes(serviceId)
        ? prev.includedServices.filter((s) => s !== serviceId)
        : [...prev.includedServices, serviceId],
    }));
  };

  // Validate form
  const validateForm = () => {
    if (!formData.name.trim()) {
      showToast(t("offers.nameRequired", "Please enter offer name"), "error");
      return false;
    }
    if (formData.discountValue <= 0) {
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
      formData.discountValue > 100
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

  // Add new offer
  const handleAddOffer = async () => {
    if (!validateForm()) return;

    const payload = {
      name: formData.name,
      discountType: formData.discountType,
      discountValue: parseFloat(formData.discountValue),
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

    try {
      const created = await offersApi.create(payload);
      setOffers([...offers, created]);
      showToast(
        t("offers.addedSuccess", "Offer created successfully"),
        "success",
      );
      resetForm();
      setShowForm(false);
    } catch (err) {
      console.error("Failed to add offer:", err);
      showToast(t("offers.addError", "Failed to create offer"), "error");
    }
  };

  // Remove offer
  const handleRemoveOffer = async (offerId) => {
    try {
      await offersApi.delete(offerId);
      setOffers(offers.filter((o) => o.id !== offerId));
      showToast(
        t("offers.removedSuccess", "Offer deleted successfully"),
        "success",
      );
    } catch (err) {
      console.error("Failed to remove offer:", err);
      showToast(t("offers.removeError", "Failed to delete offer"), "error");
    }
  };

  // Toggle offer enabled
  const handleToggleOffer = async (offerId, enabled) => {
    try {
      const updated = await offersApi.toggle(offerId);
      setOffers(
        offers.map((o) =>
          o.id === offerId
            ? { ...o, enabled: updated?.enabled ?? !enabled }
            : o,
        ),
      );
    } catch (err) {
      console.error("Failed to toggle offer:", err);
      showToast(t("offers.updateError", "Failed to update offer"), "error");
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

  const formatDays = (offer) => {
    if (offer.dayType === "specific") {
      const date = new Date(offer.specificDate);
      return date.toLocaleDateString(
        i18n.language === "ar" ? "ar-JO" : "en-US",
      );
    }
    if (offer.dayType === "dateRange") {
      const start = new Date(offer.startDate).toLocaleDateString(
        i18n.language === "ar" ? "ar-JO" : "en-US",
      );
      const end = new Date(offer.endDate).toLocaleDateString(
        i18n.language === "ar" ? "ar-JO" : "en-US",
      );
      return `${start} - ${end}`;
    }
    if (offer.dayType === "promoCode") {
      return `${t("offers.promoCodeTitle", "Promo Code")}: ${offer.promoCode}`;
    }
    return (offer.weeklyDays || []).join(", ");
  };

  const getServiceNames = (serviceIds) => {
    if (!serviceIds || !Array.isArray(serviceIds)) return "";
    if (!services || !Array.isArray(services)) return serviceIds.join(", ");
    return serviceIds
      .map((id) => {
        const service = services.find((s) => s.id === id);
        if (!service) return id;
        return i18n.language?.startsWith("ar") && service.name_ar
          ? service.name_ar
          : service.name;
      })
      .join(", ");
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
              <h1>{t("offers.title", "Offers & Discounts")}</h1>
              <p>
                {t(
                  "offers.subtitle",
                  "Create and manage special discounts for specific days or weekly recurring offers",
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              if (showForm) resetForm();
            }}
            className="btn-add-offer"
          >
            <IoAddOutline /> {t("common.add", "Add")}
          </button>
        </div>

        {/* Add Offer Form */}
        {showForm && (
          <div className="offers-form-container">
            <div className="offers-form">
              {/* Form Title */}
              <h2>{t("offers.createNew", "Create New Offer")}</h2>

              {/* Offer Name */}
              <div className="form-group">
                <label>{t("offers.offerName", "Offer Name")} *</label>
                <input
                  type="text"
                  placeholder="e.g. Monday Special"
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
                  <label>{t("offers.discountType", "Discount Type")} *</label>
                  <select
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
                  <label>
                    {formData.discountType === "fixed_price"
                      ? t("offers.fixedPriceLabel", "Fixed Price")
                      : t("offers.discountValue", "Discount Value")}{" "}
                    *
                  </label>
                  <input
                    type="number"
                    min="0"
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
                    <p
                      className="form-hint"
                      style={{
                        marginTop: "0.4rem",
                        color: "#64748b",
                        fontSize: "0.82rem",
                      }}
                    >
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
                <label>{t("offers.dayType", "When to Apply")} *</label>
                <div className="day-type-toggle">
                  <button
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
                  <label>{t("offers.selectDate", "Select Date")} *</label>
                  <input
                    type="date"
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
                    <label>{t("offers.startDate", "Start Date")} *</label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) =>
                        setFormData({ ...formData, startDate: e.target.value })
                      }
                      className="form-input"
                    />
                  </div>
                  <div className="form-group">
                    <label>{t("offers.endDate", "End Date")} *</label>
                    <input
                      type="date"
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
                  <label>{t("offers.selectDays", "Select Days")} *</label>
                  <div className="days-grid">
                    {DAYS_OF_WEEK.map((day) => (
                      <button
                        key={day}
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
                  <label>
                    {t("offers.enterPromoCode", "Enter Promo Code")} *
                  </label>
                  <input
                    type="text"
                    value={formData.promoCode}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        promoCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="form-input"
                    placeholder="e.g. STUDENT15"
                  />
                  <p
                    className="form-hint"
                    style={{
                      marginTop: "0.5rem",
                      color: "#64748b",
                      fontSize: "0.85rem",
                    }}
                  >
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
                  {services && services.length > 0 ? (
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
                <label>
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
                <button onClick={handleAddOffer} className="btn-primary">
                  <IoCheckmarkOutline /> {t("common.create", "Create")}
                </button>
                <button
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="btn-secondary"
                >
                  <IoCloseOutline /> {t("common.cancel", "Cancel")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Offers List */}
        <div className="offers-list">
          {offers.length === 0 ? (
            <div className="empty-state">
              <IoCashOutline className="empty-icon" />
              <h3>{t("offers.noOffers", "No offers created yet")}</h3>
              <p>
                {t(
                  "offers.createFirst",
                  "Create your first offer to get started",
                )}
              </p>
            </div>
          ) : (
            <div className="offers-grid">
              {offers.map((offer) => (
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
                      onClick={() => handleToggleOffer(offer.id, offer.enabled)}
                      className="toggle-btn-card"
                      title={offer.enabled ? "Disable" : "Enable"}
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
                      <span className="value services-list">
                        {getServiceNames(offer.includedServices)}
                      </span>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="offer-card-footer">
                    <button
                      onClick={() => handleRemoveOffer(offer.id)}
                      className="btn-delete"
                      title={t("common.delete", "Delete")}
                    >
                      <IoTrashOutline /> {t("common.delete", "Delete")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Offers;
