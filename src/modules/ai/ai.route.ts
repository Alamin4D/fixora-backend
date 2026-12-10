import { Router } from "express";
import { createRateLimiter } from "../../middleware/rateLimit";
import { AiController } from "./ai.controller";

const router = Router();

const aiAssistantLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 15,
  message: "Too many AI assistant requests. Please wait a minute and try again.",
});

router.post("/assistant", aiAssistantLimiter, AiController.askAssistant);

export const AiRoutes = router;
