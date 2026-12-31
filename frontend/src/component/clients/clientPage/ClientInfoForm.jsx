import { Calendar, Clock } from "lucide-react";
import { FaRegCheckCircle } from "react-icons/fa";
import { RiErrorWarningLine } from "react-icons/ri";
import { MdOutlineClose } from "react-icons/md";
import useAnalyticsStore from "../../../store/analyticsStore";
import { formatMoney } from "../../../services/currencyUtils";
import { getAppointmentServicesText } from "../../../services/appointmentDisplayUtils";
import { formatTimeTo12Hour } from "../../../services/timeUtils";
import { useTranslation } from "react-i18next";

const AppointmentHistory = ({ clientData }) => {
  const { t, i18n } = useTranslation();
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const appointments = Array.isArray(clientData?.appointments)
    ? clientData.appointments
    : [];
  const isArabic = i18n.language?.startsWith("ar");
  const locale = isArabic ? "ar-SA" : "en-US";

  const formatDate = (dateValue) => {
    if (!dateValue) return "—";
    const date = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateValue;
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getStatusLabel = (status) => {
    const labels = {
      confirmed: t("appointments.confirmed"),
      completed: t("clients.completed"),
      pending: t("appointments.pending"),
      cancelled: t("appointments.cancelled"),
    };
    return labels[status] || status || "—";
  };

  const getStatusIcon = (status) => {
    if (status === "confirmed" || status === "completed") {
      return <FaRegCheckCircle aria-hidden="true" />;
    }
    if (status === "pending") {
      return <RiErrorWarningLine aria-hidden="true" />;
    }
    return <MdOutlineClose aria-hidden="true" />;
  };

  if (!clientData?.id) {
    return (
      <div className="client-history-loading">
        {t("clients.loadingClient")}
      </div>
    );
  }

  return (
    <section className="client-history-panel">
      <div className="client-history-heading">
        <div>
          <h2>{t("clients.appointmentHistory")}</h2>
          <p>{t("clients.appointmentHistorySubtitle")}</p>
        </div>
        <span className="client-history-count">{appointments.length}</span>
      </div>

      {appointments.length === 0 ? (
        <div className="client-history-empty">
          {t("clients.noAppointmentHistory")}
        </div>
      ) : (
        <>
          <div className="client-history-table-wrap">
            <table className="client-history-table">
              <thead>
                <tr>
                  <th>{t("appointments.tableService")}</th>
                  <th>{t("clients.appointmentDateTime")}</th>
                  <th>{t("appointments.tableStatus")}</th>
                  <th>{t("appointments.tableAmount")}</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td className="client-history-service">
                      {getAppointmentServicesText(appointment, isArabic) || "—"}
                    </td>
                    <td>
                      <div className="client-history-date-time">
                        <span>
                          <Calendar aria-hidden="true" />
                          {formatDate(appointment.date)}
                        </span>
                        <span dir="ltr">
                          <Clock aria-hidden="true" />
                          {formatTimeTo12Hour(appointment.time, i18n.language) ||
                            "—"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`client-history-status ${appointment.status || "unknown"}`}
                      >
                        {getStatusIcon(appointment.status)}
                        {getStatusLabel(appointment.status)}
                      </span>
                    </td>
                    <td className="client-history-amount">
                      {formatMoney(
                        appointment.price,
                        userData?.currency,
                        i18n.language,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="client-history-mobile">
            {appointments.map((appointment) => (
              <article className="client-history-mobile-card" key={appointment.id}>
                <div className="client-history-mobile-top">
                  <div className="client-history-mobile-service">
                    <strong>
                      {getAppointmentServicesText(appointment, isArabic) || "—"}
                    </strong>
                    <span>{formatDate(appointment.date)}</span>
                  </div>
                  <span
                    className={`client-history-status ${appointment.status || "unknown"}`}
                  >
                    {getStatusIcon(appointment.status)}
                    {getStatusLabel(appointment.status)}
                  </span>
                </div>
                <div className="client-history-mobile-bottom">
                  <span dir="ltr">
                    <Clock aria-hidden="true" />
                    {formatTimeTo12Hour(appointment.time, i18n.language) || "—"}
                  </span>
                  <strong>
                    {formatMoney(
                      appointment.price,
                      userData?.currency,
                      i18n.language,
                    )}
                  </strong>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default AppointmentHistory;
