import jsPDF from "jspdf";
import "jspdf-autotable";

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
  const primaryColor = [0, 97, 255];
  const darkColor = [15, 23, 42];
  const grayColor = [100, 116, 139];
  const lightBg = [248, 250, 252];

  // ── Header with gradient-like background ──
  doc.setFillColor(...primaryColor);
  doc.roundedRect(0, 0, pageWidth, 52, 0, 0, "F");

  // Logo circle
  doc.setFillColor(255, 255, 255);
  doc.circle(margin + 6, 18, 6, "F");
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.setFont("helvetica", "bold");
  doc.text("N", margin + 3.5, 20.5);

  // Title
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.text("Nexus", margin + 16, 20);

  // Report title
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(200, 220, 255);
  doc.text(t("pdf.reportTitle"), margin, 34);

  // Date
  doc.setFontSize(9);
  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  doc.text(`${t("pdf.generatedOn")}: ${today}`, margin, 43);

  // User name on the right
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(userName, pageWidth - margin, 20, { align: "right" });

  y = 65;

  // ── Summary Cards ──
  doc.setFontSize(14);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.summaryTitle"), margin, y);
  y += 10;

  const cardWidth = (pageWidth - margin * 2 - 15) / 4;
  const cardHeight = 32;
  const cards = [
    {
      label: t("pdf.totalRevenue"),
      value: `${currencySymbol}${(totalRevenue || 0).toLocaleString()}`,
      growth: `${grouthPercent > 0 ? "+" : ""}${grouthPercent || 0}%`,
      color: [16, 185, 129],
    },
    {
      label: t("pdf.totalAppointments"),
      value: `${totalAppointments}`,
      growth: `${grouthMonthAppPercent > 0 ? "+" : ""}${grouthMonthAppPercent || 0}%`,
      color: [59, 130, 246],
    },
    {
      label: t("pdf.totalClients"),
      value: `${totalClients}`,
      growth: `${grouthMonthClPercent > 0 ? "+" : ""}${grouthMonthClPercent || 0}%`,
      color: [34, 211, 238],
    },
    {
      label: t("pdf.avgOrderValue"),
      value: `${currencySymbol}${avgOrderValue || 0}`,
      growth: `${grouthMonthlyAvg > 0 ? "+" : ""}${grouthMonthlyAvg || 0}%`,
      color: [251, 146, 60],
    },
  ];

  cards.forEach((card, i) => {
    const x = margin + i * (cardWidth + 5);

    // Card background
    doc.setFillColor(...lightBg);
    doc.roundedRect(x, y, cardWidth, cardHeight, 3, 3, "F");

    // Left accent line
    doc.setFillColor(...card.color);
    doc.roundedRect(x, y, 2, cardHeight, 1, 1, "F");

    // Label
    doc.setFontSize(7);
    doc.setTextColor(...grayColor);
    doc.setFont("helvetica", "normal");
    doc.text(card.label, x + 6, y + 10);

    // Value
    doc.setFontSize(14);
    doc.setTextColor(...darkColor);
    doc.setFont("helvetica", "bold");
    doc.text(card.value, x + 6, y + 20);

    // Growth
    doc.setFontSize(7);
    doc.setTextColor(...card.color);
    doc.setFont("helvetica", "bold");
    doc.text(card.growth, x + 6, y + 27);
  });

  y += cardHeight + 15;

  // ── Monthly Revenue Table ──
  doc.setFontSize(13);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.monthlyRevenue"), margin, y);
  y += 8;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // Calculate monthly revenue from appointments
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
    doc.autoTable({
      startY: y,
      head: [[t("pdf.month"), t("pdf.revenue")]],
      body: monthlyRows,
      theme: "grid",
      margin: { left: margin, right: margin },
      headStyles: {
        fillColor: primaryColor,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 9,
        cellPadding: 5,
      },
      bodyStyles: {
        fontSize: 9,
        cellPadding: 5,
        textColor: darkColor,
      },
      alternateRowStyles: {
        fillColor: lightBg,
      },
      styles: {
        lineColor: [226, 232, 240],
        lineWidth: 0.3,
      },
    });
    y = doc.lastAutoTable.finalY + 15;
  } else {
    doc.setFontSize(9);
    doc.setTextColor(...grayColor);
    doc.text("No revenue data available.", margin, y + 5);
    y += 15;
  }

  // ── Top Services Table ──
  if (y > pageHeight - 60) {
    doc.addPage();
    y = margin;
  }

  doc.setFontSize(13);
  doc.setTextColor(...darkColor);
  doc.setFont("helvetica", "bold");
  doc.text(t("pdf.topServices"), margin, y);
  y += 8;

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

    doc.autoTable({
      startY: y,
      head: [[t("pdf.serviceName"), t("pdf.bookings"), t("pdf.revenue"), t("services.price")]],
      body: serviceRows,
      theme: "grid",
      margin: { left: margin, right: margin },
      headStyles: {
        fillColor: primaryColor,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 9,
        cellPadding: 5,
      },
      bodyStyles: {
        fontSize: 9,
        cellPadding: 5,
        textColor: darkColor,
      },
      alternateRowStyles: {
        fillColor: lightBg,
      },
      styles: {
        lineColor: [226, 232, 240],
        lineWidth: 0.3,
      },
    });
    y = doc.lastAutoTable.finalY + 10;
  }

  // ── Footer on every page ──
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Footer line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);

    // Footer text
    doc.setFontSize(7);
    doc.setTextColor(...grayColor);
    doc.setFont("helvetica", "normal");
    doc.text(t("pdf.footerText"), margin, pageHeight - 8);

    // Page number
    doc.text(
      `${t("pdf.page")} ${i} / ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: "right" }
    );
  }

  // Save the PDF
  const fileName = `Nexus_Report_${new Date().toISOString().split("T")[0]}.pdf`;
  doc.save(fileName);
};
