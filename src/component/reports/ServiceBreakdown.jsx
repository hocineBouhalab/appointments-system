import React from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import "./servicebreakdown.css";
import useServiceStore from "../../store/serviceStore";
import { useTranslation } from "react-i18next";

const ServiceBreakdown = () => {
  const { t } = useTranslation();
  const services = useServiceStore((state) => state.services);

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
              data={services}
              dataKey="totalBookingCount"
              nameKey="name"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={2}
              blendStroke
            >
              {services.map((entry, i) => {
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
        {services.map((entry, i) => {
          return (
            <div className="sb-legend-item" key={`legend-${entry.name}`}>
              <span
                className="sb-dot"
                style={{ backgroundColor: entry.color }}
              />
              <span className="sb-label">{entry.name.charAt(0).toUpperCase() + entry.name.slice(1) }</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ServiceBreakdown;
