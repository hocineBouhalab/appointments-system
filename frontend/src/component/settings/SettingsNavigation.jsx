import { createElement } from "react";
import {
  IoLayersOutline,
  IoPersonOutline,
  IoSettingsOutline,
  IoTimeOutline,
  IoLanguageOutline,
  IoPeopleOutline,
} from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { getTimezoneForCountry } from "../../services/serverTimeService";

const groupIcons = {
  "profile-booking": IoPersonOutline,
  "booking-experience": IoLayersOutline,
  schedule: IoTimeOutline,
  "account-support": IoSettingsOutline,
  "staff-accounts": IoPeopleOutline,
};

const SettingsNavigation = ({
  items,
  activeId,
  onSelect,
  isArabic,
  phoneCountry,
  currency,
}) => {
  const { i18n } = useTranslation();
  const normalizedCountry = String(phoneCountry || "SA").toUpperCase();
  const timezone = getTimezoneForCountry(normalizedCountry);
  const normalizedCurrency = String(currency || "SAR").toUpperCase();
  const displayCurrency = normalizedCurrency === "MAD" ? "MAD" : "SAR";

  const toggleLanguage = () => {
    i18n.changeLanguage(isArabic ? "en" : "ar");
  };

  return (
  <aside
    className="settings-navigation-shell"
    dir={isArabic ? "rtl" : "ltr"}
  >
    <nav
      className="settings-navigation-rail"
      aria-label={isArabic ? "أقسام الإعدادات" : "Settings sections"}
    >
      {items.map(({ id, label, description }) => (
        <button
          key={id}
          type="button"
          className={`settings-navigation-group ${activeId === id ? "is-active" : ""}`}
          aria-label={label}
          aria-current={activeId === id ? "page" : undefined}
          title={label}
          data-label={label}
          onClick={() => onSelect(id)}
        >
          {createElement(groupIcons[id], { "aria-hidden": true })}
          <span className="settings-navigation-label">{label}</span>
          {description && (
            <span className="settings-navigation-description">{description}</span>
          )}
        </button>
      ))}
    </nav>
    <div className="settings-navigation-meta" dir={isArabic ? "rtl" : "ltr"}>
      <div>
        <span>{isArabic ? "اللغة الافتراضية" : "Default language"}</span>
        <div className="settings-language-control">
          <strong>{isArabic ? "العربية" : "English"}</strong>
          <button
            type="button"
            className="settings-language-toggle"
            onClick={toggleLanguage}
            title={isArabic ? "Switch to English" : "التبديل إلى العربية"}
            aria-label={isArabic ? "Switch to English" : "التبديل إلى العربية"}
          >
            <IoLanguageOutline aria-hidden="true" />
            <span>{isArabic ? "EN" : "عربي"}</span>
          </button>
        </div>
      </div>
      <div>
        <span>{isArabic ? "المنطقة الزمنية" : "Timezone"}</span>
        <strong>{timezone}</strong>
      </div>
      <div>
        <span>{isArabic ? "العملة" : "Currency"}</span>
        <strong>{displayCurrency}</strong>
      </div>
    </div>
  </aside>
  );
};

export default SettingsNavigation;
