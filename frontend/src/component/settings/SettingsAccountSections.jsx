import {
  IoCallOutline,
  IoExitOutline,
  IoMailOutline,
  IoPeopleOutline,
  IoSettingsOutline,
  IoTrashOutline,
} from "react-icons/io5";

const SettingsAccountSections = ({
  enableClientMigration,
  enableAccountTrialReset,
  isMigratingClients,
  isResettingTrialData,
  handleMigratePublicClients,
  handleResetTrialAccount,
  isArabic,
  section,
  t,
}) => (
  <>
    {section === "data" &&
      (enableClientMigration || enableAccountTrialReset) && (
      <div
        id="data-management-settings"
        className="profile-card mt-8 ring-1 ring-amber-100 shadow-sm border-amber-50"
      >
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
          {enableClientMigration && (
            <div className="profile-card-item" style={{ borderBottom: "none" }}>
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
                    ? t("settings.migrateClientsLoading", "Syncing clients...")
                    : t(
                        "settings.migrateClientsButton",
                        "Sync Clients From Bookings",
                      )}
                </button>
              </div>
            </div>
          )}

          {enableAccountTrialReset && (
            <div
              className="profile-card-item"
              style={{
                borderTop: enableClientMigration ? "1px solid #f1f5f9" : "none",
                borderBottom: "none",
                marginTop: enableClientMigration ? "8px" : "0",
                paddingTop: enableClientMigration ? "16px" : "0",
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
                    cursor: isResettingTrialData ? "not-allowed" : "pointer",
                    opacity: isResettingTrialData ? 0.7 : 1,
                  }}
                >
                  <IoTrashOutline size={18} />
                  {isResettingTrialData
                    ? t("settings.resetTrialLoading", "Resetting account...")
                    : t("settings.resetTrialButton", "Reset Trial Account")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {section === "support" && (
      <>
      <div
        id="support-settings"
        className="profile-card ring-1 ring-blue-50 shadow-md"
      >
      <div className="profile-card-head border-b border-slate-50 pb-4">
        <div className="profile-card-icon settings-title-icon settings-title-icon-support">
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
          <IoExitOutline className="profile-icon" style={{ color: "#dc2626" }} />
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
            href={`https://wa.me/213671704995?text=${encodeURIComponent(isArabic ? "مرحباً، أريد تعليق حسابي أو إلغاء الاشتراك في Nexus. شكراً!" : "Hello, I would like to suspend my account or cancel my Nexus subscription. Thank you!")}`}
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
      </>
    )}
  </>
);

export default SettingsAccountSections;
