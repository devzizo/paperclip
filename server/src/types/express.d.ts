import type { AuthorizationActor } from "../services/authorization.js";

declare global {
  namespace Express {
    interface Request {
      actor: AuthorizationActor;
    }
  }
}

export {};
