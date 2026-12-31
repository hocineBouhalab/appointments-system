import React, { useEffect } from "react";
import "./notification.css";
import { IoCloseOutline } from "react-icons/io5";
import { LuBell, LuInbox } from "react-icons/lu";
import useNotificationsStore from "../../store/notificationsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const NotificationPanel = () => {
  const { t } = useTranslation();
  const closeNotificationPanel = useNotificationsStore(
    (state) => state.closeNotificationPanel,
  );
  const notification = useNotificationsStore((state) => state.notification);
  const clearNotification = useNotificationsStore((state) => state.clearNotification);
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currencySymbol = getCurrencySymbol(userData?.currency);
  const notificationFiltred = notification.filter(
    (not) =>
      !user ||
      !not.uid ||
      not.uid === user.uid ||
      not.businessId === user.businessId ||
      not.businessId === user.businessUid ||
      not.uid === user.businessUid,
  );

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") closeNotificationPanel();
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [closeNotificationPanel]);

  return (
    <div
      className="p-notif-overlay"
      role="presentation"
      onClick={closeNotificationPanel}
    >
      <div
        className="p-notif-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-panel-title"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="p-notif-header">
          <div className="p-notif-title-area">
            <div className="p-notif-icon-bg">
              <LuBell size={20} aria-hidden="true" />
            </div>
            <div>
              <div className="p-notif-heading">
                <h2 id="notification-panel-title">
                  {t("notifications.activityLog")}
                </h2>
                {notificationFiltred.length > 0 && (
                  <span className="p-notif-count">
                    {notificationFiltred.length}
                  </span>
                )}
              </div>
              <p>{t('notifications.systemRecords')}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label={t("common.close", "Close")}
            title={t("common.close", "Close")}
            className="p-notif-close-circle cursor-pointer"
            onClick={closeNotificationPanel}
          >
            <IoCloseOutline size={24} />
          </button>
        </div>

        <div className="p-notif-list">
          {notificationFiltred && notificationFiltred.length > 0 ? (
            notificationFiltred.map((item) => (
              <div key={item.id} className="p-notif-card">
                <div className={`p-notif-status-bar ${item.type}`}></div>

                <div className="p-notif-card-body">
                  <div className="p-notif-card-header">
                    <h4>
                      {item.type === "gift_card"
                        ? t("notifications.newGiftCard", {
                            sender: item.clientName,
                          })
                        : item.title}
                    </h4>
                    <span className="p-notif-time-tag">
                      {item.time ||
                        (item.createdAt &&
                        Number.isFinite(Date.parse(item.createdAt))
                          ? new Date(item.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : item.timestamp)}
                    </span>
                  </div>

                  <p className="p-notif-desc">
                    {item.icon}{" "}
                    {item.type === "gift_card"
                      ? t("notifications.giftCardPurchase")
                      : item.type === "service"
                        ? t("notifications.serviceName")
                        : t("notifications.transactionFor")}{" "}
                    {item.type !== "gift_card" && <b>{item.clientName}</b>}
                    {item.serviceNames && (
                      <span className="p-notif-services-sub">
                        ✨ {item.serviceNames}
                      </span>
                    )}
                    {item.amount && ` ${t('notifications.withAmount', { symbol: currencySymbol, amount: item.amount })}`}
                  </p>

                  <div className="p-notif-footer">
                    <span className={`p-badge ${item.type}`}>
                      {item.type === "gift_card"
                        ? t("notifications.giftCardType")
                        : item.type.charAt(0).toUpperCase() +
                          item.type.slice(1)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-empty-state">
              <div className="p-empty-icon">
                <LuInbox size={34} aria-hidden="true" />
              </div>
              <h3>{t('notifications.emptyTitle')}</h3>
              <p>
                {t('notifications.emptyDesc')}
              </p>
            </div>
          )}
        </div>

        {notificationFiltred.length > 0 && (
          <div className="p-notif-footer-panel">
            <button
              type="button"
              className="p-clear-all"
              onClick={clearNotification}
            >
              {t('notifications.clearAll')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationPanel;
