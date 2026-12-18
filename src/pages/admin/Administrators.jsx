import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, LockKeyhole, RefreshCw, Shield, Trash2, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import {
  changeMyPassword,
  createAdministrator,
  deleteAdministrator,
  getAdministrators,
  updateAdministrator,
} from '../../services/authService';
import './Administrators.css';

const formatDate = value => value
  ? new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
  : '—';

export default function Administrators() {
  const [data, setData] = useState({ currentAdminId: '', role: 'admin', administrators: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  // Add administrator form (owner only)
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Reset password modal (owner only)
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [busyId, setBusyId] = useState('');

  // Change own password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [ownNewPassword, setOwnNewPassword] = useState('');
  const [ownConfirmPassword, setOwnConfirmPassword] = useState('');
  const [showOwnPassword, setShowOwnPassword] = useState(false);
  const [changingOwn, setChangingOwn] = useState(false);

  const isOwner = data.role === 'owner';

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getAdministrators(controller.signal)
      .then(result => {
        if (!controller.signal.aborted) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [refreshTick]);

  async function handleCreate(event) {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    setError('');
    setNotice('');
    try {
      const result = await createAdministrator({ email: newEmail, password: newPassword });
      setNewEmail('');
      setNewPassword('');
      setNotice(`Administrator ${result.administrator.email} has been added.`);
      setRefreshTick(t => t + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(admin) {
    if (busyId) return;
    const nextActive = !admin.active;
    if (!nextActive && !window.confirm(`Disable ${admin.email}? Their active sessions will be signed out immediately.`)) {
      return;
    }
    setBusyId(admin.id);
    setError('');
    setNotice('');
    try {
      await updateAdministrator(admin.id, { active: nextActive });
      setNotice(`${admin.email} is now ${nextActive ? 'active' : 'disabled'}.`);
      setRefreshTick(t => t + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleDelete(admin) {
    if (busyId) return;
    if (!window.confirm(`Permanently delete ${admin.email}? This action cannot be undone.`)) {
      return;
    }
    setBusyId(admin.id);
    setError('');
    setNotice('');
    try {
      await deleteAdministrator(admin.id);
      setNotice(`Administrator ${admin.email} has been deleted.`);
      setRefreshTick(t => t + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleResetSubmit(event) {
    event.preventDefault();
    if (!resetTarget || busyId) return;
    setBusyId(resetTarget.id);
    setError('');
    setNotice('');
    try {
      await updateAdministrator(resetTarget.id, { password: resetPassword });
      setNotice(`Password reset for ${resetTarget.email}. They will need to sign in again.`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleChangeOwnPassword(event) {
    event.preventDefault();
    if (changingOwn) return;
    setError('');
    setNotice('');
    if (ownNewPassword !== ownConfirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setChangingOwn(true);
    try {
      await changeMyPassword({ currentPassword, newPassword: ownNewPassword });
      setCurrentPassword('');
      setOwnNewPassword('');
      setOwnConfirmPassword('');
      setNotice('Your password has been updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingOwn(false);
    }
  }

  return (
    <div className="adm-admins">
      <header className="adm-admins-header">
        <div>
          <span className="adm-admins-kicker">SYSTEM · ACCESS CONTROL</span>
          <h1>Administrators</h1>
          <p>Manage administrator accounts, roles, and account security.</p>
        </div>
        <button
          type="button"
          className="adm-admins-refresh"
          onClick={() => setRefreshTick(t => t + 1)}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? 'adm-admins-spin' : ''} />
          Refresh
        </button>
      </header>

      {error && <p className="adm-admins-error" role="alert">{error}</p>}
      {notice && <p className="adm-admins-notice" role="status">{notice}</p>}

      {isOwner && (
        <section className="adm-admins-card" aria-labelledby="adm-add-admin-title">
          <div className="adm-admins-card-head">
            <div>
              <h2 id="adm-add-admin-title">Add administrator</h2>
              <p>Create a new administrator account with a temporary password (12–128 characters).</p>
            </div>
            <UserPlus size={20} />
          </div>
          <form className="adm-admins-add-form" onSubmit={handleCreate}>
            <label className="adm-admins-field">
              <span>Email address</span>
              <input
                type="email"
                required
                maxLength={254}
                placeholder="admin@kindpetsoul.org"
                value={newEmail}
                onChange={event => setNewEmail(event.target.value)}
                disabled={creating}
              />
            </label>
            <label className="adm-admins-field">
              <span>Temporary password</span>
              <div className="adm-admins-pw-wrap">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={12}
                  maxLength={128}
                  placeholder="Minimum 12 characters"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  disabled={creating}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(v => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button type="submit" className="adm-admins-primary" disabled={creating}>
              <UserPlus size={17} />
              {creating ? 'Creating…' : 'Add administrator'}
            </button>
          </form>
        </section>
      )}

      <section className="adm-admins-card" aria-labelledby="adm-list-title">
        <div className="adm-admins-card-head">
          <div>
            <h2 id="adm-list-title">{isOwner ? `Administrator accounts (${data.administrators.length})` : 'Your account'}</h2>
            <p>{isOwner ? 'Enable, disable, or reset passwords for team administrators.' : 'Only the account owner can add or manage other administrators.'}</p>
          </div>
          <Shield size={20} />
        </div>

        <div className="adm-admins-table-wrap">
          <table className="adm-admins-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                {isOwner && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading && !data.administrators.length ? (
                <tr><td colSpan={isOwner ? 5 : 4}>Loading administrators…</td></tr>
              ) : data.administrators.length ? (
                data.administrators.map(admin => {
                  const isSelf = admin.id === data.currentAdminId;
                  const canManage = isOwner && admin.role !== 'owner' && !isSelf;
                  return (
                    <tr key={admin.id}>
                      <td>
                        <strong>{admin.email}</strong>
                        {isSelf && <span className="adm-admins-you">You</span>}
                      </td>
                      <td>
                        <span className={`adm-admins-role role-${admin.role}`}>{admin.role}</span>
                      </td>
                      <td>
                        <span className={`adm-admins-status ${admin.active ? 'is-active' : 'is-disabled'}`}>
                          {admin.active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>{formatDate(admin.createdAt)}</td>
                      {isOwner && (
                        <td>
                          {canManage ? (
                            <div className="adm-admins-row-actions">
                              <button
                                type="button"
                                className="adm-admins-secondary"
                                disabled={busyId === admin.id}
                                onClick={() => handleToggleActive(admin)}
                              >
                                {admin.active ? <UserX size={15} /> : <UserCheck size={15} />}
                                {admin.active ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                className="adm-admins-secondary"
                                disabled={busyId === admin.id}
                                onClick={() => {
                                  setResetTarget(admin);
                                  setResetPassword('');
                                  setShowResetPassword(false);
                                }}
                              >
                                <KeyRound size={15} />
                                Reset password
                              </button>
                              <button
                                type="button"
                                className="adm-admins-danger"
                                disabled={busyId === admin.id}
                                onClick={() => handleDelete(admin)}
                              >
                                <Trash2 size={15} />
                                Delete
                              </button>
                            </div>
                          ) : (
                            <span className="adm-admins-muted">Protected</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={isOwner ? 5 : 4}>No administrator accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-admins-card" aria-labelledby="adm-own-pw-title">
        <div className="adm-admins-card-head">
          <div>
            <h2 id="adm-own-pw-title">Change my password</h2>
            <p>Use a strong password between 12 and 128 characters.</p>
          </div>
          <LockKeyhole size={20} />
        </div>
        <form className="adm-admins-pw-form" onSubmit={handleChangeOwnPassword}>
          <label className="adm-admins-field">
            <span>Current password</span>
            <input
              type={showOwnPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={event => setCurrentPassword(event.target.value)}
              disabled={changingOwn}
            />
          </label>
          <label className="adm-admins-field">
            <span>New password</span>
            <input
              type={showOwnPassword ? 'text' : 'password'}
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              placeholder="Minimum 12 characters"
              value={ownNewPassword}
              onChange={event => setOwnNewPassword(event.target.value)}
              disabled={changingOwn}
            />
          </label>
          <label className="adm-admins-field">
            <span>Confirm new password</span>
            <input
              type={showOwnPassword ? 'text' : 'password'}
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={ownConfirmPassword}
              onChange={event => setOwnConfirmPassword(event.target.value)}
              disabled={changingOwn}
            />
          </label>
          <div className="adm-admins-pw-actions">
            <label className="adm-admins-check">
              <input
                type="checkbox"
                checked={showOwnPassword}
                onChange={event => setShowOwnPassword(event.target.checked)}
              />
              Show passwords
            </label>
            <button type="submit" className="adm-admins-primary" disabled={changingOwn}>
              <LockKeyhole size={16} />
              {changingOwn ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </section>

      {resetTarget && (
        <div
          className="adm-admins-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !busyId) setResetTarget(null);
          }}
        >
          <form className="adm-admins-modal" role="dialog" aria-modal="true" aria-labelledby="adm-reset-title" onSubmit={handleResetSubmit}>
            <header className="adm-admins-modal-head">
              <div>
                <h2 id="adm-reset-title">Reset password</h2>
                <p>{resetTarget.email}</p>
              </div>
              <button
                type="button"
                className="adm-admins-modal-close"
                aria-label="Close dialog"
                disabled={!!busyId}
                onClick={() => setResetTarget(null)}
              >
                <X size={18} />
              </button>
            </header>
            <label className="adm-admins-field">
              <span>New password (12–128 characters)</span>
              <div className="adm-admins-pw-wrap">
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  minLength={12}
                  maxLength={128}
                  placeholder="Enter new password"
                  value={resetPassword}
                  onChange={event => setResetPassword(event.target.value)}
                  disabled={!!busyId}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(v => !v)}
                  aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                >
                  {showResetPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <div className="adm-admins-modal-actions">
              <button type="button" className="adm-admins-secondary" disabled={!!busyId} onClick={() => setResetTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="adm-admins-primary" disabled={!!busyId}>
                {busyId ? 'Saving…' : 'Save new password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
