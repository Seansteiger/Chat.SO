import React, { useState } from 'react';
import { convex, api as convexApi } from '../convex.js';
import { useAuth } from '../hooks/useAuth.js';
import { api } from '../services/api.js';
import {
  X,
  Users,
  Shield,
  UserPlus,
  Trash2,
  LogOut,
  AlertCircle,
  Search,
  Image as ImageIcon,
  BarChart3,
  Pin,
  Calendar,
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
    joinedAt: number;
  }>;
  isAdmin: boolean;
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
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentMemberIds = new Set(members.map((m) => m.id));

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
      await (convex as any).mutation(convexApi.circles.addCircleMember, {
        circleId: circleId as any,
        adminId: currentUser.id as any,
        targetUserId: targetUserId as any,
      });
      setSuccessMessage('Member added to circle!');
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
      await (convex as any).mutation(convexApi.circles.removeCircleMember, {
        circleId: circleId as any,
        adminId: currentUser.id as any,
        targetUserId: targetUserId as any,
      });
      setSuccessMessage('Member removed from circle.');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to remove member');
    }
  };

  const handleLeave = async () => {
    if (!currentUser?.id) return;
    try {
      await (convex as any).mutation(convexApi.circles.leaveCircle, {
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

        {/* Scrollable Content (Group Details + Quick Actions + Invite + Member List) */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Group Details Card */}
          <div className="px-5 py-5 border-b dark:border-white/10 border-slate-200 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white shadow-lg ring-1 ring-white/10 mb-3">
              <Users className="w-8 h-8" />
            </div>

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

          {/* Add Member Search Input (Admins Only) */}
          {isAdmin && members.length < maxMembers && (
            <div className="p-4 border-b dark:border-white/5 border-slate-200 dark:bg-slate-900/40 bg-slate-50">
              <label className="block text-xs font-semibold dark:text-slate-300 text-slate-700 mb-1.5 flex items-center gap-1.5">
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
              const canRemove = isAdmin && !isSelf && member.role !== 'ADMIN';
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
                  className="flex items-center justify-between p-2.5 rounded-xl dark:bg-slate-900/60 bg-slate-50 border dark:border-white/5 border-slate-200 text-xs shadow-xs"
                >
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
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold dark:text-white text-slate-900 truncate">
                          {member.displayName}
                        </span>
                        {isSelf && (
                          <span className="text-[10px] dark:text-slate-400 text-slate-500 font-mono">(you)</span>
                        )}
                        {member.role === 'ADMIN' && (
                          <span className="flex items-center gap-0.5 text-[10px] text-purple-600 dark:text-purple-400 font-semibold bg-purple-500/10 px-1.5 py-0.2 rounded border border-purple-500/20">
                            <Shield className="w-2.5 h-2.5" />
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] dark:text-slate-400 text-slate-500 truncate">@{member.username}</p>
                    </div>
                  </div>

                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member.id)}
                      title="Remove from circle"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 dark:hover:bg-rose-500/10 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
