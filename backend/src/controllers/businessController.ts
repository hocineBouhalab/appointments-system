import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { defaultWorkingHours } from "../config/defaultWorkingHours";
import { hashPassword } from "../config/authentication";
import {
  ensureBusinessSlug,
  updateBusinessNameAndSlug,
} from "../services/businessSlugService";

// @route   GET /api/v1/business
// @desc    Get complete business details, settings, and profile
export const getBusinessProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  await ensureBusinessSlug(businessId);

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: {
      advertisement: true,
      owner: {
        select: {
          id: true,
          email: true,
          displayName: true,
          phone: true,
          photoURL: true,
          language: true,
          currency: true,
          subscriptionPlan: true,
          subscriptionExpiresAt: true,
          clientType: true,
          role: true,
        },
      },
    },
  });

  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const rawLoyaltyProgram =
    business.loyaltyProgram &&
      typeof business.loyaltyProgram === "object" &&
      !Array.isArray(business.loyaltyProgram)
      ? (business.loyaltyProgram as Record<string, any>)
      : {};

  res.status(200).json({
    status: "success",
    data: {
      ...business,
      email: business.owner?.email || null,
      displayName: business.owner?.displayName || business.name || "",
      photoURL: business.owner?.photoURL || business.logoURL || null,
      workingHours: business.workingHours || defaultWorkingHours,
      holidays: business.holidays || [],
      loyaltyProgram: {
        enabled: Boolean(rawLoyaltyProgram.enabled),
        tiers: Array.isArray(rawLoyaltyProgram.tiers)
          ? rawLoyaltyProgram.tiers
          : [],
        kidsDiscount: rawLoyaltyProgram.kidsDiscount || {
          enabled: false,
          percentage: 0,
          label: "",
        },
        discountApplyMode:
          rawLoyaltyProgram.discountApplyMode || "all_after_threshold",
      },
      socialMedia: business.socialMedia || {},
      whatsappTemplates: business.whatsappTemplates || {},
    },
  });
};

// @route   PATCH /api/v1/business/profile
// @desc    Update business branding / identity (name, address, description, logo, cover)
export const updateBusinessProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    name,
    address,
    brandDescription,
    coverImageURL,
    logoURL,
    country,
    googleMapsUrl,
  } = req.body;

  const profileData = {
    ...(name !== undefined && { name }),
    ...(address !== undefined && { address }),
    ...(brandDescription !== undefined && { brandDescription }),
    ...(coverImageURL !== undefined && { coverImageURL }),
    ...(logoURL !== undefined && { logoURL }),
    ...(country !== undefined && { country }),
    ...(googleMapsUrl !== undefined && { googleMapsUrl }),
  };
  const updatedBusiness =
    name !== undefined
      ? await updateBusinessNameAndSlug(businessId, name, profileData)
      : await prisma.business.update({
          where: { id: businessId },
          data: profileData,
        });

  res.status(200).json({
    status: "success",
    message: "Business profile updated successfully",
    data: updatedBusiness,
  });
};

// @route   PATCH /api/v1/business/settings
// @desc    Update business operational settings (slots, intervals, toggles)
export const updateBusinessSettings = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    slotInterval,
    useFixedInterval,
    use12HourFormat,
    useWorkerFilter,
    notificationsEnabled,
    promoCodeEnabled,
  } = req.body;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: {
      ...(slotInterval !== undefined && { slotInterval }),
      ...(useFixedInterval !== undefined && { useFixedInterval }),
      ...(use12HourFormat !== undefined && { use12HourFormat }),
      ...(useWorkerFilter !== undefined && { useWorkerFilter }),
      ...(notificationsEnabled !== undefined && { notificationsEnabled }),
      ...(promoCodeEnabled !== undefined && { promoCodeEnabled }),
    },
  });

  res.status(200).json({
    status: "success",
    message: "Business settings updated successfully",
    data: updated,
  });
};

// @route   PATCH /api/v1/business/working-hours
// @desc    Update business weekly working hours
export const updateWorkingHours = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { workingHours } = req.body;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: { workingHours },
  });

  res.status(200).json({
    status: "success",
    message: "Working hours updated successfully",
    data: updated.workingHours,
  });
};

// @route   PATCH /api/v1/business/holidays
// @desc    Update business official holidays list
export const updateHolidays = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { holidays } = req.body;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: { holidays },
  });

  res.status(200).json({
    status: "success",
    message: "Holidays updated successfully",
    data: updated.holidays,
  });
};

// @route   PATCH /api/v1/business/social-media
// @desc    Update social media links
export const updateSocialMedia = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { socialMedia } = req.body;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: { socialMedia },
  });

  res.status(200).json({
    status: "success",
    message: "Social media updated successfully",
    data: updated.socialMedia,
  });
};

// @route   PATCH /api/v1/business/whatsapp-templates
// @desc    Update WhatsApp message templates
export const updateWhatsappTemplates = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { whatsappTemplates } = req.body;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: { whatsappTemplates },
  });

  res.status(200).json({
    status: "success",
    message: "WhatsApp templates updated successfully",
    data: updated.whatsappTemplates,
  });
};

// ─────────────────────────────────────────────────────────
// ADVERTISEMENT BANNER
// ─────────────────────────────────────────────────────────

