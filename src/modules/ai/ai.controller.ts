import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { sendResponse } from "../../utils/sendResponse";
import { AiService, AiServiceError } from "./ai.service";
import { IAiAssistantRequest, IAiChatMessage } from "./ai.interface";

const MAX_MESSAGE_LENGTH = 1000;
const MIN_MESSAGE_LENGTH = 3;
const MAX_LOCATION_LENGTH = 100;
const MAX_HISTORY_ITEMS = 6;
const MAX_HISTORY_CONTENT_LENGTH = 500;

const sendValidationError = (
  res: Response,
  path: string,
  message: string
): void => {
  res.status(httpStatus.BAD_REQUEST).json({
    success: false,
    statusCode: httpStatus.BAD_REQUEST,
    message,
    errorDetails: [{ path, message }],
  });
};

const validateAssistantPayload = (
  body: unknown
): { data?: IAiAssistantRequest; error?: { path: string; message: string } } => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      error: { path: "body", message: "Request body must be a JSON object." },
    };
  }

  const raw = body as Record<string, unknown>;

  if (typeof raw.message !== "string") {
    return {
      error: { path: "message", message: "message is required and must be a string." },
    };
  }

  const trimmedMessage = raw.message.trim();
  if (trimmedMessage.length < MIN_MESSAGE_LENGTH) {
    return {
      error: {
        path: "message",
        message: `message must be at least ${MIN_MESSAGE_LENGTH} characters.`,
      },
    };
  }
  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    return {
      error: {
        path: "message",
        message: `message must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
      },
    };
  }

  let location: string | undefined;
  if (raw.location !== undefined && raw.location !== null && raw.location !== "") {
    if (typeof raw.location !== "string") {
      return {
        error: { path: "location", message: "location must be a string." },
      };
    }
    const trimmedLocation = raw.location.trim();
    if (trimmedLocation.length > MAX_LOCATION_LENGTH) {
      return {
        error: {
          path: "location",
          message: `location must not exceed ${MAX_LOCATION_LENGTH} characters.`,
        },
      };
    }
    location = trimmedLocation;
  }

  let maxPrice: number | undefined;
  if (raw.maxPrice !== undefined && raw.maxPrice !== null && raw.maxPrice !== "") {
    const parsedPrice =
      typeof raw.maxPrice === "number" ? raw.maxPrice : Number(raw.maxPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1_000_000) {
      return {
        error: {
          path: "maxPrice",
          message: "maxPrice must be a positive number.",
        },
      };
    }
    maxPrice = parsedPrice;
  }

  let history: IAiChatMessage[] | undefined;
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) {
      return {
        error: { path: "history", message: "history must be an array." },
      };
    }
    if (raw.history.length > MAX_HISTORY_ITEMS) {
      return {
        error: {
          path: "history",
          message: `history must not exceed ${MAX_HISTORY_ITEMS} messages.`,
        },
      };
    }

    const sanitizedHistory: IAiChatMessage[] = [];
    for (let i = 0; i < raw.history.length; i++) {
      const item = raw.history[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return {
          error: {
            path: `history[${i}]`,
            message: "Each history item must be an object.",
          },
        };
      }
      const entry = item as Record<string, unknown>;
      if (entry.role !== "user" && entry.role !== "assistant") {
        return {
          error: {
            path: `history[${i}].role`,
            message: 'role must be "user" or "assistant".',
          },
        };
      }
      if (typeof entry.content !== "string") {
        return {
          error: {
            path: `history[${i}].content`,
            message: "content must be a string.",
          },
        };
      }
      const trimmedContent = entry.content.trim();
      if (!trimmedContent || trimmedContent.length > MAX_HISTORY_CONTENT_LENGTH) {
        return {
          error: {
            path: `history[${i}].content`,
            message: `content must be between 1 and ${MAX_HISTORY_CONTENT_LENGTH} characters.`,
          },
        };
      }
      sanitizedHistory.push({
        role: entry.role,
        content: trimmedContent,
      });
    }
    history = sanitizedHistory;
  }

  return {
    data: {
      message: trimmedMessage,
      location,
      maxPrice,
      history,
    },
  };
};

const askAssistant = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validation = validateAssistantPayload(req.body);
    if (validation.error || !validation.data) {
      sendValidationError(
        res,
        validation.error?.path || "body",
        validation.error?.message || "Invalid request payload."
      );
      return;
    }

    const result = await AiService.askAssistant(validation.data);

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "AI assistant response generated successfully.",
      data: result,
    });
  } catch (error) {
    if (error instanceof AiServiceError) {
      res.status(error.statusCode).json({
        success: false,
        statusCode: error.statusCode,
        message: error.message,
      });
      return;
    }
    next(error);
  }
};

export const AiController = {
  askAssistant,
};
