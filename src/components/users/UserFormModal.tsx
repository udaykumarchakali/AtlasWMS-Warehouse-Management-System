import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, UserPlus, UserRoundCog, X } from 'lucide-react';
import type { UserRole } from '../../types/auth';
import type { ManagedUser } from '../../types/userManagement';

export interface UserFormValues {
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
}

interface UserFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  editingUser: ManagedUser | null;
  existingUsers: ManagedUser[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (
    values: UserFormValues
  ) => Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string[]> }>;
}

interface FormErrors {
  username?: string;
  fullName?: string;
  password?: string;
  role?: string;
}

const AVAILABLE_ROLES: UserRole[] = ['Admin', 'Auditor', 'Technician'];

export function UserFormModal({
  isOpen,
  mode,
  editingUser,
  existingUsers,
  isSubmitting,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Technician');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && editingUser) {
      setUsername(editingUser.username);
      setFullName(editingUser.fullName);
      setRole(editingUser.role);
      setPassword('');
    } else {
      setUsername('');
      setFullName('');
      setRole('Technician');
      setPassword('');
    }
    setShowPassword(false);
    setFieldErrors({});
    setSubmitError(null);
  }, [isOpen, mode, editingUser]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const isEditMode = mode === 'edit';

  const validate = (): boolean => {
    const errors: FormErrors = {};
    const trimmedUsername = username.trim();
    const trimmedFullName = fullName.trim();

    if (!trimmedUsername) {
      errors.username = 'Username is required.';
    } else if (/\s/.test(trimmedUsername)) {
      errors.username = 'Username cannot contain spaces.';
    } else {
      const isDuplicate = existingUsers.some(
        (existing) =>
          existing.username.toLowerCase() === trimmedUsername.toLowerCase() &&
          (!isEditMode || existing.id !== editingUser?.id)
      );
      if (isDuplicate) {
        errors.username = `Username "${trimmedUsername}" is already taken.`;
      }
    }

    if (!trimmedFullName) {
      errors.fullName = 'Full name is required.';
    }

    if (!isEditMode && !password) {
      errors.password = 'Password is required.';
    } else if (password && password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    if (!AVAILABLE_ROLES.includes(role)) {
      errors.role = 'Please select a valid role.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      return;
    }

    const result = await onSubmit({
      username: username.trim(),
      fullName: fullName.trim(),
      password,
      role,
    });

    if (!result.ok) {
      if (result.fieldErrors) {
        const mappedErrors: FormErrors = {};
        if (result.fieldErrors.username?.[0]) {
          mappedErrors.username = result.fieldErrors.username[0];
        }
        if (result.fieldErrors.full_name?.[0]) {
          mappedErrors.fullName = result.fieldErrors.full_name[0];
        }
        if (result.fieldErrors.password?.[0]) {
          mappedErrors.password = result.fieldErrors.password[0];
        }
        if (result.fieldErrors.role?.[0]) {
          mappedErrors.role = result.fieldErrors.role[0];
        }
        if (Object.keys(mappedErrors).length > 0) {
          setFieldErrors(mappedErrors);
        }
      }
      setSubmitError(result.error ?? 'Unable to save user record.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
              {isEditMode ? (
                <UserRoundCog className="w-4 h-4" aria-hidden="true" />
              ) : (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="user-form-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {isEditMode ? `Edit User (${editingUser?.userId})` : 'Create User'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditMode
                  ? 'Update user profile details and role assignment.'
                  : 'Add a new warehouse account and assign an operational role.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close user form"
            className="p-2 -mr-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate>
          <div className="p-6 space-y-4">
            {submitError ? (
              <div
                role="alert"
                className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="user-form-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Username
              </label>
              <input
                id="user-form-username"
                type="text"
                value={username}
                disabled={isSubmitting}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) {
                    setFieldErrors((prev) => ({ ...prev, username: undefined }));
                  }
                  if (submitError) setSubmitError(null);
                }}
                placeholder="e.g. jane.doe"
                aria-invalid={Boolean(fieldErrors.username)}
                className={`w-full h-10 px-3 text-sm font-mono bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                  fieldErrors.username
                    ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                    : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                }`}
              />
              {fieldErrors.username ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.username}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="user-form-fullname"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="user-form-fullname"
                type="text"
                value={fullName}
                disabled={isSubmitting}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) {
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                  if (submitError) setSubmitError(null);
                }}
                placeholder="e.g. Jane Doe"
                aria-invalid={Boolean(fieldErrors.fullName)}
                className={`w-full h-10 px-3 text-sm bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                  fieldErrors.fullName
                    ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                    : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                }`}
              />
              {fieldErrors.fullName ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.fullName}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="user-form-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isEditMode ? 'New Password (optional)' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="user-form-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder={isEditMode ? 'Leave blank to keep current' : 'Minimum 6 characters'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  className={`w-full h-10 pl-3 pr-10 text-sm bg-white border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-50 ${
                    fieldErrors.password
                      ? 'border-red-400 focus:ring-red-600/20 focus:border-red-600'
                      : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  disabled={isSubmitting}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="user-form-role"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Role
              </label>
              <select
                id="user-form-role"
                value={role}
                disabled={isSubmitting}
                onChange={(e) => {
                  setRole(e.target.value as UserRole);
                  if (fieldErrors.role) {
                    setFieldErrors((prev) => ({ ...prev, role: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.role)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors disabled:bg-slate-50"
              >
                {AVAILABLE_ROLES.map((roleOption) => (
                  <option key={roleOption} value={roleOption}>
                    {roleOption}
                  </option>
                ))}
              </select>
              {fieldErrors.role ? (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.role}</p>
              ) : null}
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEditMode ? 'Save Changes' : 'Create User'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
