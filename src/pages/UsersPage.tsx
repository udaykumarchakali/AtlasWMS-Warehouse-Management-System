import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { userService } from '../api';
import { DataTable, type TableColumn } from '../components/ui/DataTable';
import { FilterBar, type FilterOption } from '../components/ui/FilterBar';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionCard } from '../components/ui/SectionCard';
import { StatCard } from '../components/ui/StatCard';
import { StatusText } from '../components/ui/StatusText';
import { UserFormModal, type UserFormValues } from '../components/users/UserFormModal';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import type { ManagedUser, UserAccountStatus } from '../types/userManagement';

type UserStatusFilter = 'all' | UserAccountStatus;

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { can } = usePermissions();
  const canManageUsers = can('manage_users');

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<UserStatusFilter>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (!canManageUsers) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);

      const result = await userService.listUsers(signal);
      if (signal?.aborted) {
        return;
      }

      if (result.ok) {
        setUsers(result.data);
        setLoadError(null);
      } else if (result.error.code !== 'REQUEST_ABORTED') {
        setLoadError(result.error.message);
      }

      setIsLoading(false);
    },
    [canManageUsers]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchUsers(controller.signal);
    return () => controller.abort();
  }, [fetchUsers, reloadNonce]);

  const isCurrentLoggedInUser = (target: ManagedUser): boolean => {
    if (!currentUser) return false;
    return (
      target.id === currentUser.id ||
      target.username.toLowerCase() === currentUser.username.toLowerCase()
    );
  };

  const summary = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'active').length;
    const inactive = users.filter((u) => u.status === 'inactive').length;
    const admins = users.filter((u) => u.role === 'Admin').length;
    return { total, active, inactive, admins };
  }, [users]);

  const filterOptions: FilterOption<UserStatusFilter>[] = useMemo(
    () => [
      { value: 'all', label: 'All Users', count: users.length },
      {
        value: 'active',
        label: 'Active',
        count: users.filter((u) => u.status === 'active').length,
      },
      {
        value: 'inactive',
        label: 'Inactive',
        count: users.filter((u) => u.status === 'inactive').length,
      },
    ],
    [users]
  );

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((account) => {
      const matchesStatus =
        selectedStatus === 'all' || account.status === selectedStatus;
      const matchesQuery =
        query.length === 0 ||
        account.userId.toLowerCase().includes(query) ||
        account.username.toLowerCase().includes(query) ||
        account.fullName.toLowerCase().includes(query) ||
        account.role.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [users, searchQuery, selectedStatus]);

  const handleOpenCreateModal = () => {
    if (!canManageUsers) return;
    setModalMode('create');
    setEditingUser(null);
    setIsModalOpen(true);
    setErrorMessage(null);
  };

  const handleOpenEditModal = (target: ManagedUser) => {
    if (!canManageUsers) return;
    setModalMode('edit');
    setEditingUser(target);
    setIsModalOpen(true);
    setErrorMessage(null);
  };

  const handleToggleUserStatus = async (target: ManagedUser) => {
    if (!canManageUsers || togglingUserId) return;

    setSuccessMessage(null);
    setErrorMessage(null);

    if (isCurrentLoggedInUser(target) && target.status === 'active') {
      setErrorMessage(
        'You cannot deactivate your own currently logged-in account.'
      );
      return;
    }

    const nextStatus: UserAccountStatus =
      target.status === 'active' ? 'inactive' : 'active';

    setTogglingUserId(target.id);
    const result = await userService.toggleUserStatus(target.id, {
      status: nextStatus,
    });
    setTogglingUserId(null);

    if (!result.ok) {
      setErrorMessage(result.error.message);
      return;
    }

    const updatedUser = result.data;
    setUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );

    setSuccessMessage(
      updatedUser.status === 'active'
        ? `User ${updatedUser.username} (${updatedUser.userId}) has been activated.`
        : `User ${updatedUser.username} (${updatedUser.userId}) has been deactivated.`
    );
  };

  const handleFormSubmit = async (
    values: UserFormValues
  ): Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
  }> => {
    if (!canManageUsers) {
      return { ok: false, error: 'You do not have permission to manage users.' };
    }

    setIsSubmitting(true);

    if (modalMode === 'create') {
      const result = await userService.createUser({
        username: values.username,
        fullName: values.fullName,
        password: values.password,
        role: values.role,
      });
      setIsSubmitting(false);

      if (!result.ok) {
        return {
          ok: false,
          error: result.error.message,
          fieldErrors: result.error.fieldErrors,
        };
      }

      const createdUser = result.data;
      setUsers((prev) => [...prev, createdUser]);
      setIsModalOpen(false);
      setErrorMessage(null);
      setSuccessMessage(
        `User ${createdUser.username} (${createdUser.userId}) created with ${createdUser.role} role.`
      );
      return { ok: true };
    }

    if (modalMode === 'edit' && editingUser) {
      const result = await userService.updateUser({
        id: editingUser.id,
        username: values.username,
        fullName: values.fullName,
        role: values.role,
        password: values.password || undefined,
      });
      setIsSubmitting(false);

      if (!result.ok) {
        return {
          ok: false,
          error: result.error.message,
          fieldErrors: result.error.fieldErrors,
        };
      }

      const updatedUser = result.data;
      setUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
      );
      setIsModalOpen(false);
      setEditingUser(null);
      setErrorMessage(null);
      setSuccessMessage(
        `Updated account ${updatedUser.username} (${updatedUser.userId}) — Role: ${updatedUser.role}.`
      );
      return { ok: true };
    }

    setIsSubmitting(false);
    return { ok: false, error: 'Unable to complete user update.' };
  };

  const columns: TableColumn<ManagedUser>[] = [
    {
      key: 'userId',
      header: 'User ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-900">
          {row.userId}
        </span>
      ),
    },
    {
      key: 'username',
      header: 'Username',
      render: (row) => (
        <div className="inline-flex items-center gap-2">
          <span className="font-mono text-xs font-medium text-slate-900">
            {row.username}
          </span>
          {isCurrentLoggedInUser(row) ? (
            <span className="text-[11px] text-blue-700 font-medium">
              (Current)
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'fullName',
      header: 'Full Name',
      render: (row) => (
        <span className="text-sm text-slate-800">{row.fullName}</span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span className="text-sm font-medium text-slate-700">{row.role}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.status === 'active' ? (
          <StatusText label="Active" tone="nominal" />
        ) : (
          <StatusText label="Inactive" tone="neutral" />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const isSelf = isCurrentLoggedInUser(row);
        const isActive = row.status === 'active';
        const isRowToggling = togglingUserId === row.id;

        return (
          <div className="inline-flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isRowToggling}
              onClick={() => handleOpenEditModal(row)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              disabled={(isSelf && isActive) || isRowToggling}
              onClick={() => void handleToggleUserStatus(row)}
              title={
                isSelf && isActive
                  ? 'You cannot deactivate your own currently logged-in account'
                  : undefined
              }
              className={`px-2.5 py-1.5 text-xs font-medium border rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                (isSelf && isActive) || isRowToggling
                  ? 'text-slate-400 bg-slate-50 border-slate-200 cursor-not-allowed'
                  : isActive
                    ? 'text-red-700 bg-white border-red-200 hover:bg-red-50 cursor-pointer'
                    : 'text-emerald-700 bg-white border-emerald-200 hover:bg-emerald-50 cursor-pointer'
              }`}
            >
              {isRowToggling ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  <span>Updating...</span>
                </>
              ) : isActive ? (
                <>
                  <UserX className="w-3 h-3" aria-hidden="true" />
                  <span>Deactivate</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3 h-3" aria-hidden="true" />
                  <span>Activate</span>
                </>
              )}
            </button>
          </div>
        );
      },
    },
  ];

  const activeError = errorMessage ?? loadError;

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Admin-only management of warehouse accounts, assigned roles, and account activation status."
        actions={
          canManageUsers ? (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create User</span>
            </button>
          ) : undefined
        }
      />

      {successMessage ? (
        <div
          role="status"
          className="px-4 py-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            aria-label="Dismiss success notification"
            className="p-1 text-emerald-700 hover:text-emerald-950 rounded cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {activeError ? (
        <div
          role="alert"
          className="px-4 py-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{activeError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {loadError ? (
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Dismiss error notification"
                className="p-1 text-red-700 hover:text-red-950 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={summary.total}
          detail="Registered warehouse accounts"
          icon={<Users className="w-4 h-4" aria-hidden="true" />}
        />
        <StatCard
          label="Active Users"
          value={summary.active}
          detail="Enabled for facility login"
          icon={<UserCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
        />
        <StatCard
          label="Inactive Users"
          value={summary.inactive}
          detail="Deactivated accounts"
          icon={<UserX className="w-4 h-4 text-slate-500" aria-hidden="true" />}
        />
        <StatCard
          label="Administrators"
          value={summary.admins}
          detail="Full system control"
          icon={<ShieldCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />}
        />
      </div>

      <FilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search ID, username, name, or role..."
        options={filterOptions}
        selectedOption={selectedStatus}
        onSelectOption={setSelectedStatus}
      />

      <SectionCard
        title="Warehouse User Accounts"
        subtitle={`Showing ${filteredUsers.length} of ${users.length} accounts`}
        noPadding
      >
        {isLoading && users.length === 0 ? (
          <div className="py-12 px-5 text-center space-y-2">
            <Loader2 className="w-6 h-6 mx-auto text-blue-600 animate-spin" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">
              Loading warehouse user accounts...
            </p>
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filteredUsers}
            rowKey={(row) => row.id}
            emptyTitle="No users match your search"
            emptyDescription="Adjust your search query or account status filter to view matching users."
            onResetFilters={
              searchQuery || selectedStatus !== 'all'
                ? () => {
                    setSearchQuery('');
                    setSelectedStatus('all');
                  }
                : undefined
            }
          />
        )}
      </SectionCard>

      <UserFormModal
        isOpen={isModalOpen}
        mode={modalMode}
        editingUser={editingUser}
        existingUsers={users}
        isSubmitting={isSubmitting}
        onClose={() => {
          setIsModalOpen(false);
          setEditingUser(null);
        }}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}
