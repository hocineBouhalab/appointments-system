import { Calendar, Clock } from "lucide-react";
import useAuthStore from "../../../store/useAuthStore";
import useAppointmentsStore from "../../../store/appointmentsStore";
import { useEffect } from "react";
import useClientsStore from "../../../store/clientsStore";
import { FaRegCheckCircle } from "react-icons/fa";
import { RiErrorWarningLine } from "react-icons/ri";
import { MdOutlineClose } from "react-icons/md";
import useAnalyticsStore from "../../../store/analyticsStore";
import { formatMoney } from "../../../services/currencyUtils";
import { useTranslation } from "react-i18next";


const AppointmentHistory = ({ number , appLength }) => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const appointemnts = useAppointmentsStore((state) => state.allDataForAnalytics);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClientbyNum = useClientsStore((state) => state.fetchClientbyNum);

  
  useEffect(() => {
    if (businessUid) {
      const unsub = fetchAppoint(businessUid);
      return () => unsub?.();
    }
  }, [businessUid, fetchAppoint]);
  
  const fetch = !number || !appointemnts
    ? []
    : (fetchClientbyNum(number, appointemnts) || []);


  if (!number)
    return (
      <div className="p-6 text-center text-gray-400">
        Loading client data...
      </div>
    );
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 w-full">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-800">
          {t('appointments.title', 'Appointment History')}
        </h2>
        <p className="text-sm text-gray-400">
          All appointments for this client
        </p>
      </div>

      {/* Scrollable Container */}
      <div className="overflow-x-auto appointments-table-container">
        <div className="min-w-[700px]">
          {/* Table Head */}
          <div className="grid grid-cols-[25%_40%_20%_15%] gap-4 text-sm text-[#747B88] font-medium border-b pb-3 mb-4">
            <span className="">{t('appointments.tableService', 'Service')}</span>
            <span className="">{t('appointments.tableAppointment', 'Date & Time')}</span>
            <span className="">{t('appointments.tableStatus', 'Status')}</span>
            <span className="text-right">{t('appointments.tableAmount', 'Amount')}</span>
          </div>

          {/* Rows */}
          <div className="space-y-4">
            {fetch.length === 0 && (
              <div className="text-center text-gray-400 py-6">
                No appointments yet {appLength != fetch.length && "its might be deleted"}
              </div>
            )}

            {fetch.map((app) => (
              <div
                key={app.id}
                className="grid grid-cols-[25%_40%_20%_15%] gap-4 items-center border-b last:border-none pb-4"
              >
                {/* Service */}
            <div className="font-medium text-gray-700">
              {i18n.language?.startsWith('ar') && (app.service_ar || app.serviceName_ar)
                ? (app.service_ar || app.serviceName_ar)
                : (app.service || app.serviceName || "Unknown")}
            </div>

            {/* Date & Time */}
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Calendar size={16} />
                <span>{app.date}</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock size={16} />
                <span>{app.time}</span>
              </div>
            </div>

            {/* Status */}
            <div>
              <span
                className={`px-3 flex justify-center gap-1.5 items-center w-25 py-1 text-xs rounded-full font-medium ${
                  app.status === "pending"
                    ? "bg-yellow-100 text-yellow-600"
                    : app.status === "confirmed"
                      ? "bg-green-100 text-green-600"
                      : "bg-gray-100 text-red-500"
                }`}
              >
                {app.status==="confirmed" ? <FaRegCheckCircle/> : app.status==="pending" ?<RiErrorWarningLine/> :  <MdOutlineClose/>} {app.status}
              </span>
            </div>

            {/* Amount */}
            <div className="text-right font-semibold text-gray-800">
              {formatMoney(app.price, userData?.currency, i18n.language)}
            </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  );
};

export default AppointmentHistory;
