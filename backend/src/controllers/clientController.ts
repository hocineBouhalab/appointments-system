import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import asyncHandler from "../utils/assyncWrapper";
import { normalizePhoneNumber, extractPhoneCore } from "../utils/phoneUtils";
import { UserRole } from "@prisma/client";

// Helper to format client object for frontend backward compatibility
const formatClient = (client: any) => {
  return {
    ...client,
    number: client.phone,
    joinedAt: client.createdAt,
    appointmentsCount:
      client.appointmentsCount ??
      client.visitCount ??
      client.appointments?.length ??
      0,
  };
};

// @route   GET /api/v1/client
// @desc    Get all clients for business with filtering, searching, and pagination
export const getAllClients = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { search, sort, page = "1", limit = "50" } = req.query;

  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
  const skip = (pageNum - 1) * take;

  const whereClause: any = { businessId };

  if (search && typeof search === "string" && search.trim()) {
    const term = search.trim();
    const digitsOnly = normalizePhoneNumber(term);
    whereClause.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { phone: { contains: term } },
      ...(digitsOnly ? [{ phoneCore: { contains: digitsOnly } }] : []),
    ];
  }

  let orderBy: any = { createdAt: "desc" };
  if (sort === "Name") {
    orderBy = { name: "asc" };
  } else if (sort === "Total Spent") {
    orderBy = { totalSpent: "desc" };
  } else if (sort === "Appointments") {
    orderBy = { visitCount: "desc" };
  } else if (sort === "Last Visit") {
    orderBy = { lastVisit: "desc" };
  } else if (sort === "Date Added") {
    orderBy = { createdAt: "desc" };
  }

  const [totalCount, clients] = await Promise.all([
    prisma.client.count({ where: whereClause }),
    prisma.client.findMany({
      where: whereClause,
      orderBy,
      skip,
      take,
    }),
  ]);

  const clientIds = clients.map((client) => client.id);
  const [appointmentCounts, confirmedSpending, loyaltyVisitDates] =
    clientIds.length > 0
      ? await Promise.all([
          prisma.appointment.groupBy({
            by: ["clientId"],
            where: { businessId, clientId: { in: clientIds } },
            _count: { id: true },
          }),
          prisma.appointment.groupBy({
            by: ["clientId"],
            where: {
              businessId,
              clientId: { in: clientIds },
              status: "confirmed",
            },
            _sum: { price: true },
          }),
          prisma.appointment.groupBy({
            by: ["clientId", "date"],
            where: {
              businessId,
              clientId: { in: clientIds },
              status: { in: ["confirmed", "completed"] },
            },
          }),
        ])
      : [[], [], []];

  const appointmentCountByClient = new Map(
    appointmentCounts
      .filter((row) => row.clientId)
      .map((row) => [row.clientId as string, row._count.id]),
  );
  const confirmedSpendByClient = new Map(
    confirmedSpending
      .filter((row) => row.clientId)
      .map((row) => [row.clientId as string, Number(row._sum.price || 0)]),
  );
  const loyaltyVisitCountByClient = new Map<string, number>();
  for (const row of loyaltyVisitDates) {
    if (!row.clientId) continue;
    loyaltyVisitCountByClient.set(
      row.clientId,
      (loyaltyVisitCountByClient.get(row.clientId) || 0) + 1,
    );
  }

  res.status(200).json({
    status: "success",
    results: clients.length,
    total: totalCount,
    page: pageNum,
    totalPages: Math.ceil(totalCount / take),
    data: clients.map((client) =>
      formatClient({
        ...client,
        appointmentsCount:
          appointmentCountByClient.get(client.id) ?? client.visitCount,
        totalSpent: confirmedSpendByClient.has(client.id)
          ? confirmedSpendByClient.get(client.id)
          : client.totalSpent,
        loyaltyVisitCount:
          loyaltyVisitCountByClient.get(client.id) ?? client.visitCount,
      }),
    ),
  });
};

// @route   GET /api/v1/client/lookup
// @desc    Find client by phone number core for instant matching
export const lookupClientByPhone = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const rawPhone = req.query.phone as string;
  if (!rawPhone) {
    return next(new appError("Phone number is required", 400));
  }

  const normalized = normalizePhoneNumber(rawPhone);
  const core = extractPhoneCore(normalized);

  const client = await prisma.client.findFirst({
    where: {
      businessId,
      OR: [{ phone: normalized }, ...(core ? [{ phoneCore: core }] : [])],
    },
  });

  res.status(200).json({
    status: "success",
    data: client ? formatClient(client) : null,
  });
};

// @route   GET /api/v1/client/:id
// @desc    Get single client with appointment history
export const getClientById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const client = await prisma.client.findFirst({
    where: { id, businessId },
    include: {
      appointments: {
        select: {
          id: true,
          date: true,
          time: true,
          duration: true,
          price: true,
          status: true,
          createdAt: true,
          services: {
            select: {
              serviceName: true,
              service: {
                select: {
                  name: true,
                  nameAr: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!client) {
    return next(new appError("Client not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: formatClient(client),
  });
};

// @route   POST /api/v1/client
// @desc    Create a new client or return existing if phone already matches
export const createClient = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { name, phone, number, notes, source } = req.body;
  const phoneNumber = phone || number;

  const normalized = normalizePhoneNumber(phoneNumber);
  const core = extractPhoneCore(normalized);

  // Check if client with this phoneCore already exists for this business
  if (core) {
    const existingClient = await prisma.client.findFirst({
      where: {
        businessId,
        phoneCore: core,
      },
    });

    if (existingClient) {
      // Update name or notes if provided
      const updated = await prisma.client.update({
        where: { id: existingClient.id },
        data: {
          name: name || existingClient.name,
          notes: notes !== undefined ? notes : existingClient.notes,
        },
      });

      return res.status(200).json({
        status: "success",
        isExisting: true,
        data: formatClient(updated),
      });
    }
  }

  const newClient = await prisma.client.create({
    data: {
      businessId,
      name,
      phone: normalized,
      phoneCore: core || null,
      notes: notes || null,
      source: source || "dashboard",
    },
  });

  res.status(201).json({
    status: "success",
    data: formatClient(newClient),
  });
};

// @route   PUT /api/v1/client/:id
// @desc    Update client information
export const updateClient = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.client.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Client not found", 404));
  }

  const { name, phone, number, notes } = req.body;
  const phoneNumber = phone || number;

  let normalizedPhone = undefined;
  let phoneCore = undefined;

  if (phoneNumber) {
    normalizedPhone = normalizePhoneNumber(phoneNumber);
    phoneCore = extractPhoneCore(normalizedPhone);
  }

  const updatedClient = await prisma.client.update({
    where: { id },
    data: {
      name: name !== undefined ? name : undefined,
      phone: normalizedPhone !== undefined ? normalizedPhone : undefined,
      phoneCore: phoneCore !== undefined ? phoneCore : undefined,
      notes: notes !== undefined ? notes : undefined,
    },
  });

  res.status(200).json({
    status: "success",
    data: formatClient(updatedClient),
  });
};

// @route   DELETE /api/v1/client/:id
// @desc    Delete a client
export const deleteClient = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const user = req.user;
  const id = req.params.id as string;

  if (user?.role !== UserRole.admin || !user?.businessId || !businessId) {
    return next(new appError("You are not authorized to delete clients", 403));
  }

  const existing = await prisma.client.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Client not found", 404));
  }

  await prisma.client.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Client deleted successfully",
  });
};
