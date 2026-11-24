import type { Permission } from "@nda/permissions";

export interface AuthContext {
  userId: string;
  username: string;
  displayName: string;
  sessionId: string;
  csrfToken: string;
  roles: string[];
  permissions: Set<Permission | string>;
  mustChangePassword: boolean;
  facultyId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      rid: string;
      auth?: AuthContext;
    }
  }
}
export {};
