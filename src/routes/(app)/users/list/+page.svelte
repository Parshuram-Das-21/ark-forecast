<script lang="ts">
  import type { User } from '$types/domain';

  export let data;

  let searchTerm = '';
  let actionMessage = '';
  let actionError = '';
  let isSubmitting = false;

  const fallbackRows: User[] = [
    {
      id: 'row-1',
      firstName: 'First Name here',
      lastName: 'Last Name here',
      email: 'name@email.com',
      phone: '(415) 864-5966',
      createdAt: '2019-02-22T00:00:00Z',
      role: 'Admin',
      title: '',
      status: 'Active'
    },
    {
      id: 'row-2',
      firstName: 'First Name here',
      lastName: 'Last Name here',
      email: 'name@email.com',
      phone: '(415) 864-5966',
      createdAt: '2019-02-22T00:00:00Z',
      role: 'Employee',
      title: '',
      status: 'Invited'
    },
    {
      id: 'row-3',
      firstName: 'First Name here',
      lastName: 'Last Name here',
      email: 'name@email.com',
      phone: '(415) 864-5966',
      createdAt: '2019-02-22T00:00:00Z',
      role: 'Admin',
      title: '',
      status: 'Active'
    },
    {
      id: 'row-4',
      firstName: 'First Name here',
      lastName: 'Last Name here',
      email: 'name@email.com',
      phone: '(415) 864-5966',
      createdAt: '2019-02-22T00:00:00Z',
      role: 'Admin',
      title: '',
      status: 'Active'
    }
  ];

  let rows: User[] = data?.users?.length ? [...data.users] : [...fallbackRows];

  let confirmModal:
    | {
        type: 'delete' | 'status';
        row: User;
      }
    | null = null;

  let editModalOpen = false;
  let editForm: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    role: 'Admin' | 'Employee';
  } = {
    id: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: 'Employee'
  };

  const normalise = (value?: string) => value?.toLowerCase().trim() ?? '';

  const formatDate = (value?: string) => {
    if (!value) return 'Feb 22, 2019';

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric'
    }).format(new Date(value));
  };

  const clearFeedback = () => {
    actionMessage = '';
    actionError = '';
  };

  const replaceRow = (updated: User) => {
    rows = rows.map((row) => (row.id === updated.id ? updated : row));
  };

  const prependRow = (created: User) => {
    rows = [created, ...rows];
  };

  const removeRow = (id: string) => {
    rows = rows.filter((row) => row.id !== id);
  };

  const resetSearch = () => {
    searchTerm = '';
  };

  const openEdit = (row: User) => {
    clearFeedback();
    editForm = {
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      role: row.role
    };
    editModalOpen = true;
  };

  const closeEdit = () => {
    editModalOpen = false;
  };

  const saveEdit = async () => {
    clearFeedback();
    isSubmitting = true;

    try {
      const response = await fetch(`/api/users/${editForm.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'edit',
          firstName: editForm.firstName,
          lastName: editForm.lastName || null,
          email: editForm.email,
          phone: editForm.phone,
          role: editForm.role
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to update user.');
      }

      replaceRow(payload.user);
      actionMessage = 'User updated successfully.';
      editModalOpen = false;
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to update user.';
    } finally {
      isSubmitting = false;
    }
  };

  const duplicateUser = async (row: User) => {
    clearFeedback();
    isSubmitting = true;

    try {
      const response = await fetch(`/api/users/${row.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          action: 'duplicate'
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to duplicate user.');
      }

      prependRow(payload.user);
      actionMessage = 'User duplicated successfully.';
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to duplicate user.';
    } finally {
      isSubmitting = false;
    }
  };

  const openDelete = (row: User) => {
    clearFeedback();
    confirmModal = { type: 'delete', row };
  };

  const openStatus = (row: User) => {
    clearFeedback();
    confirmModal = { type: 'status', row };
  };

  const closeConfirm = () => {
    confirmModal = null;
  };

  const confirmAction = async () => {
    if (!confirmModal) return;

    clearFeedback();
    isSubmitting = true;

    try {
      if (confirmModal.type === 'delete') {
        const response = await fetch(`/api/users/${confirmModal.row.id}`, {
          method: 'DELETE'
        });

        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.message ?? 'Unable to delete user.');
        }

        removeRow(confirmModal.row.id);
        actionMessage = 'User deleted successfully.';
      } else {
        const nextStatus = confirmModal.row.status === 'Disabled' ? 'active' : 'disabled';
        const response = await fetch(`/api/users/${confirmModal.row.id}`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            action: 'status',
            status: nextStatus
          })
        });

        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.message ?? 'Unable to update user status.');
        }

        replaceRow(payload.user);
        actionMessage = nextStatus === 'disabled' ? 'User disabled successfully.' : 'User enabled successfully.';
      }

      confirmModal = null;
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to complete user action.';
    } finally {
      isSubmitting = false;
    }
  };

  const statusActionLabel = (row: User) => (row.status === 'Disabled' ? 'Enable user' : 'Disable user');

  type UserListRow = (typeof rows)[number];

  $: filteredRows = rows.filter((row: UserListRow) => {
    const query = normalise(searchTerm);

    if (!query) {
      return true;
    }

    return [row.firstName, row.lastName, row.email, row.phone, row.role, row.status, formatDate(row.createdAt)]
      .map(normalise)
      .some((value) => value.includes(query));
  });
