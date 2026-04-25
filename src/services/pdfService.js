import { formatMoney } from "./currencyUtils";

export const generateBusinessReport = async ({
  totalRevenue,
  totalAppointments,
  totalClients,
  avgOrderValue,
  grouthPercent,
  grouthMonthAppPercent,
  grouthMonthClPercent,
  grouthMonthlyAvg,
  currencySymbol,
  services,
  appointments,
  userName,
  t,
  lang = 'ar', // ✅ تم الإصلاح: الافتراضي هو العربية لدعم RTL
}) => {
  // ✅ تم الإصلاح: استبدال منطق jsPDF بـ window.print() لدعم الخطوط العربية و RTL بشكل كامل
  const isRtl = lang?.startsWith('ar');
  const dir = isRtl ? 'rtl' : 'ltr';
  
  const printWindow = window.open('', '_blank');
  
  if (!printWindow) {
    alert(t('reports.popupBlocked') || "Please allow popups to export PDF");
    return;
  }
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
        .page-padding { padding: 40px; }
        
        /* Premium Header */
        .header {
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          color: white;
          padding: 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 4px solid #2563eb;
        }
        .logo-section { display: flex; align-items: center; gap: 15px; }
        .logo-box {
          background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
          color: white;
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          font-size: 28px;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
        }
        .company-info h1 { margin: 0; font-size: 28px; letter-spacing: 2px; font-weight: 800; }
        .company-info p { margin: 5px 0 0; font-size: 12px; opacity: 0.8; letter-spacing: 1px; }
        .report-meta { text-align: ${isRtl ? 'left' : 'right'}; }
        .report-meta h2 { margin: 0; font-size: 18px; color: #3b82f6; text-transform: uppercase; }
        .report-meta p { margin: 5px 0 0; font-size: 11px; opacity: 0.7; }

        .section-title {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
          margin: 30px 0 15px;
          padding-bottom: 8px;
          border-bottom: 2px solid #f1f5f9;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .section-title::before {
          content: '';
          width: 4px;
          height: 18px;
          background: #2563eb;
          border-radius: 2px;
        }

        /* Stats Cards */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          margin-bottom: 30px;
        }
        .stat-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          padding: 20px;
          border-radius: 16px;
          position: relative;
          overflow: hidden;
        }
        .stat-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 4px;
          background: #2563eb;
          opacity: 0.1;
        }
        .stat-label { font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase; margin-bottom: 10px; }
        .stat-value { font-size: 22px; font-weight: 800; color: #0f172a; }
        .stat-growth {
          font-size: 11px;
          font-weight: 700;
          margin-top: 8px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .growth-up { color: #16a34a; }
        .growth-down { color: #dc2626; }

        /* Tables */
        .table-container { background: white; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #f8fafc; padding: 15px; text-align: ${isRtl ? 'right' : 'left'}; font-size: 11px; color: #64748b; font-weight: 800; text-transform: uppercase; }
        td { padding: 15px; font-size: 13px; border-top: 1px solid #f1f5f9; color: #334155; }
        tr:nth-child(even) { background: #fcfdfe; }
        
        .badge {
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
        }
        .badge-pending { background: #fef3c7; color: #d97706; }
        .badge-confirmed { background: #dcfce7; color: #16a34a; }
        .badge-cancelled { background: #fee2e2; color: #dc2626; }

        .footer {
          background: #f8fafc;
          padding: 30px 40px;
          margin-top: 40px;
          font-size: 11px;
          color: #94a3b8;
          display: flex;
          justify-content: space-between;
          border-top: 1px solid #e2e8f0;
        }

        @media print {
          .no-print { display: none; }
          .page-break { page-break-before: always; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo-section">
          <div class="logo-box">N</div>
          <div class="company-info">
            <h1>N E X U S</h1>
            <p>INTELLIGENT SCHEDULING SOLUTIONS</p>
          </div>
        </div>
        <div class="report-meta">
          <h2>${t("pdf.reportTitle")}</h2>
          <p>${t("pdf.generatedOn")}: ${new Date().toLocaleDateString(lang, { dateStyle: 'long' })}</p>
          <p>ID: #RP-${new Date().getTime().toString().slice(-6)}</p>
        </div>
      </div>
      
      <div class="page-padding">
        <div style="margin-bottom: 30px;">
          <p style="font-size: 10px; color: #64748b; font-weight: 800; margin-bottom: 5px; text-transform: uppercase;">Executive summary for</p>
          <h3 style="font-size: 20px; font-weight: 800; margin: 0; color: #0f172a;">${userName}</h3>
        </div>
        
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalRevenue")}</div>
            <div class="stat-value">${formatMoney(totalRevenue, currencySymbol, lang)}</div>
            <div class="stat-growth ${grouthPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${grouthPercent >= 0 ? '↑' : '↓'} ${Math.abs(grouthPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalAppointments")}</div>
            <div class="stat-value">${totalAppointments}</div>
            <div class="stat-growth ${grouthMonthAppPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${grouthMonthAppPercent >= 0 ? '↑' : '↓'} ${Math.abs(grouthMonthAppPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.totalClients")}</div>
            <div class="stat-value">${totalClients}</div>
            <div class="stat-growth ${grouthMonthClPercent >= 0 ? 'growth-up' : 'growth-down'}">
              ${grouthMonthClPercent >= 0 ? '↑' : '↓'} ${Math.abs(grouthMonthClPercent)}%
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${t("pdf.avgOrderValue")}</div>
            <div class="stat-value">${formatMoney(avgOrderValue, currencySymbol, lang)}</div>
            <div class="stat-growth ${grouthMonthlyAvg >= 0 ? 'growth-up' : 'growth-down'}">
              ${grouthMonthlyAvg >= 0 ? '↑' : '↓'} ${Math.abs(grouthMonthlyAvg)}%
            </div>
          </div>
        </div>
        
        <div class="section-title">${t("pdf.topServices")}</div>
        <div class="table-container">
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
              ${services.filter(s => (s.totalBookingCount || 0) > 0).sort((a,b) => b.totalBookingCount - a.totalBookingCount).slice(0, 8).map(s => `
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

        <div class="page-break"></div>
        <div class="page-padding">
          <div class="section-title">${t("appointments.title") || "Recent Appointments"}</div>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>${t("modal.fullName")}</th>
                  <th>${t("modal.date")}</th>
                  <th>${t("modal.serviceType")}</th>
                  <th>${t("reports.revenue")}</th>
                  <th>${t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                ${appointments.slice(0, 15).map(app => `
                  <tr>
                    <td style="font-weight: 600;">${app.name}</td>
                    <td>${app.date} <span style="color: #64748b; font-size: 11px;">${app.time}</span></td>
                    <td>${lang?.startsWith('ar') && app.service_ar ? app.service_ar : app.service}</td>
                    <td style="font-weight: 700;">${formatMoney(app.price || 0, currencySymbol, lang)}</td>
                    <td><span class="badge badge-${app.status || 'pending'}">${t(`status.${app.status || 'pending'}`) || (app.status || 'pending')}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
      <div class="footer">
        <div>NEXUS TECHNOLOGIES | nexustec.xyz | ${t("pdf.footerText") || "Confidential Executive Report"}</div>
        <div>&copy; ${new Date().getFullYear()}</div>
      </div>
      
      <script>
        window.onload = () => {
          setTimeout(() => {
            window.print();
            window.close();
          }, 800);
        };
      </script>
    </body>
    </html>
  `;
  
  printWindow.document.write(htmlContent);
  printWindow.document.close();
};



