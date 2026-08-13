import { Router } from "express";

import addressController from "../controllers/address.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { addressSchema } from "../validations/address.validation.js";

const router = Router();

// همه Routeها نیاز به لاگین دارند
router.use(authMiddleware);

router.get("/", addressController.getAll);

router.get("/:id", addressController.getById);

router.post("/", validate(addressSchema), addressController.create);

router.put("/:id", validate(addressSchema), addressController.update);

router.delete("/:id", addressController.remove);

export default router;
