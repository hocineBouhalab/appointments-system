import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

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
}) => {
  const doc = new jsPDF("p", "mm", "a4");
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let y = margin;

  // Colors
  const primaryColor = [15, 23, 42]; // Sophisticated Slate Dark
  const accentColor = [37, 99, 235]; // Professional Blue
  const darkColor = [15, 23, 42];
  const grayColor = [100, 116, 139];
  const lightBg = [248, 250, 252];
  const borderCol = [226, 232, 240];

  // ── Top Accent Bar ──
  doc.setFillColor(...accentColor);
  doc.rect(0, 0, pageWidth, 4, "F");

  // ── Premium Header ──
  y = 20;

  // Logo Square Icon
  doc.setFillColor(...primaryColor);
  doc.roundedRect(margin, y, 11, 11, 2, 2, "F");
  
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.text("N", margin + 5.5, y + 8, { align: "center" });

  // Company Name
  doc.setFontSize(22);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text("N E X U S", margin + 16, y + 8);

  // Report Label (Right side)
  doc.setFontSize(12);
  doc.setTextColor(...accentColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.reportTitle").toUpperCase().replace("REPORT", "EXECUTIVE SUMMARY"), pageWidth - margin, y + 4, { align: "right" });

  // Date
  doc.setFontSize(9);
  doc.setTextColor(...grayColor);
  doc.setFont("helvetica", "normal");
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  doc.text(`${t("pdf.generatedOn")}: ${today}`, pageWidth - margin, y + 9, { align: "right" });

  // Divider Line
  y += 18;
  doc.setDrawColor(...borderCol);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  
  y += 8;

  // Prepared for Text
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text("PREPARED FOR", margin, y);
  doc.setFontSize(10);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(userName, margin, y + 5);

  y += 15;

  // ── Summary Cards ──
  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text("PERFORMANCE OVERVIEW", margin, y);
  y += 6;

  const cardWidth = (pageWidth - margin * 2 - 15) / 4;
  const cardHeight = 28;
  const cards = [
    {
      label: t("pdf.totalRevenue"),
      value: `${currencySymbol}${(totalRevenue || 0).toLocaleString()}`,
      growth: `${grouthPercent > 0 ? "+" : ""}${grouthPercent || 0}%`,
    },
    {
      label: t("pdf.totalAppointments"),
      value: `${totalAppointments}`,
      growth: `${grouthMonthAppPercent > 0 ? "+" : ""}${grouthMonthAppPercent || 0}%`,
    },
    {
      label: t("pdf.totalClients"),
      value: `${totalClients}`,
      growth: `${grouthMonthClPercent > 0 ? "+" : ""}${grouthMonthClPercent || 0}%`,
    },
    {
      label: t("pdf.avgOrderValue"),
      value: `${currencySymbol}${avgOrderValue || 0}`,
      growth: `${grouthMonthlyAvg > 0 ? "+" : ""}${grouthMonthlyAvg || 0}%`,
    },
  ];

  cards.forEach((card, i) => {
    const x = margin + i * (cardWidth + 5);

    // Card background & Border
    doc.setDrawColor(...borderCol);
    doc.setFillColor(...lightBg);
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2, "FD");

    // Label
    doc.setFontSize(7);
    doc.setTextColor(...grayColor);
    doc.setFont("helvetica", "bold");
    doc.text(card.label.toUpperCase(), x + 4, y + 8);

    // Value
    doc.setFontSize(15);
    doc.setTextColor(...darkColor);
    doc.setFont("helvetica", "bold");
    doc.text(card.value, x + 4, y + 17);

    // Growth Pill
    const isPositive = card.growth.startsWith("+");
    const pillBg = isPositive ? [220, 252, 231] : [254, 226, 226];
    const textColor = isPositive ? [22, 163, 74] : [220, 38, 38];
    
    doc.setFontSize(7);
    const textW = doc.getTextWidth(card.growth) + 4;
    doc.setFillColor(...pillBg);
    doc.roundedRect(x + 4, y + 21, textW, 4.5, 1, 1, "F");
    
    doc.setTextColor(...textColor);
    doc.setFont("helvetica", "bold");
    // Ensure text is vertically centered in the pill
    doc.text(card.growth, x + 6, y + 24.5);
  });

  y += cardHeight + 15;

  // ── Monthly Revenue Table ──
  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.monthlyRevenue").toUpperCase(), margin, y);
  y += 5;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const monthlyData = {};
  (appointments || []).forEach((app) => {
    if (app.date && app.status === "confirmed") {
      const appDate = new Date(app.date);
      const monthKey = appDate.getMonth();
      monthlyData[monthKey] = (monthlyData[monthKey] || 0) + Number(app.price || 0);
    }
  });

  const monthlyRows = Object.entries(monthlyData)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([monthIdx, revenue]) => [
      monthNames[Number(monthIdx)],
      `${currencySymbol}${revenue.toLocaleString()}`,
    ]);

  if (monthlyRows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [[t("pdf.month").toUpperCase(), t("pdf.revenue").toUpperCase()]],
      body: monthlyRows,
      theme: "grid",
      margin: { left: margin, right: margin },
      headStyles: {
        fillColor: lightBg,
        textColor: grayColor,
        fontStyle: "bold",
        fontSize: 8,
        cellPadding: 6,
      },
      bodyStyles: {
        fontSize: 9,
        cellPadding: 5,
        textColor: darkColor,
      },
      styles: {
        lineColor: borderCol,
        lineWidth: 0.1,
      },
    });
    y = doc.lastAutoTable.finalY + 15;
  } else {
    doc.setFontSize(9);
    doc.setTextColor(...grayColor);
    doc.text("No revenue data available for the period.", margin, y + 5);
    y += 15;
  }

  // ── Top Services Table ──
  if (y > pageHeight - 60) {
    doc.addPage();
    y = margin + 10;
  }

  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.topServices").toUpperCase(), margin, y);
  y += 5;

  const topServices = [...(services || [])]
    .filter((s) => s.totalBookingCount > 0)
    .sort((a, b) => b.totalBookingCount - a.totalBookingCount)
    .slice(0, 10);

  if (topServices.length > 0) {
    const serviceRows = topServices.map((s) => [
      (s.name || "").charAt(0).toUpperCase() + (s.name || "").slice(1),
      s.totalBookingCount || 0,
      `${currencySymbol}${(s.totalBookingPrice || 0).toLocaleString()}`,
      `${currencySymbol}${s.price || 0}`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [[t("pdf.serviceName").toUpperCase(), t("pdf.bookings").toUpperCase(), t("pdf.revenue").toUpperCase(), t("services.price").toUpperCase()]],
      body: serviceRows,
      theme: "grid",
      margin: { left: margin, right: margin },
      headStyles: {
        fillColor: lightBg,
        textColor: grayColor,
        fontStyle: "bold",
        fontSize: 8,
        cellPadding: 6,
      },
      bodyStyles: {
        fontSize: 9,
        cellPadding: 5,
        textColor: darkColor,
      },
      styles: {
        lineColor: borderCol,
        lineWidth: 0.1,
      },
    });
    y = doc.lastAutoTable.finalY + 10;
  }

  // ── Footer on every page ──
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Footer line
    doc.setDrawColor(...borderCol);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    // Footer text
    doc.setFontSize(7);
    doc.setTextColor(...grayColor);
    doc.setFont("helvetica", "bold");
    doc.text("NEXUS TECHNOLOGIES", margin, pageHeight - 9);
    
    doc.setFont("helvetica", "normal");
    doc.text(t("pdf.footerText") || "Confidential & Proprietary", margin, pageHeight - 5);

    // Page number
    doc.text(
      `${t("pdf.page")} ${i} / ${totalPages}`,
      pageWidth - margin,
      pageHeight - 9,
      { align: "right" }
    );
  }

  // Save the PDF
  const fileName = `Nexus_Executive_Summary_${new Date().toISOString().split("T")[0]}.pdf`;
  doc.save(fileName);
};
