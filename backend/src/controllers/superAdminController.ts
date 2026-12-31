import { Prisma } from "@prisma/client";
import { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { summarizeBusinessAppointments } from "../services/superAdminMetrics";

const getBusinessIdParam = (req: Request) => {
  const businessId = req.params.businessId;
  if (typeof businessId !== "string") {
    throw new appError("Invalid business ID", 400);
  }
  return businessId;
};

const accountOwnerWhere = (
  status?: "active" | "suspended" | "disabled",
): Prisma.UserWhereInput => ({
  role: "admin",
  ...(status ? { accountStatus: status } : {}),
  ...(status === "active" ? { isActive: true } : {}),
});

const getTargetBusiness = async (businessId: string) => {
  const business = await prisma.business.findFirst({
    where: {
      id: businessId,
      owner: { is: { role: "admin" } },
    },
    select: {
      id: true,
      name: true,
      showOnLanding: true,
      landingOrder: true,
      owner: {
        select: {
          id: true,
          email: true,
          accountStatus: true,
          isActive: true,
          subscriptionPlan: true,
          subscriptionExpiresAt: true,
          currency: true,
        },
      },
    },
  });

  if (!business) {
    throw new appError("Business account not found", 404);
  }

  return business;
};

const writeAuditLog = async (
  tx: Prisma.TransactionClient,
  actorId: string,
  actorEmail: string,
  business: { id: string; name: string | null },
  action: string,
  details: Prisma.InputJsonValue,
) => {
  await tx.platformAuditLog.create({
    data: {
      actorId,
      actorEmail,
      targetBusinessId: business.id,
      targetBusinessName: business.name,
      action,
      details,
    },
  });
};

export const getPlatformOverview = async (_req: Request, res: Response) => {
  const businessOwner = { owner: { is: { role: "admin" as const } } };
  const [
    totalAccounts,
    activeAccounts,
    suspendedAccounts,
    archivedAccounts,
    totalAppointments,
    totalClients,
  ] = await Promise.all([
    prisma.business.count({ where: businessOwner }),
    prisma.business.count({
      where: {
        owner: { is: { role: "admin", accountStatus: "active", isActive: true } },
      },
    }),
    prisma.business.count({
      where: {
        owner: { is: { role: "admin", accountStatus: "suspended" } },
      },
    }),
    prisma.business.count({
      where: {
        owner: { is: { role: "admin", accountStatus: "disabled" } },
      },
    }),
    prisma.appointment.count(),
    prisma.client.count(),
  ]);

  res.status(200).json({
    status: "success",
    data: {
      totalAccounts,
      activeAccounts,
      suspendedAccounts,
      archivedAccounts,
      totalAppointments,
      totalClients,
    },
  });
};

export const getPlatformAccounts = async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const status =
    typeof req.query.status === "string"
      ? (req.query.status as "active" | "suspended" | "disabled")
      : undefined;

  const where: Prisma.BusinessWhereInput = {
    owner: { is: accountOwnerWhere(status) },
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { slug: { contains: search, mode: "insensitive" } },
            {
              owner: {
                is: {
                  email: { contains: search, mode: "insensitive" },
                },
              },
            },
            {
              owner: {
                is: {
                  displayName: { contains: search, mode: "insensitive" },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [total, businesses] = await Promise.all([
    prisma.business.count({ where }),
    prisma.business.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        slug: true,
        country: true,
        showOnLanding: true,
        landingOrder: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            email: true,
            displayName: true,
            phone: true,
            accountStatus: true,
            isActive: true,
            subscriptionPlan: true,
            subscriptionExpiresAt: true,
            currency: true,
          },
        },
        _count: {
          select: {
            appointments: true,
            clients: true,
            staff: true,
          },
        },
      },
    }),
  ]);

  const businessIds = businesses.map((business) => business.id);
  const appointmentRows =
    businessIds.length > 0
      ? await prisma.appointment.groupBy({
          by: ["businessId", "status"],
          where: { businessId: { in: businessIds } },
          _count: { id: true },
          _sum: { price: true },
        })
      : [];
  const appointmentMetrics = summarizeBusinessAppointments(
    appointmentRows,
  );

  res.status(200).json({
    status: "success",
    data: {
      accounts: businesses.map((business) => ({
        ...business,
        metrics: appointmentMetrics[business.id] ?? {
          appointmentCount: 0,
          confirmedCount: 0,
          confirmedRevenue: 0,
          completedCount: 0,
          completedRevenue: 0,
        },
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    },
  });
};

export const getPlatformAccountDetails = async (
  req: Request,
  res: Response,
) => {
  const businessId = getBusinessIdParam(req);
  const business = await prisma.business.findFirst({
    where: {
      id: businessId,
      owner: { is: { role: "admin" } },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      country: true,
      showOnLanding: true,
      landingOrder: true,
      createdAt: true,
      updatedAt: true,
      owner: {
        select: {
          id: true,
          email: true,
          displayName: true,
          phone: true,
          accountStatus: true,
          isActive: true,
          subscriptionPlan: true,
          subscriptionExpiresAt: true,
          currency: true,
          createdAt: true,
        },
      },
    },
  });

  if (!business) {
    throw new appError("Business account not found", 404);
  }

  const [appointmentRows, recentAudit, clientCount, staffCount, serviceCount] =
    await Promise.all([
    prisma.appointment.groupBy({
      by: ["businessId", "status"],
      where: { businessId },
      _count: { id: true },
      _sum: { price: true },
    }),
    prisma.platformAuditLog.findMany({
      where: { targetBusinessId: businessId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.client.count({ where: { businessId } }),
    prisma.user.count({ where: { businessId, role: "receptionist" } }),
    prisma.service.count({ where: { businessId } }),
  ]);

  const metrics = summarizeBusinessAppointments(
    appointmentRows,
  )[businessId] ?? {
    appointmentCount: 0,
    confirmedCount: 0,
    confirmedRevenue: 0,
    completedCount: 0,
    completedRevenue: 0,
  };
  const appointmentStatuses = Object.fromEntries(
    appointmentRows.map((row) => [
      row.status,
      typeof row._count === "object" && row._count !== null
        ? row._count.id ?? 0
        : 0,
    ]),
  );

  res.status(200).json({
    status: "success",
    data: {
      account: business,
      metrics: {
        ...metrics,
        clientCount,
        staffCount,
        serviceCount,
        appointmentStatuses,
      },
      recentAudit,
    },
  });
};

export const updatePlatformAccountStatus = async (
  req: Request,
  res: Response,
) => {
  const actor = req.user;
  if (!actor) throw new appError("Not authenticated", 401);

  const business = await getTargetBusiness(getBusinessIdParam(req));
  const action = req.body.action as "suspend" | "reactivate" | "archive";
  const nextStatus =
    action === "suspend"
      ? { accountStatus: "suspended" as const, isActive: false }
      : action === "archive"
        ? { accountStatus: "disabled" as const, isActive: false }
        : { accountStatus: "active" as const, isActive: true };
  const actionName = {
    suspend: "account.suspended",
    reactivate: "account.reactivated",
    archive: "account.archived",
  }[action];

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: business.owner.id },
      data: nextStatus,
      select: {
        id: true,
        accountStatus: true,
        isActive: true,
      },
    });
    await writeAuditLog(
      tx,
      actor.id,
      actor.email,
      business,
      actionName,
      {
        before: {
          accountStatus: business.owner.accountStatus,
          isActive: business.owner.isActive,
        },
        after: nextStatus,
      },
    );
    return updated;
  });

  res.status(200).json({
    status: "success",
    data: { account: updatedUser },
    message:
      action === "archive"
        ? "Account archived. Business data was preserved."
        : "Account status updated.",
  });
};

