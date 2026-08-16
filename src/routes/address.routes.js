import { Router } from "express";

import addressController from "../controllers/address.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
  addressSchema,
  addressIdParamSchema,
} from "../validations/address.validation.js";

const router = Router();

// همه Routeها نیاز به لاگین دارند
router.use(authMiddleware);

router.get("/", addressController.getAll);

router.get(
  "/:id",
  validate(addressIdParamSchema, "params"),
  addressController.getById,
);

router.post("/", validate(addressSchema), addressController.create);

// ترتیب مهم است: اول پارامتر، بعد بدنه — تا شناسه نامعتبر قبل از
// اعتبارسنجی بدنه رد شود
router.put(
  "/:id",
  validate(addressIdParamSchema, "params"),
  validate(addressSchema),
  addressController.update,
);

router.delete(
  "/:id",
  validate(addressIdParamSchema, "params"),
  addressController.remove,
);

export default router;
