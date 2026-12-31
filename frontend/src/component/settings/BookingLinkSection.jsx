import {
  IoCopyOutline,
  IoOpenOutline,
  IoLinkOutline,
} from "react-icons/io5";

const BookingLinkSection = ({ bookingUrl, onCopy, t }) => (
  <div
    id="booking-page-settings"
    className="profile-card preference-card booking-link-card"
  >
    <div className="profile-card-head">
      <div className="profile-card-icon settings-title-icon settings-title-icon-preferences">
        <IoLinkOutline className="profile-icon" aria-hidden="true" />
      </div>
      <div className="profile-card-text">
        <h1>{t("settings.publicBooking", "Public Booking Link")}</h1>
        <h4>
          {t(
            "settings.publicBookingDesc",
            "Share this link with clients to let them book appointments.",
          )}
        </h4>
      </div>
    </div>

    <div className="booking-link-row" dir="rtl">
      <div className="booking-link-value" dir="ltr">
        {bookingUrl}
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="booking-link-action"
      >
        <IoCopyOutline aria-hidden="true" />
        {t("common.copy", "Copy")}
      </button>
      <a
        className="booking-link-action"
        href={bookingUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        <IoOpenOutline aria-hidden="true" />
        {t("common.open", "Open")}
      </a>
    </div>
  </div>
);

export default BookingLinkSection;
