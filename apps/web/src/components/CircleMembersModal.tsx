import React, { useState, useEffect } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../services/api.js';
import {
  X,
  Users,
  Shield,
  Crown,
  UserPlus,
  Trash2,
  LogOut,
  AlertCircle,
  Search,
  Image as ImageIcon,
  BarChart3,
  Pin,
  Calendar,
  Edit2,
  Check,
  Tag,
  Lock,
} from 'lucide-react';

interface CircleMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  circleId: string;
  circleName: string;
  maxMembers: number;
  members: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    status: string;
    role: 'ADMIN' | 'MEMBER';
    displayRole?: string;
    joinedAt: number;
  }>;
  isAdmin: boolean;
  createdById?: string;
  onlyAdminsCanMessage?: boolean;
  onlyAdminsCanEditInfo?: boolean;
  description?: string;
  pinnedTopic?: string;
  createdAt?: number;
  onOpenSearch?: () => void;
  onOpenWallpaper?: () => void;
  onCreatePoll?: () => void;
  onLeaveCircle?: () => void;
}

export const CircleMembersModal: React.FC<CircleMembersModalProps> = ({
  isOpen,
  onClose,
  circleId,
  circleName,
  maxMembers,
  members,
  isAdmin,
  createdById,
  onlyAdminsCanMessage = false,
  onlyAdminsCanEditInfo = false,
  description,
  pinnedTopic,
  createdAt,
  onOpenSearch,
  onOpenWallpaper,
  onCreatePoll,
  onLeaveCircle,
}) => {
  const { user: currentUser } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteRole, setInviteRole] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Inline Circle Info edit state
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [draftName, setDraftName] = useState(circleName);
  const [draftDescription, setDraftDescription] = useState(description || '');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  // Inline Member Display Role edit state
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState('');
  const [isSavingRole, setIsSavingRole] = useState(false);

  useEffect(() => {
    if (!isEditingInfo) {
      setDraftName(circleName);
      setDraftDescription(description || '');
    }
  }, [circleName, description, isEditingInfo]);

  useEffect(() => {
    if (!isOpen) {
      setIsEditingInfo(false);
      setEditingRoleUserId(null);
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const circlesApi = (convexApi as any).circles;
  const currentMemberIds = new Set(members.map((m) => m.id));
  const canEditInfo = isAdmin || !onlyAdminsCanEditInfo;

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    const q = query.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const res = await api.searchUsers(q);
      // Filter out users who are already in the circle
      setSearchResults(res.users.filter((u) => !currentMemberIds.has(u.id)));
    } catch (err) {
      console.error('Failed to search users:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddMember = async (targetUserId: string) => {
    if (!currentUser?.id) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (members.length >= maxMembers) {
      setErrorMessage(`This intimate circle has reached its maximum limit of ${maxMembers} members.`);
      return;
    }

    try {
      const trimmedRole = inviteRole.trim().slice(0, 24);
      await (convex as any).mutation(circlesApi.addCircleMember, {
        circleId: circleId as any,
        adminId: currentUser.id as any,
        targetUserId: targetUserId as any,
        ...(trimmedRole ? { displayRole: trimmedRole } : {}),
      });
      setSuccessMessage('Member added to circle!');
      setInviteRole('');
      setSearchResults((prev) => prev.filter((u) => u.id !== targetUserId));
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (targetUserId: string) => {
    if (!currentUser?.id) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await (convex as any).mutation(circlesApi.removeCircleMember, {
        circleId: circleId as any,
        adminId: currentUser.id as any,
        targetUserId: targetUserId as any,
      });
      setSuccessMessage('Member removed from circle.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to remove member');
    }
  };

  const handleSaveCircleInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id || isSavingInfo) return;
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      setErrorMessage('Circle name cannot be empty.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSavingInfo(true);
    try {
      await (convex as any).mutation(circlesApi.updateCircleSettings, {
        circleId: circleId as any,
        requesterId: currentUser.id as any,
        name: trimmedName,
        description: draftDescription.trim(),
      });
      setIsEditingInfo(false);
      setSuccessMessage('Circle info updated.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update circle info');
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleToggleSetting = async (
    key: 'onlyAdminsCanMessage' | 'onlyAdminsCanEditInfo',
    nextValue: boolean
  ) => {
    if (!currentUser?.id) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await (convex as any).mutation(circlesApi.updateCircleSettings, {
        circleId: circleId as any,
        requesterId: currentUser.id as any,
        [key]: nextValue,
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update circle setting');
    }
  };

  const handleSaveDisplayRole = async (targetUserId: string) => {
    if (!currentUser?.id || isSavingRole) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSavingRole(true);
    try {
      await (convex as any).mutation(circlesApi.updateMemberDisplayRole, {
        circleId: circleId as any,
        requesterId: currentUser.id as any,
        targetUserId: targetUserId as any,
        displayRole: roleDraft.trim().slice(0, 24),
      });
      setEditingRoleUserId(null);
      setRoleDraft('');
      setSuccessMessage('Member role updated.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update display role');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleSetAdminRole = async (targetUserId: string, role: 'ADMIN' | 'MEMBER') => {
    if (!currentUser?.id) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await (convex as any).mutation(circlesApi.setMemberAdminRole, {
        circleId: circleId as any,
        adminId: currentUser.id as any,
        targetUserId: targetUserId as any,
        role,
      });
      setSuccessMessage(role === 'ADMIN' ? 'Member promoted to Admin.' : 'Admin dismissed.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to update admin status');
    }
  };

  const handleLeave = async () => {
    if (!currentUser?.id) return;
    try {
      await (convex as any).mutation(circlesApi.leaveCircle, {
        circleId: circleId as any,
        userId: currentUser.id as any,
      });
      onClose();
      onLeaveCircle?.();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to leave circle');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] dark:bg-slate-950 bg-white border dark:border-white/10 border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 transition-colors"
      >
        {/* Header */}
        <div className="h-14 px-5 border-b dark:border-white/10 border-slate-200 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold dark:text-white text-slate-900">Circle Info</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Group Details Card */}
          <div className="px-5 py-5 border-b dark:border-white/10 border-slate-200 flex flex-col items-center text-center relative">
            {canEditInfo && !isEditingInfo && (
              <button
                type="button"
                onClick={() => {
                  setDraftName(circleName);
                  setDraftDescription(description || '');
                  setIsEditingInfo(true);
                }}
                title="Edit circle info"
                className="absolute top-4 right-4 p-2 rounded-xl dark:bg-white/5 dark:hover:bg-white/10 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 text-slate-600 transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white shadow-lg ring-1 ring-white/10 mb-3">
              <Users className="w-8 h-8" />
            </div>

            {isEditingInfo ? (
              <form onSubmit={handleSaveCircleInfo} className="w-full space-y-2.5 text-left mt-1">
                <div>
                  <label className="block text-[11px] font-semibold dark:text-slate-400 text-slate-500 mb-1">
                    Circle Name
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={60}
                    className="w-full px-3 py-1.5 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/15 border-slate-300 text-xs dark:text-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                    placeholder="Circle name"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold dark:text-slate-400 text-slate-500 mb-1">
                    Description
                  </label>
                  <textarea
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    rows={2}
                    maxLength={240}
                    className="w-full px-3 py-1.5 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/15 border-slate-300 text-xs dark:text-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
                    placeholder="Add circle description..."
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingInfo(false)}
                    className="px-3 py-1 rounded-lg text-xs dark:text-slate-400 text-slate-600 dark:hover:bg-white/5 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingInfo}
                    className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSavingInfo ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h4 className="text-base font-bold dark:text-white text-slate-900 leading-tight">
                  {circleName}
                </h4>

                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full dark:bg-purple-500/15 dark:text-purple-300 bg-purple-50 text-purple-700 border dark:border-purple-500/25 border-purple-200">
                    {members.length} / {maxMembers} members
                  </span>
                  {createdAt && (
                    <span className="inline-flex items-center gap-1 text-[11px] dark:text-slate-400 text-slate-500">
                      <Calendar className="w-3 h-3" />
                      Created {new Date(createdAt).toLocaleDateString([], { month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>

                {(description || pinnedTopic) && (
                  <div className="w-full mt-3.5 space-y-2 text-left">
                    {description && (
                      <p className="text-xs dark:text-slate-300 text-slate-600 text-center leading-relaxed break-words">
                        {description}
                      </p>
                    )}
                    {pinnedTopic && (
                      <div className="p-2.5 rounded-xl dark:bg-purple-950/30 bg-purple-50/70 border dark:border-purple-500/20 border-purple-200/80 flex items-start gap-2 text-xs">
                        <Pin className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 block">
                            Circle Focus
                          </span>
                          <p className="dark:text-slate-200 text-slate-800 break-words">{pinnedTopic}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Quick Actions Row */}
            {(onOpenSearch || onOpenWallpaper || onCreatePoll) && (
              <div className="w-full mt-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSearch?.();
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors"
                >
                  <Search className="w-4 h-4 dark:text-slate-300 text-slate-700" />
                  <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWallpaper?.();
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-purple-500" />
                  <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Wallpaper</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreatePoll?.();
                  }}
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl dark:bg-white/[0.04] dark:hover:bg-white/[0.08] bg-slate-100/80 hover:bg-slate-200/70 border dark:border-white/10 border-slate-200/80 transition-colors"
                >
                  <BarChart3 className="w-4 h-4 text-blue-500" />
                  <span className="text-[10px] font-medium dark:text-slate-300 text-slate-700">Poll</span>
                </button>
              </div>
            )}
          </div>

          {/* Notices */}
          {errorMessage && (
            <div className="mx-4 mt-3 p-2.5 rounded-xl dark:bg-rose-500/10 bg-rose-50 border dark:border-rose-500/20 border-rose-200 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="mx-4 mt-3 p-2.5 rounded-xl dark:bg-emerald-500/10 bg-emerald-50 border dark:border-emerald-500/20 border-emerald-200 text-emerald-600 dark:text-emerald-300 text-xs flex items-center gap-2">
              <span>{successMessage}</span>
            </div>
          )}

          {/* WhatsApp-Style Group Admin Settings (Admins Only) */}
          {isAdmin && (
            <div className="p-4 border-b dark:border-white/5 border-slate-200 space-y-2.5">
              <div className="text-[11px] font-semibold dark:text-slate-400 text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-purple-500" />
                <span>Group Admin Settings</span>
              </div>

              <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/5 border-slate-200 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-semibold dark:text-white text-slate-900">
                    Only admins can send messages
                  </div>
                  <div className="text-[11px] dark:text-slate-400 text-slate-500">
                    Members can read but not post in chat
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(onlyAdminsCanMessage)}
                  onChange={(e) => void handleToggleSetting('onlyAdminsCanMessage', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 rounded-full bg-slate-300 dark:bg-slate-700 peer-checked:bg-purple-600 relative transition-colors shrink-0 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
              </label>

              <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/5 border-slate-200 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-semibold dark:text-white text-slate-900">
                    Only admins can edit circle info &amp; roles
                  </div>
                  <div className="text-[11px] dark:text-slate-400 text-slate-500">
                    Restrict circle name, topic, and role edits
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(onlyAdminsCanEditInfo)}
                  onChange={(e) => void handleToggleSetting('onlyAdminsCanEditInfo', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 rounded-full bg-slate-300 dark:bg-slate-700 peer-checked:bg-purple-600 relative transition-colors shrink-0 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
              </label>
            </div>
          )}

          {/* Add Member Search Input (Admins Only) */}
          {isAdmin && members.length < maxMembers && (
            <div className="p-4 border-b dark:border-white/5 border-slate-200 dark:bg-slate-900/40 bg-slate-50 space-y-2">
              <label className="block text-xs font-semibold dark:text-slate-300 text-slate-700 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-purple-500" />
                <span>Invite New Member</span>
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Search user by username, display name..."
                  className="w-full pl-9 pr-3 py-2 dark:bg-slate-950/70 bg-white border dark:border-white/10 border-slate-200 rounded-xl text-xs dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div className="relative">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  maxLength={24}
                  placeholder="Optional role tag (e.g. Designer, Lead)"
                  className="w-full pl-8 pr-3 py-1.5 dark:bg-slate-950/70 bg-white border dark:border-white/10 border-slate-200 rounded-xl text-[11px] dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              {/* Search Results Dropdown */}
              {searchResults.length > 0 && (
                <div className="mt-2 max-h-40 overflow-y-auto space-y-1 p-1 rounded-xl dark:bg-slate-900 bg-white border dark:border-white/10 border-slate-200 shadow-sm">
                  {searchResults.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-2 rounded-lg dark:hover:bg-white/5 hover:bg-slate-100 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold dark:text-white text-slate-900 truncate">{u.displayName}</p>
                        <p className="text-[10px] dark:text-slate-400 text-slate-500 truncate">@{u.username}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddMember(u.id)}
                        className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-[11px] shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {isSearching && (
                <p className="text-[11px] dark:text-slate-500 text-slate-400 mt-1 pl-1">Searching...</p>
              )}
            </div>
          )}

          {/* Member List */}
          <div className="p-4 space-y-2">
            <div className="text-[11px] font-semibold dark:text-slate-400 text-slate-500 uppercase tracking-wider mb-2">
              Circle Members ({members.length})
            </div>

            {members.map((member) => {
              const isSelf = member.id === currentUser?.id;
              const isCreator = Boolean(createdById && member.id === createdById);
              const canEditRole = isAdmin || (isSelf && !onlyAdminsCanEditInfo);
              const canManageAdminOrRemove = isAdmin && !isSelf && !isCreator;
              const isEditingThisRole = editingRoleUserId === member.id;

              const statusDotColor =
                member.status === 'ONLINE'
                  ? 'bg-emerald-500'
                  : member.status === 'LOW_BATTERY'
                  ? 'bg-amber-400'
                  : member.status === 'DEEP_FOCUS'
                  ? 'bg-purple-500'
                  : member.status === 'BUSY'
                  ? 'bg-rose-500'
                  : 'bg-slate-400';

              return (
                <div
                  key={member.id}
                  className="p-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/5 border-slate-200 text-xs shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.displayName}
                            className="w-9 h-9 rounded-xl object-cover border dark:border-white/10 border-slate-200"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center font-bold text-xs text-white">
                            {member.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 dark:border-slate-900 border-white ${statusDotColor}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold dark:text-white text-slate-900 truncate">
                            {member.displayName}
                          </span>
                          {member.displayRole && (
                            <span className="text-[11px] font-normal dark:text-slate-300 text-slate-600">
                              ({member.displayRole})
                            </span>
                          )}
                          {isSelf && (
                            <span className="text-[10px] dark:text-slate-400 text-slate-500 font-mono">(you)</span>
                          )}
                          {isCreator ? (
                            <span className="flex items-center gap-0.5 text-[10px] text-amber-600 dark:text-amber-400 font-semibold bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">
                              <Crown className="w-2.5 h-2.5" />
                              Creator
                            </span>
                          ) : (
                            member.role === 'ADMIN' && (
                              <span className="flex items-center gap-0.5 text-[10px] text-purple-600 dark:text-purple-400 font-semibold bg-purple-500/10 px-1.5 py-0.2 rounded border border-purple-500/20">
                                <Shield className="w-2.5 h-2.5" />
                                Admin
                              </span>
                            )
                          )}
                        </div>
                        <p className="text-[11px] dark:text-slate-400 text-slate-500 truncate">@{member.username}</p>
                      </div>
                    </div>

                    {/* Member Action Buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      {canEditRole && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingThisRole) {
                              setEditingRoleUserId(null);
                            } else {
                              setEditingRoleUserId(member.id);
                              setRoleDraft(member.displayRole || '');
                            }
                          }}
                          title="Edit display role"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-purple-500 dark:hover:bg-purple-500/10 hover:bg-purple-50 transition-colors"
                        >
                          <Tag className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canManageAdminOrRemove && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSetAdminRole(
                                member.id,
                                member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                              member.role === 'ADMIN'
                                ? 'dark:border-amber-500/30 border-amber-300 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
                                : 'dark:border-purple-500/30 border-purple-300 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10'
                            }`}
                          >
                            {member.role === 'ADMIN' ? 'Dismiss Admin' : 'Make Admin'}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(member.id)}
                            title="Remove from circle"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 dark:hover:bg-rose-500/10 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Role Editor */}
                  {isEditingThisRole && (
                    <div className="flex items-center gap-1.5 pt-1 pl-11">
                      <input
                        type="text"
                        value={roleDraft}
                        onChange={(e) => setRoleDraft(e.target.value)}
                        maxLength={24}
                        autoFocus
                        placeholder="e.g. Lead, Designer, Host"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSaveDisplayRole(member.id);
                          } else if (e.key === 'Escape') {
                            setEditingRoleUserId(null);
                          }
                        }}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg dark:bg-slate-950 bg-white border dark:border-purple-500/40 border-purple-300 text-[11px] dark:text-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                      <button
                        type="button"
                        disabled={isSavingRole}
                        onClick={() => void handleSaveDisplayRole(member.id)}
                        className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-[11px] disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRoleUserId(null)}
                        className="px-2 py-1 rounded-lg dark:text-slate-400 text-slate-500 hover:bg-slate-200/60 dark:hover:bg-white/5 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer: Leave Circle */}
        <div className="p-4 border-t dark:border-white/5 border-slate-200 dark:bg-slate-900/40 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={handleLeave}
            className="px-3.5 py-1.5 rounded-xl border border-rose-500/30 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave Circle</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl dark:bg-white/10 dark:hover:bg-white/15 bg-slate-200 hover:bg-slate-300 dark:text-white text-slate-800 text-xs font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
