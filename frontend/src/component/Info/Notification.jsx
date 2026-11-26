import React from "react";
import "./notification.css";
import { IoCloseOutline } from "react-icons/io5";
import useNotificationsStore from "../../store/notificationsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const NotificationPanel = () => {
  const { t } = useTranslation();
  const ToggleNotification = useNotificationsStore((state) => state.ToggleNotification);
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

  return (
    <div className="p-notif-overlay" data-aos="fade">
      <div className="p-notif-panel" data-aos="fade-left" data-aos-delay="60">
        {/* Header */}
        <div className="p-notif-header">
          <div className="p-notif-title-area">
            <div className="p-notif-icon-bg">🔔</div>
            <div>
              <h2>{t('notifications.activityLog')}</h2>
              <p>{t('notifications.systemRecords')}</p>
            </div>
          </div>
          <button
            className="p-notif-close-circle cursor-pointer"
            onClick={() => {
              ToggleNotification();
            }}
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
                    <h4>{item.title}</h4>
                    <span className="p-notif-time-tag">
                      {item.time || item.timestamp}
                    </span>
                  </div>

                  <p className="p-notif-desc">
                    {item.icon} { item.type === "service" ? t('notifications.serviceName') : t('notifications.transactionFor')} <b>{item.clientName}</b>
                    {item.serviceNames && (
                      <span className="p-notif-services-sub">
                        ✨ {item.serviceNames}
                      </span>
                    )}
                    {item.amount && ` ${t('notifications.withAmount', { symbol: currencySymbol, amount: item.amount })}`}
                  </p>

                  <div className="p-notif-footer">
                    <span className={`p-badge ${item.type}`}>
                      {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-empty-state">
              <div className="p-empty-icon">📂</div>
              <h3>{t('notifications.emptyTitle')}</h3>
              <p>
                {t('notifications.emptyDesc')}
              </p>
            </div>
          )}
        </div>

        {notification?.length > 0 && (
          <div className="p-notif-footer-panel">
            <button className="p-clear-all" onClick={() => clearNotification()}>
              {t('notifications.clearAll')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationPanel;
