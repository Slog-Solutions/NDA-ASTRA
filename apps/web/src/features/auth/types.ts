export interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  fullName?: string;
  roles: string[];
  facultyId: string | null;
}

export interface MeResponse {
  user: AuthenticatedUser;
  permissions: string[];
  mustChangePassword: boolean;
  csrfToken: string;
}

export interface LoginResponse {
  ok: boolean;
  previousLogin?: string | null;
}
