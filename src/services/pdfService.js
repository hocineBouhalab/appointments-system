import { formatMoney } from "./currencyUtils";

export const generateBusinessReport = async ({
  totalRevenue,
  totalAppointments,
  totalClients,
  avgOrderValue,
  growthPercent,
  growthMonthAppPercent,
  growthMonthClPercent,
  growthMonthlyAvg,
  currencySymbol,
  services,
  userName,
  photoURL,
  businessName,
  startDate,
  endDate,
  appointmentsStats,
  revenueHistory,
  t,
  lang = 'ar',
}) => {
  const isRtl = lang?.startsWith('ar');
  const dir = isRtl ? 'rtl' : 'ltr';

  const printWindow = window.open('', '_blank');

  if (!printWindow) {
    alert(t('reports.popupBlocked') || "Please allow popups to export PDF");
    return;
  }

  // Generate SVG Chart for Revenue
  const generateChart = (data) => {
    if (!data || data.length === 0) return '';
    const width = 800;
    const height = 200;
    const padding = 40;
    const maxRevenue = Math.max(...data.map(d => d.revenue), 100);
    
    const points = data.map((d, i) => {
      const x = padding + (i * (width - 2 * padding) / (data.length - 1));
      const y = height - padding - (d.revenue * (height - 2 * padding) / maxRevenue);
      return `${x},${y}`;
    }).join(' ');

    const areaPoints = `${padding},${height - padding} ${points} ${width - padding},${height - padding}`;

    return `
      <svg viewBox="0 0 ${width} ${height}" style="width: 100%; height: auto;">
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:0.2" />
            <stop offset="100%" style="stop-color:#3b82f6;stop-opacity:0" />
          </linearGradient>
        </defs>
        <polyline fill="url(#grad)" points="${areaPoints}" />
        <polyline fill="none" stroke="#3b82f6" stroke-width="3" points="${points}" />
        ${data.filter((_, i) => i % 5 === 0 || i === data.length - 1).map((d, i, arr) => {
          const x = padding + (data.indexOf(d) * (width - 2 * padding) / (data.length - 1));
          return `<text x="${x}" y="${height - 5}" font-size="10" fill="#64748b" text-anchor="middle">${d.date.split('-').slice(1).join('/')}</text>`;
        }).join('')}
      </svg>
    `;
  };

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="${lang}" dir="${dir}">
    <head>
      <meta charset="UTF-8">
      <title>${t("pdf.reportTitle")}</title>
      <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
      <style>
        @page { size: A4; margin: 0; }
        body {
          font-family: 'Tajawal', sans-serif;
          margin: 0;
          padding: 0;
          color: #1e293b;
          background: white;
          -webkit-print-color-adjust: exact;
        }
        .page-padding { padding: 30px 40px; }
        
        .header {
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          color: white;
          padding: 30px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 4px solid #2563eb;
        }
        .logo-section { display: flex; align-items: center; gap: 15px; }
        .logo-img {
          width: 60px;
          height: 60px;
          border-radius: 12px;
          object-fit: cover;
          border: 2px solid #3b82f6;
        }
        .logo-box {
          background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
          color: white;
          width: 60px;
          height: 60px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          font-size: 28px;
          border-radius: 12px;
        }
        .company-info h1 { margin: 0; font-size: 24px; font-weight: 800; }
        .company-info p { margin: 2px 0 0; font-size: 11px; opacity: 0.8; }
        .report-meta { text-align: ${isRtl ? 'left' : 'right'}; }
        .report-meta h2 { margin: 0; font-size: 18px; color: #3b82f6; text-transform: uppercase; }
        .report-meta p { margin: 5px 0 0; font-size: 11px; opacity: 0.7; }

        .section-title {
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          margin: 25px 0 15px;
          padding-bottom: 8px;
          border-bottom: 2px solid #f1f5f9;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .section-title::before {
          content: '';
          width: 4px;
          height: 16px;
          background: #2563eb;
          border-radius: 2px;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 15px;
          margin-bottom: 20px;
        }
        .stat-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          padding: 15px;
          border-radius: 12px;
        }
        .stat-label { font-size: 9px; color: #64748b; font-weight: 800; text-transform: uppercase; margin-bottom: 8px; }
        .stat-value { font-size: 18px; font-weight: 800; color: #0f172a; }
        .stat-growth {
          font-size: 10px;
          font-weight: 700;
          margin-top: 5px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .growth-up { color: #16a34a; }
        .growth-down { color: #dc2626; }

        .summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 15px;
          margin-top: 10px;
        }
        .summary-card {
          padding: 15px;
          border-radius: 12px;
          text-align: center;
          border: 1px solid #e2e8f0;
        }
        .summary-count { font-size: 20px; font-weight: 800; display: block; }
        .summary-label { font-size: 10px; color: #64748b; font-weight: 700; }
        .bg-blue { background: #eff6ff; border-color: #dbeafe; color: #2563eb; }
        .bg-green { background: #f0fdf4; border-color: #dcfce7; color: #16a34a; }
        .bg-red { background: #fef2f2; border-color: #fee2e2; color: #dc2626; }
        .bg-amber { background: #fffbeb; border-color: #fef3c7; color: #d97706; }

        .chart-container {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 20px;
          margin-top: 10px;
        }

        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th { background: #f8fafc; padding: 12px; text-align: ${isRtl ? 'right' : 'left'}; font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase; }
        td { padding: 12px; font-size: 12px; border-top: 1px solid #f1f5f9; color: #334155; }
        tr:nth-child(even) { background: #fcfdfe; }

        .footer {
          background: #f8fafc;
          padding: 20px 40px;
          margin-top: 30px;
          font-size: 10px;
          color: #94a3b8;
          display: flex;
          justify-content: space-between;
          border-top: 1px solid #e2e8f0;
        }

        @media print {
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo-section">
          ${photoURL ? `<img src="${photoURL}" class="logo-img" />` : `<div class="logo-box">${businessName ? businessName[0].toUpperCase() : 'N'}</div>`}
          <div class="company-info">
            <h1>${businessName || 'N E X U S'}</h1>
            <p>${t("pdf.period") || "Report Period"}: ${startDate} ${t("common.to") || "to"} ${endDate}</p>
          </div>
        </div>
        <div class="report-meta">
          <h2>${t("pdf.reportTitle")}</h2>
          <p>${t("pdf.generatedOn")}: ${new Date().toLocaleDateString(lang, { dateStyle: 'long' })}</p>
          <p>ID: #RP-${new Date().getTime().toString().slice(-6)}</p>
        </div>
      </div>
      
      <div class="page-padding">
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalRevenue")}</div>
            <div class="stat-value">${formatMoney(totalRevenue, currencySymbol, lang)}</div>
            <div class="stat-growth ${growthPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${growthPercent >= 0 ? '↑' : '↓'} ${Math.abs(growthPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalAppointments")}</div>
            <div class="stat-value">${totalAppointments}</div>
            <div class="stat-growth ${growthMonthAppPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${growthMonthAppPercent >= 0 ? '↑' : '↓'} ${Math.abs(growthMonthAppPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalClients")}</div>
            <div class="stat-value">${totalClients}</div>
            <div class="stat-growth ${growthMonthClPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${growthMonthClPercent >= 0 ? '↑' : '↓'} ${Math.abs(growthMonthClPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.avgOrderValue")}</div>
            <div class="stat-value">${formatMoney(avgOrderValue, currencySymbol, lang)}</div>
            <div class="stat-growth ${growthMonthlyAvg >= 0 ? 'growth-up' : 'growth-down'}">
              ${growthMonthlyAvg >= 0 ? '↑' : '↓'} ${Math.abs(growthMonthlyAvg)}%
            </div>
          </div>
        </div>

        <div class="section-title">${t("pdf.appointmentsSummary") || "Appointments Summary"}</div>
        <div class="summary-grid">
          <div class="summary-card bg-blue">
            <span class="summary-count">${appointmentsStats.total}</span>
            <span class="summary-label">${t("pdf.total") || "Total"}</span>
          </div>
          <div class="summary-card bg-green">
            <span class="summary-count">${appointmentsStats.confirmed}</span>
            <span class="summary-label">${t("pdf.confirmed") || "Confirmed"}</span>
          </div>
          <div class="summary-card bg-amber">
            <span class="summary-count">${appointmentsStats.pending}</span>
            <span class="summary-label">${t("pdf.pending") || "Pending"}</span>
          </div>
          <div class="summary-card bg-red">
            <span class="summary-count">${appointmentsStats.cancelled}</span>
            <span class="summary-label">${t("pdf.cancelled") || "Cancelled"}</span>
          </div>
        </div>

        <div class="section-title">${t("pdf.revenueEvolution") || "Revenue Evolution (Last 30 Days)"}</div>
        <div class="chart-container">
          ${generateChart(revenueHistory)}
        </div>
        
        <div class="section-title">${t("pdf.topServices")}</div>
        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <table>
            <thead>
              <tr>
                <th>${t("pdf.serviceName")}</th>
                <th>${t("pdf.bookings")}</th>
                <th>${t("pdf.revenue")}</th>
                <th>${t("services.price")}</th>
              </tr>
            </thead>
            <tbody>
              ${services.filter(s => (s.totalBookingCount || 0) > 0).sort((a, b) => b.totalBookingCount - a.totalBookingCount).map(s => `
                <tr>
                  <td style="font-weight: 700;">${lang?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}</td>
                  <td>${s.totalBookingCount}</td>
                  <td style="font-weight: 700; color: #2563eb;">${formatMoney(s.totalBookingPrice || 0, currencySymbol, lang)}</td>
                  <td>${formatMoney(s.price || 0, currencySymbol, lang)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
      
      <div class="footer">
        <div>${businessName || 'NEXUS'} | ${t("pdf.footerText") || "Confidential Executive Report"}</div>
        <div>&copy; ${new Date().getFullYear()}</div>
      </div>
      
      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
            window.close();
          }, 1000);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.write(htmlContent);
  printWindow.document.close();
};



