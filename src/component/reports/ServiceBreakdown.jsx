import React, { useMemo } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import "./servicebreakdown.css";
import useServiceStore from "../../store/serviceStore";
import { useTranslation } from "react-i18next";
import useAppointmentsStore from "../../store/appointmentsStore";
import { stringToColor } from "../../services/colorUtils";

const ServiceBreakdown = () => {
  const { t } = useTranslation();
  const services = useServiceStore((state) => state.services);
  const Appointments = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ استخدام كل البيانات للحسابات

  const breakdownData = useMemo(() => {
    if (!services || !Appointments) return [];

    return services.map((service, index) => {
      const count = Appointments.filter(app =>
        (app.serviceId === service.id || (app.service || "").toLowerCase() === (service.name || "").toLowerCase()) &&
        app.status === "confirmed"
      ).length;

      return {
        ...service,
        totalBookingCount: count,
        color: stringToColor(service.id || service.name)
      };
    }).filter(s => s.totalBookingCount > 0);
  }, [services, Appointments]);

  return (
    <div className="service-breakdown w-full h-full">
      <div className="sb-head">
        <h3>{t('reports.serviceBreakdownTitle', 'Service Breakdown')}</h3>
        <p>{t('reports.serviceBreakdownSubtitle', 'Bookings by service type')}</p>
      </div>
      <div className="sb-chart">
        <ResponsiveContainer width="100%" height="100%" debounce={150} >
          <PieChart>
            <Pie
              data={breakdownData}
              dataKey="totalBookingCount"
              nameKey="name"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={2}
              blendStroke
            >
              {breakdownData.map((entry) => {
                return (
                  <Cell
                    key={`cell-${entry.name}`}
                    fill={entry.color}
                    stroke="#fff"
                    strokeWidth={3}
                    style={{ outline: "none" }}
                  />
                );
              })}
            </Pie>
            <Tooltip
              cursor={{ fill: "rgba(226,232,240,0.35)" }}
              contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }}
              formatter={(value, name) => [`${value} ${t('reports.bookings', 'bookings')}`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="sb-legend">
        {breakdownData.map((entry) => {
          return (
            <div className="sb-legend-item" key={`legend-${entry.name}`}>
              <span
                className="sb-dot"
                style={{ backgroundColor: entry.color }}
              />
              <span className="sb-label">{entry.name.charAt(0).toUpperCase() + entry.name.slice(1)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ServiceBreakdown;