</script>

<div class="users-page mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Users List</h1>

    <a
      href="/users/add"
      class="inline-flex min-h-[48px] w-full items-center justify-center gap-[12px] rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[16px] font-semibold text-white sm:w-auto sm:min-w-[226px]"
    >
      <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[2.4]">
        <path d="M12 5v14"></path>
        <path d="M5 12h14"></path>
      </svg>
      Add New User
    </a>
  </div>

  <section class="overflow-hidden rounded-[12px] border border-border bg-surface">
    <div class="px-[18px] pb-[24px] pt-[24px] sm:px-[24px] lg:px-[36px] lg:pb-[28px] lg:pt-[34px]">
      <div class="flex flex-col gap-[12px] sm:flex-row sm:items-center">
        <div class="flex h-[56px] w-full items-center rounded-[12px] border border-border bg-surface px-[16px] sm:w-[340px]">
          <input
            type="text"
            bind:value={searchTerm}
            placeholder="Search keywords"
            aria-label="Search users"
            class="w-full border-0 bg-transparent p-0 text-[17px] font-normal text-muted outline-none"
          />
          <button type="button" aria-label="Search users" class="inline-flex h-[28px] w-[28px] items-center justify-center text-[#2876f6]">
            <svg viewBox="0 0 24 24" class="h-[24px] w-[24px] fill-none stroke-current stroke-[2.2]">
              <circle cx="11" cy="11" r="6.5"></circle>
              <path d="m16 16 5 5"></path>
            </svg>
          </button>
        </div>

        <button
          type="button"
          on:click={resetSearch}
          class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[17px] font-semibold text-white sm:w-auto sm:min-w-[114px]"
        >
          Reset
        </button>
      </div>
    </div>

    <div class="users-grid-scroll border-t border-border/0 px-[18px] pb-[96px] sm:px-[24px] lg:px-[36px] lg:pb-[182px]">
      <div class="users-grid">
      {#if actionMessage}
        <div class="mb-4 rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-[15px] font-medium text-[#1d4ed8]">
          {actionMessage}
        </div>
      {/if}

      {#if actionError}
        <div class="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[15px] font-medium text-[#dc2626]">
          {actionError}
        </div>
      {/if}

      <div class="grid-row grid-row--head border-b border-border text-text">
        <div>First Name</div>
        <div>Last Name</div>
        <div>Email</div>
        <div>Phone</div>
        <div>Date</div>
        <div>Status</div>
        <div>Actions</div>
      </div>

      {#each filteredRows as row}
        <div class="grid-row border-b border-border text-muted">
          <div data-label="First Name" class="truncate-cell font-semibold text-[#2876f6]" title={row.firstName}>
            <span class="cell-value">{row.firstName}</span>
          </div>
          <div data-label="Last Name" class="truncate-cell" title={row.lastName}>
            <span class="cell-value">{row.lastName}</span>
          </div>
          <div data-label="Email" class="truncate-cell" title={row.email}>
            <span class="cell-value">{row.email}</span>
          </div>
          <div data-label="Phone" class="truncate-cell" title={row.phone}>
            <span class="cell-value">{row.phone}</span>
          </div>
          <div data-label="Date">
            <span class="cell-value">{formatDate(row.createdAt)}</span>
          </div>
          <div data-label="Status">
            <span class="cell-value">{row.status}</span>
          </div>
          <div data-label="Actions" class="actions-cell">
            <div class="flex items-center gap-[8px]">
              <button type="button" class="action-icon" aria-label={statusActionLabel(row)} title={statusActionLabel(row)} on:click={() => openStatus(row)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="M12 3 3.8 17.2a1.2 1.2 0 0 0 1 1.8h14.4a1.2 1.2 0 0 0 1-1.8L12 3Z"></path>
                  <path d="M12 9v4"></path>
                  <circle cx="12" cy="16" r="1"></circle>
                </svg>
              </button>
              <button type="button" class="action-icon" aria-label="Edit user" on:click={() => openEdit(row)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="m4 20 4.2-1 9.1-9.1a2.1 2.1 0 0 0 0-3l-.2-.2a2.1 2.1 0 0 0-3 0L5 15.8 4 20Z"></path>
                  <path d="m13.5 7.5 3 3"></path>
                </svg>
              </button>
              <button type="button" class="action-icon" aria-label="Duplicate user" on:click={() => duplicateUser(row)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <rect x="7" y="7" width="10" height="10" rx="1.6"></rect>
                  <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4H18a1.5 1.5 0 0 1 1.5 1.5V13A1.5 1.5 0 0 1 18 14.5H17"></path>
                </svg>
              </button>
              <button type="button" class="action-icon" aria-label="Delete user" on:click={() => openDelete(row)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="M5 7h14"></path>
                  <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"></path>
                  <path d="M7 7l1 12h8l1-12"></path>
                </svg>
              </button>
            </div>
          </div>
        </div>
      {/each}

      {#if filteredRows.length === 0}
        <div class="flex min-h-[120px] items-center justify-center py-10 text-[16px] text-muted">
          No users match your search.
        </div>
      {/if}
      </div>
    </div>
  </section>
</div>

{#if editModalOpen}
  <div class="modal-backdrop">
    <div class="modal-card">
      <div class="mb-5 flex items-center justify-between gap-4">
        <h2 class="text-[24px] font-bold text-text">Edit User</h2>
        <button type="button" class="modal-close" aria-label="Close edit modal" on:click={closeEdit}>×</button>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <label class="modal-label">
          <span>First Name</span>
          <input bind:value={editForm.firstName} class="modal-input" />
        </label>
        <label class="modal-label">
          <span>Last Name</span>
          <input bind:value={editForm.lastName} class="modal-input" />
        </label>
        <label class="modal-label">
          <span>Email</span>
          <input bind:value={editForm.email} type="email" class="modal-input" />
        </label>
        <label class="modal-label">
          <span>Phone</span>
          <input bind:value={editForm.phone} class="modal-input" />
        </label>
        <label class="modal-label md:col-span-2">
          <span>Role</span>
          <select bind:value={editForm.role} class="modal-input">
            <option value="Admin">Admin</option>
            <option value="Employee">Employee</option>
          </select>
        </label>
      </div>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" class="modal-secondary" on:click={closeEdit}>Cancel</button>
        <button type="button" class="modal-primary" disabled={isSubmitting} on:click={saveEdit}>Save</button>
      </div>
    </div>
  </div>
{/if}

{#if confirmModal}
  <div class="modal-backdrop">
    <div class="modal-card modal-card--confirm">
      <h2 class="text-[24px] font-bold text-text">
        {confirmModal.type === 'delete' ? 'Delete User' : statusActionLabel(confirmModal.row)}
      </h2>
      <p class="mt-3 text-[16px] leading-[1.5] text-muted">
        {#if confirmModal.type === 'delete'}
          Are you sure you want to delete {confirmModal.row.firstName} {confirmModal.row.lastName}? This action cannot be undone.
        {:else}
          Are you sure you want to {confirmModal.row.status === 'Disabled' ? 'enable' : 'disable'} {confirmModal.row.firstName} {confirmModal.row.lastName}?
        {/if}
      </p>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" class="modal-secondary" on:click={closeConfirm}>No</button>
        <button type="button" class="modal-primary" disabled={isSubmitting} on:click={confirmAction}>Yes</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .users-grid-scroll {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .users-grid {
    display: block;
    --users-grid-columns: 138px 138px 176px 138px 118px 92px 120px;
  }

  .grid-row {
    display: grid;
    grid-template-columns: var(--users-grid-columns);
    align-items: center;
    column-gap: 20px;
    min-height: 98px;
    font-size: 14px;
    line-height: 1.25;
  }

  .grid-row > div {
    justify-self: start;
    width: 100%;
    text-align: left;
    min-width: 0;
  }

  .grid-row--head {
    min-height: 78px;
    font-size: 16px;
    font-weight: 600;
  }

  .grid-row > div:last-child {
    width: 120px;
  }

  .truncate-cell {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .action-icon {
    display: inline-flex;
    height: 32px;
    width: 32px;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    background: #eaf2ff;
    color: #2876f6;
  }

  :global(.dark) .action-icon {
    background: rgba(40, 118, 246, 0.18);
    color: #2876f6;
  }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(15, 23, 42, 0.48);
  }

  .modal-card {
    width: min(100%, 680px);
    border-radius: 16px;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    padding: 28px;
    box-shadow: 0 18px 48px rgba(15, 23, 42, 0.2);
  }

  .modal-card--confirm {
    width: min(100%, 520px);
  }

  .modal-close {
    display: inline-flex;
    height: 40px;
    width: 40px;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background: transparent;
    font-size: 28px;
    line-height: 1;
    color: var(--color-text);
  }

  .modal-label {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text);
  }

  .modal-input {
    height: 48px;
    width: 100%;
    border-radius: 12px;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    padding: 0 16px;
    font-size: 16px;
    color: var(--color-text);
    outline: none;
  }

  .modal-primary,
  .modal-secondary {
    display: inline-flex;
    min-width: 110px;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    padding: 12px 18px;
    font-size: 16px;
    font-weight: 600;
  }

  .modal-primary {
    border: 1px solid #2876f6;
    background: #2876f6;
    color: #fff;
  }

  .modal-secondary {
    border: 1px solid var(--color-border);
    background: transparent;
    color: var(--color-text);
  }

  :global(.dark) .modal-card {
    background: var(--color-surface-elevated);
  }

  :global(.dark) .modal-input {
    background: color-mix(in srgb, var(--color-surface-elevated) 92%, black 8%);
  }

  @media (max-width: 1180px) {
    .users-page {
      max-width: none;
      overflow-x: visible;
    }

    .users-grid {
      min-width: 1040px;
    }
  }
</style>
