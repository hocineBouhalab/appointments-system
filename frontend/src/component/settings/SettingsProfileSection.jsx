import {
  IoCallOutline,
  IoCameraOutline,
  IoCheckmarkOutline,
  IoLocationOutline,
  IoMailOutline,
  IoTrashOutline,
} from "react-icons/io5";

const SettingsProfileSection = ({
  t,
  user,
  userInfo,
  isArabic,
  isDragging,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  fileInputRef,
  handlePhotoUpload,
  photoPreview,
  isProcessingPhoto,
  isSavingProfile,
  handleRemovePhoto,
  editBrandDescription,
  setEditBrandDescription,
  editBusinessName,
  setEditBusinessName,
  editPhone,
  setEditPhone,
  editGoogleMapsUrl,
  setEditGoogleMapsUrl,
  editBusinessAddress,
  setEditBusinessAddress,
  handleSaveProfile,
}) => {
  const subscriptionPlan =
    user?.subscriptionPlan || userInfo?.subscriptionPlan;
  const subscriptionExpiresAt =
    user?.subscriptionExpiresAt || userInfo?.subscriptionExpiresAt;
  const parsedExpiry = subscriptionExpiresAt
    ? new Date(subscriptionExpiresAt)
    : null;
  const formattedExpiry =
    parsedExpiry && !Number.isNaN(parsedExpiry.getTime())
      ? new Intl.DateTimeFormat(
          isArabic ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
          {
            year: "numeric",
            month: "short",
            day: "numeric",
          },
        ).format(parsedExpiry)
      : t("settings.notProvided", "Not provided");

  return (
  <div id="profile-settings" className="profile-card">
    <div className="profile-photo-section">
      <div className="profile-photo-wrapper">
        <div
          className={`profile-photo-dropzone ${isDragging ? "dragging" : ""} ${photoPreview ? "has-photo" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={user?.name || t("settings.salonName", "Salon logo")}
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
              {photoPreview
                ? t("settings.changePhoto", "Change")
                : t("settings.uploadPhoto", "Upload")}
            </span>
          </div>
          {(isProcessingPhoto || isSavingProfile) && (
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
          onChange={(e) => {
            handlePhotoUpload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {photoPreview && (
          <button
            type="button"
            className="photo-action-btn remove-btn profile-photo-remove"
            onClick={handleRemovePhoto}
            disabled={isProcessingPhoto || isSavingProfile}
          >
            <IoTrashOutline size={14} />
            {t("common.delete", "Remove")}
          </button>
        )}
      </div>
      <div className="profile-photo-info">
        <div className="business-profile-field">
          <label className="business-profile-field-label">
            {t("settings.salonName", "Salon name")}
          </label>
          <input
            type="text"
            value={editBusinessName}
            onChange={(e) => setEditBusinessName(e.target.value)}
            className="form-input business-profile-name-input"
            placeholder={t("settings.salonNamePlaceholder", "Enter salon name")}
            disabled={isSavingProfile}
          />
        </div>

        <div className="business-profile-description">
          <label className="business-profile-field-label">
            {t("settings.brandDescription", "Salon description")}
          </label>
          <textarea
            value={editBrandDescription}
            onChange={(e) => setEditBrandDescription(e.target.value)}
            className="form-input business-profile-description-input"
            placeholder={t(
              "settings.brandDescriptionPlaceholder",
              "Write a short description about your salon or services...",
            )}
            disabled={isSavingProfile}
          />
        </div>

        <div className="business-profile-phone">
          <label className="business-profile-field-label">
            {t("settings.phone", "Phone")}
          </label>
          <div className="business-profile-phone-input">
            <IoCallOutline aria-hidden="true" />
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              className="form-input"
              placeholder={t("settings.phonePlaceholder", "966xxxxxxxxx")}
              disabled={isSavingProfile}
              dir="ltr"
            />
          </div>
        </div>

        <div className="business-profile-description">
          <label className="business-profile-field-label">
            {t("settings.address", "Full salon address")}
          </label>
          <textarea
            value={editBusinessAddress}
            onChange={(event) => setEditBusinessAddress(event.target.value)}
            className="form-input business-profile-description-input"
            placeholder={t(
              "settings.addressPlaceholder",
              "Enter the complete street address",
            )}
            rows={2}
            disabled={isSavingProfile}
          />
          <p className="profile-photo-hint">
            {t(
              "settings.addressHint",
              "This address appears on your public salon card.",
            )}
          </p>
        </div>

        <div className="business-profile-maps">
          <label className="business-profile-field-label">
            {t("settings.googleMapsUrl", "Google Maps location")}
          </label>
          <div className="business-profile-maps-input">
            <IoLocationOutline aria-hidden="true" />
            <input
              type="url"
              value={editGoogleMapsUrl}
              onChange={(event) => setEditGoogleMapsUrl(event.target.value)}
              className="form-input"
              placeholder="https://maps.google.com/..."
              disabled={isSavingProfile}
              dir="ltr"
            />
          </div>
          <p className="profile-photo-hint">
            {t(
              "settings.googleMapsHint",
              "Paste the regular Google Maps location link; it will be displayed here and linked on the booking page.",
            )}
          </p>
        </div>

        <p className="profile-photo-hint">
          {t("settings.photoHint", "JPG, PNG or WebP. Max 5MB.")}
        </p>
        <button
          type="button"
          className="form-btn form-btn-save profile-save-btn"
          onClick={handleSaveProfile}
          disabled={isSavingProfile || isProcessingPhoto}
        >
          <IoCheckmarkOutline />
          {isSavingProfile
            ? t("settings.saving", "Saving...")
            : t("common.save", "Save")}
        </button>
      </div>
    </div>

    <div className="profile-card-list">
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

      <div className="profile-card-item">
        <div className="item-left">
          <div className="item-text">
            <span className="item-label">
              {t("settings.subscriptionPlan", "Subscription type")}
            </span>
          </div>
        </div>
        <div className="item-right">
          <span className="item-value">
            {subscriptionPlan
              ? t(`settings.subscriptionTypes.${subscriptionPlan}`, subscriptionPlan)
              : t("settings.notProvided", "Not provided")}
          </span>
        </div>
      </div>

      <div className="profile-card-item last-item">
        <div className="item-left">
          <div className="item-text">
            <span className="item-label">
              {t("settings.subscriptionExpiry", "Expiration date")}
            </span>
          </div>
        </div>
        <div className="item-right">
          <span className="item-value">{formattedExpiry}</span>
        </div>
      </div>
    </div>
  </div>
  );
};

export default SettingsProfileSection;
