import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { createBusinessSlug } from "../utils/businessSlug";

type SlugDatabase = Pick<Prisma.TransactionClient, "business">;

export const createAvailableSlug = async (
  database: SlugDatabase,
  name: string | null | undefined,
  businessId: string,
): Promise<string> => {
  const baseSlug = createBusinessSlug(name, businessId);
  const idSuffix = businessId.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const candidates = [
    baseSlug,
    `${baseSlug}-${idSuffix}`,
    `${baseSlug}-${idSuffix}-2`,
  ];

  for (const slug of candidates) {
    const existingBusiness = await database.business.findFirst({
      where: {
        NOT: { id: businessId },
        OR: [{ slug }, { slugAliases: { has: slug } }],
      },
      select: { id: true },
    });

    if (!existingBusiness) {
      return slug;
    }
  }

  throw new Error(`Could not create a unique booking slug for ${businessId}`);
};

export const ensureBusinessSlug = async (businessId: string): Promise<void> => {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, name: true, slug: true },
  });

  if (!business || business.slug) {
    return;
  }

  const slug = await createAvailableSlug(prisma, business.name, business.id);

  try {
    await prisma.business.updateMany({
      where: { id: business.id, slug: null },
      data: { slug },
    });
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2002"
    ) {
      throw error;
    }

    const idSuffix = business.id.replace(/[^a-z0-9]/gi, "").toLowerCase();
    await prisma.business.updateMany({
      where: { id: business.id, slug: null },
      data: { slug: `${slug}-${idSuffix}` },
    });
  }
};

export const updateBusinessNameAndSlug = async (
  businessId: string,
  name: string,
  profileData: Prisma.BusinessUpdateInput,
) =>
  prisma.$transaction(async (transaction) => {
    const business = await transaction.business.findUnique({
      where: { id: businessId },
      select: { id: true, name: true, slug: true, slugAliases: true },
    });

    if (!business) {
      throw new Error(`Business not found: ${businessId}`);
    }

    if (business.name === name) {
      return transaction.business.update({
        where: { id: businessId },
        data: profileData,
      });
    }

    const slug = await createAvailableSlug(transaction, name, businessId);
    const slugAliases = Array.from(
      new Set(
        [...business.slugAliases, business.slug].filter(
          (previousSlug): previousSlug is string =>
            Boolean(previousSlug) && previousSlug !== slug,
        ),
      ),
    );

    return transaction.business.update({
      where: { id: businessId },
      data: { ...profileData, slug, slugAliases },
    });
  });
