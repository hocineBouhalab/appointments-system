import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import crypto from "crypto";
import {
  DEFAULT_LOYALTY_CONFIG,
  getBusinessLoyaltyConfig,
  findClientByPhoneOrId,
  getClientActualVisits,
  evaluateQualifyingLoyaltyTier,
  getNextLoyaltyTier,
} from "../services/loyaltyService";

export { getBusinessLoyaltyConfig, DEFAULT_LOYALTY_CONFIG };

// @route   GET /api/v1/loyalty
// @desc    Get complete loyalty program configuration
export const getLoyaltyConfig = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = await getBusinessLoyaltyConfig(businessId);
  if (!config) {
    return next(new appError("Business not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: config,
  });
};

// @route   PUT /api/v1/loyalty
// @desc    Replace/update entire loyalty program configuration
export const updateLoyaltyConfig = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { enabled, tiers, kidsDiscount, discountApplyMode } = req.body;

  const formattedTiers = (Array.isArray(tiers) ? tiers : []).map(
    (tier: any) => ({
      ...tier,
      id: tier.id || crypto.randomUUID(),
      requiredBookings: Number(tier.requiredBookings),
      discountPercentage: Number(tier.discountPercentage),
      includedServiceIds: Array.isArray(tier.includedServiceIds)
        ? tier.includedServiceIds
        : [],
    }),
  );

  const updatedConfig = {
    enabled: Boolean(enabled),
    tiers: formattedTiers,
    kidsDiscount: kidsDiscount || { enabled: false, percentage: 0, label: "" },
    discountApplyMode: discountApplyMode || "all_after_threshold",
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: "Loyalty configuration updated successfully",
    data: updatedConfig,
  });
};

// @route   PATCH /api/v1/loyalty/toggle
// @desc    Toggle loyalty program enabled/disabled
export const toggleLoyalty = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;
  const newEnabled =
    req.body.enabled !== undefined ? req.body.enabled : !config.enabled;

  const updatedConfig = {
    ...config,
    enabled: Boolean(newEnabled),
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: `Loyalty program ${newEnabled ? "enabled" : "disabled"} successfully`,
    data: updatedConfig,
  });
};

// @route   POST /api/v1/loyalty/tiers
// @desc    Add a new reward tier
export const addTier = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;
  const { name, requiredBookings, discountPercentage, includedServiceIds } =
    req.body;

  const newTier = {
    id: crypto.randomUUID(),
    name,
    requiredBookings: Number(requiredBookings),
    discountPercentage: Number(discountPercentage),
    includedServiceIds: Array.isArray(includedServiceIds)
      ? includedServiceIds
      : [],
  };

  const updatedConfig = {
    ...config,
    tiers: [...config.tiers, newTier],
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(201).json({
    status: "success",
    message: "Loyalty tier added successfully",
    data: newTier,
  });
};

// @route   PATCH /api/v1/loyalty/tiers/:tierId
// @desc    Update a reward tier
export const updateTier = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const tierId = req.params.tierId as string;

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;
  const tierIndex = config.tiers.findIndex((t: any) => t.id === tierId);

  if (tierIndex === -1) {
    return next(new appError("Loyalty tier not found", 404));
  }

  const existingTier = config.tiers[tierIndex];
  const { name, requiredBookings, discountPercentage, includedServiceIds } =
    req.body;

  const updatedTier = {
    ...existingTier,
    ...(name !== undefined && { name }),
    ...(requiredBookings !== undefined && {
      requiredBookings: Number(requiredBookings),
    }),
    ...(discountPercentage !== undefined && {
      discountPercentage: Number(discountPercentage),
    }),
    ...(includedServiceIds !== undefined && { includedServiceIds }),
  };

  const updatedTiers = [...config.tiers];
  updatedTiers[tierIndex] = updatedTier;

  const updatedConfig = {
    ...config,
    tiers: updatedTiers,
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: "Loyalty tier updated successfully",
    data: updatedTier,
  });
};

// @route   DELETE /api/v1/loyalty/tiers/:tierId
// @desc    Delete a reward tier
export const deleteTier = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const tierId = req.params.tierId as string;

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;
  const updatedTiers = config.tiers.filter((t: any) => t.id !== tierId);

  const updatedConfig = {
    ...config,
    tiers: updatedTiers,
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: "Loyalty tier deleted successfully",
  });
};

// @route   PATCH /api/v1/loyalty/kids-discount
// @desc    Update custom kids discount settings
export const updateKidsDiscount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;
  const { enabled, percentage, label } = req.body;

  const updatedKidsDiscount = {
    enabled: enabled !== undefined ? Boolean(enabled) : config.kidsDiscount.enabled,
    percentage:
      percentage !== undefined ? Number(percentage) : config.kidsDiscount.percentage,
    label: label !== undefined ? label : config.kidsDiscount.label,
  };

  const updatedConfig = {
    ...config,
    kidsDiscount: updatedKidsDiscount,
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: "Kids discount updated successfully",
    data: updatedKidsDiscount,
  });
};

// @route   PATCH /api/v1/loyalty/apply-mode
// @desc    Update discount apply mode (all_after_threshold vs only_at_threshold)
export const updateDiscountApplyMode = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { discountApplyMode } = req.body;
  const config = (await getBusinessLoyaltyConfig(businessId)) || DEFAULT_LOYALTY_CONFIG;

  const updatedConfig = {
    ...config,
    discountApplyMode,
  };

  await prisma.business.update({
    where: { id: businessId },
    data: { loyaltyProgram: updatedConfig as any },
  });

  res.status(200).json({
    status: "success",
    message: "Discount apply mode updated successfully",
    data: { discountApplyMode },
  });
};

// @route   GET /api/v1/loyalty/status
// @desc    Check client's loyalty tier and qualification based on phone or clientId
export const getClientLoyaltyStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { phone, clientId } = req.query as {
    phone?: string;
    clientId?: string;
  };

  const config = await getBusinessLoyaltyConfig(businessId);
  if (!config) {
    return next(new appError("Business not found", 404));
  }

  const client = await findClientByPhoneOrId(businessId, { phone, clientId });
  const visits = client ? await getClientActualVisits(businessId, client) : 0;
  const currentTier = evaluateQualifyingLoyaltyTier(config, visits);
  const { nextTier, visitsNeeded } = getNextLoyaltyTier(config, visits);

  res.status(200).json({
    status: "success",
    data: {
      clientId: client?.id || null,
      clientName: client?.name || null,
      visits,
      totalSpent: client?.totalSpent || 0,
      loyaltyEnabled: config.enabled,
      discountApplyMode: config.discountApplyMode,
      currentTier,
      nextTier,
      visitsNeeded,
      kidsDiscount: config.kidsDiscount || null,
    },
  });
};
