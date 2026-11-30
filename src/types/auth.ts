export type UserRole = 'Admin' | 'Auditor' | 'Technician';

export type Permission =
  | 'view_dashboard'
  | 'view_warehouse_map'
  | 'view_pallets'
  | 'load_pallet'
  | 'unload_pallet'
  | 'view_shuttle_status'
  | 'manage_users'
  | 'view_settings'
  | 'manage_settings';

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole;
  displayName: string;
}

export interface DemoAccount extends AuthUser {
  password: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; error: string };

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  isCheckingSession: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  login: (credentials: LoginCredentials) => Promise<AuthResult>;
  logout: () => void;
}
