import {
  IoCashOutline,
  IoLanguageOutline,
  IoNotificationsOutline,
  IoPeopleOutline,
  IoSettingsOutline,
  IoTimeOutline,
} from "react-icons/io5";
import ProSelect from "../ui/ProSelect";

const SettingsPreferencesSection = ({
  user,
  useFixedInterval,
  use12HourFormat,
  useWorkerFilter,
  promoCodeEnabled,
  slotInterval,
  handleCurrencyChange,
  handlePhoneCountryChange,
  handleNotificationsChange,
  handleUseFixedIntervalChange,
  handleUse12HourFormatChange,
  handleUseWorkerFilterChange,
  handlePromoCodeEnabledChange,
  handleSlotIntervalChange,
  t,
}) => (
  <div id="booking-preferences" className="profile-card preference-card">
    <div className="profile-card-head">
      <div className="profile-card-icon settings-title-icon settings-title-icon-preferences">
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
            <span className="item-label">{t("settings.useWorkerFilter")}</span>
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
);

export default SettingsPreferencesSection;
