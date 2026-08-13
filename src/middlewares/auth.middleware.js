import { verifyAccessToken } from "../services/jwt.service.js";
import AppError from "../utils/AppError.js";

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("توکن ارسال نشده یا نامعتبر است", 401));
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = verifyAccessToken(token);

    next();
  } catch {
    next(new AppError("توکن نامعتبر یا منقضی شده است", 401));
  }
};

export default authMiddleware;
