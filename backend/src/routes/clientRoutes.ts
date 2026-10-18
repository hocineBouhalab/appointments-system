import { Router } from "express";
import {
  getAllClients,
  getClientById,
  lookupClientByPhone,
  createClient,
  updateClient,
  deleteClient,
} from "../controllers/clientController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  createClientSchema,
  updateClientSchema,
  lookupClientSchema,
} from "../validations/clientValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

router.get(
  "/lookup",
  validate(lookupClientSchema),
  asyncHandler(lookupClientByPhone),
);

router
  .route("/")
  .get(asyncHandler(getAllClients))
  .post(validate(createClientSchema), asyncHandler(createClient));

router
  .route("/:id")
  .get(asyncHandler(getClientById))
  .patch(validate(updateClientSchema), asyncHandler(updateClient))
  .delete(asyncHandler(deleteClient));

export default router;
