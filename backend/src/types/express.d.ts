import { User, Business } from "@prisma/client";

export type AuthenticatedUser = User & {
  business?: Business | null;
  ownedBusiness?: Business | null;
  effectiveBusinessId?: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      businessId?: string;
      id?: string;
    }
  }
}