// @route   GET /api/v1/business/advertisement
// @desc    Get announcement banner settings
export const getAdvertisement = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const ad = await prisma.advertisement.findUnique({
    where: { businessId },
  });

  res.status(200).json({
    status: "success",
    data: ad || {
      isEnabled: false,
      text: "",
      backgroundColor: "#FF6B6B",
      textColor: "#FFFFFF",
      speed: "medium",
      fontSize: 18,
    },
  });
};

// @route   PATCH /api/v1/business/advertisement
// @desc    Update or create announcement banner settings
export const updateAdvertisement = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { isEnabled, text, backgroundColor, textColor, speed, fontSize } =
    req.body;

  const ad = await prisma.advertisement.upsert({
    where: { businessId },
    update: {
      ...(isEnabled !== undefined && { isEnabled }),
      ...(text !== undefined && { text }),
      ...(backgroundColor !== undefined && { backgroundColor }),
      ...(textColor !== undefined && { textColor }),
      ...(speed !== undefined && { speed }),
      ...(fontSize !== undefined && { fontSize }),
    },
    create: {
      businessId,
      isEnabled: isEnabled || false,
      text: text || "",
      backgroundColor: backgroundColor || "#FF6B6B",
      textColor: textColor || "#FFFFFF",
      speed: speed || "medium",
      fontSize: fontSize || 18,
    },
  });

  res.status(200).json({
    status: "success",
    message: "Advertisement banner updated successfully",
    data: ad,
  });
};

// ─────────────────────────────────────────────────────────
// STAFF ACCOUNTS (Receptionists)
// ─────────────────────────────────────────────────────────

// @route   GET /api/v1/business/staff
// @desc    Get all staff (receptionists) belonging to this business
export const getStaffAccounts = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const staff = await prisma.user.findMany({
    where: {
      businessId,
      role: "receptionist",
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    status: "success",
    results: staff.length,
    data: staff,
  });
};

// @route   POST /api/v1/business/staff
// @desc    Create a new receptionist staff account
export const createStaffAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  // Only admin can create staff accounts
  if (req.user?.role !== "admin") {
    return next(
      new appError("Only administrators can create staff accounts", 403),
    );
  }

  const { email, password, displayName, phone } = req.body;

  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (existing) {
    return next(new appError("A user with this email already exists", 409));
  }

  const hashedPassword = await hashPassword(password);

  const newStaff = await prisma.user.create({
    data: {
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      displayName,
      phone: phone || null,
      role: "receptionist",
      businessId,
      accountStatus: "active",
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  res.status(201).json({
    status: "success",
    message: "Staff account created successfully",
    data: newStaff,
  });
};

// @route   PATCH /api/v1/business/staff/:id
// @desc    Update a staff account
export const updateStaffAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const staffId = req.params.id as string;

  if (req.user?.role !== "admin") {
    return next(
      new appError("Only administrators can update staff accounts", 403),
    );
  }

  const staff = await prisma.user.findFirst({
    where: { id: staffId, businessId, role: "receptionist" },
  });

  if (!staff) {
    return next(new appError("Staff account not found", 404));
  }

  const { displayName, phone, password, isActive } = req.body;

  let updateData: any = {};
  if (displayName !== undefined) updateData.displayName = displayName;
  if (phone !== undefined) updateData.phone = phone;
  if (isActive !== undefined) updateData.isActive = isActive;
  if (password) {
    updateData.password = await hashPassword(password);
  }

  const updatedStaff = await prisma.user.update({
    where: { id: staffId },
    data: updateData,
    select: {
      id: true,
      email: true,
      displayName: true,
      phone: true,
      role: true,
      isActive: true,
      updatedAt: true,
    },
  });

  res.status(200).json({
    status: "success",
    message: "Staff account updated successfully",
    data: updatedStaff,
  });
};

// @route   DELETE /api/v1/business/staff/:id
// @desc    Delete a staff account
export const deleteStaffAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const staffId = req.params.id as string;

  if (req.user?.role !== "admin") {
    return next(
      new appError("Only administrators can delete staff accounts", 403),
    );
  }

  const staff = await prisma.user.findFirst({
    where: { id: staffId, businessId, role: "receptionist" },
  });

  if (!staff) {
    return next(new appError("Staff account not found", 404));
  }

  await prisma.user.delete({
    where: { id: staffId },
  });

  res.status(200).json({
    status: "success",
    message: "Staff account deleted successfully",
  });
};

// @route   POST /api/v1/business/reset-trial
// @desc    Reset trial account data (appointments, clients, public slots)
export const resetTrialAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (req.user?.role !== "admin") {
    return next(
      new appError("Only administrators can reset trial data", 403),
    );
  }

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { owner: { select: { subscriptionPlan: true } } },
  });

  if (business?.owner?.subscriptionPlan !== "trial") {
    return next(
      new appError("Data reset is only allowed on trial accounts", 403),
    );
  }

  const [, delApps, delSlots, delClients] = await prisma.$transaction([
    prisma.appointmentService.deleteMany({
      where: { appointment: { businessId } },
    }),
    prisma.appointment.deleteMany({
      where: { businessId },
    }),
    prisma.publicBookedSlot.deleteMany({
      where: { businessId },
    }),
    prisma.client.deleteMany({
      where: { businessId },
    }),
  ]);

  res.status(200).json({
    status: "success",
    message: "Trial account reset completed successfully",
    data: {
      deletedAppointments: delApps.count,
      deletedPublicSlots: delSlots.count,
      deletedClients: delClients.count,
      resetServices: 0,
    },
  });
};