export const updatePlatformSubscription = async (
  req: Request,
  res: Response,
) => {
  const actor = req.user;
  if (!actor) throw new appError("Not authenticated", 401);

  const business = await getTargetBusiness(getBusinessIdParam(req));
  const subscriptionPlan = req.body
    .subscriptionPlan as "trial" | "monthly" | "yearly";
  const subscriptionExpiresAt =
    req.body.subscriptionExpiresAt === undefined
      ? undefined
      : req.body.subscriptionExpiresAt === null
        ? null
        : new Date(req.body.subscriptionExpiresAt);

  const updatedUser = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: business.owner.id },
      data: { subscriptionPlan, subscriptionExpiresAt },
      select: {
        id: true,
        subscriptionPlan: true,
        subscriptionExpiresAt: true,
      },
    });
    await writeAuditLog(
      tx,
      actor.id,
      actor.email,
      business,
      "subscription.updated",
      {
        before: {
          subscriptionPlan: business.owner.subscriptionPlan,
          subscriptionExpiresAt:
            business.owner.subscriptionExpiresAt?.toISOString() ?? null,
        },
        after: {
          subscriptionPlan: updated.subscriptionPlan,
          subscriptionExpiresAt:
            updated.subscriptionExpiresAt?.toISOString() ?? null,
        },
      },
    );
    return updated;
  });

  res.status(200).json({ status: "success", data: { account: updatedUser } });
};

export const updatePlatformLandingVisibility = async (
  req: Request,
  res: Response,
) => {
  const actor = req.user;
  if (!actor) throw new appError("Not authenticated", 401);

  const business = await getTargetBusiness(getBusinessIdParam(req));
  if (
    req.body.showOnLanding &&
    (business.owner.accountStatus !== "active" || !business.owner.isActive)
  ) {
    throw new appError("Only active accounts can be featured.", 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updatedBusiness = await tx.business.update({
      where: { id: business.id },
      data: {
        showOnLanding: req.body.showOnLanding,
        landingOrder: req.body.landingOrder,
      },
      select: { showOnLanding: true, landingOrder: true },
    });
    await writeAuditLog(
      tx,
      actor.id,
      actor.email,
      business,
      "landing.updated",
      {
        before: {
          showOnLanding: business.showOnLanding,
          landingOrder: business.landingOrder,
        },
        after: updatedBusiness,
      },
    );
    return updatedBusiness;
  });

  res.status(200).json({ status: "success", data: { landing: updated } });
};

export const getPlatformAuditLog = async (req: Request, res: Response) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
  const logs = await prisma.platformAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  res.status(200).json({
    status: "success",
    results: logs.length,
    data: logs,
  });
};
