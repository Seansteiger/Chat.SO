import React, { useState, useEffect, useMemo } from 'react';
import { UserProfile } from '@chatso/shared';
import { convex, api as convexApi } from '../convex.js';
import { api } from '../services/api.js';
import { useAuth } from '../hooks/useAuth.js';
import {
  X,
  Users,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  Search,
  Check,
  Loader2,
} from 'lucide-react';

interface CreateCircleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCircleCreated?: (circle: any) => void;
}

interface SelectedMember {
  user: UserProfile;
  displayRole: string;
}

export const CreateCircleModal: React.FC<CreateCircleModalProps> = ({
  isOpen,
  onClose,
  onCircleCreated,
}) => {
  const { user: currentUser } = useAuth();
  const [step, setStep] = useState<'details' | 'members'>('details');

  // Step 1 fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creatorDisplayRole, setCreatorDisplayRole] = useState('');
  const [maxMembers, setMaxMembers] = useState(15);

  // Step 2 fields
  const [memberSearch, setMemberSearch] = useState('');
  const [contacts, setContacts] = useState<UserProfile[]>([]);
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetState = () => {
    setStep('details');
    setName('');
    setDescription('');
    setCreatorDisplayRole('');
    setMaxMembers(15);
    setMemberSearch('');
    setSearchResults([]);
    setSelectedMembers([]);
    setError(null);
  };

  const handleClose = () => {
    if (isLoading) return;
    resetState();
    onClose();
  };

  // Pre-populate contacts when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoadingContacts(true);
    api
      .getContactedUsers()
      .then((res) => {
        if (!active) return;
        const filtered = (res.users || []).filter((u) => u.id !== currentUser?.id);
        setContacts(filtered);
      })
      .catch(() => {
        if (active) setContacts([]);
      })
      .finally(() => {
        if (active) setIsLoadingContacts(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, currentUser?.id]);

  // Live directory search in Step 2
  useEffect(() => {
    if (!isOpen || step !== 'members') return;
    const query = memberSearch.trim();
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    if (query.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let active = true;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchUsers(query);
        if (!active) return;
        setSearchResults((res.users || []).filter((u) => u.id !== currentUser?.id));
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [memberSearch, isOpen, step, currentUser?.id]);

  const maxAdditionalMembers = Math.max(1, maxMembers - 1);
  const selectedIds = useMemo(
    () => new Set(selectedMembers.map((m) => m.user.id)),
    [selectedMembers]
  );

  const displayedCandidates = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const matchingContacts = q
      ? contacts.filter(
          (u) =>
            u.displayName?.toLowerCase().includes(q) ||
            u.username?.toLowerCase().includes(q) ||
            u.phoneNumber?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q)
        )
      : contacts;

    if (q.length < 2) return matchingContacts;

    const merged = new Map<string, UserProfile>();
    for (const u of matchingContacts) merged.set(u.id, u);
    for (const u of searchResults) merged.set(u.id, u);
    return Array.from(merged.values());
  }, [contacts, searchResults, memberSearch]);

  if (!isOpen) return null;

  const handleAdvanceToMembers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a circle name first.');
      return;
    }
    setError(null);
    setStep('members');
  };

  const handleToggleMember = (candidate: UserProfile) => {
    setError(null);
    setSelectedMembers((prev) => {
      const exists = prev.some((m) => m.user.id === candidate.id);
      if (exists) {
        return prev.filter((m) => m.user.id !== candidate.id);
      }
      if (prev.length >= maxAdditionalMembers) {
        setError(`Member limit reached (${maxMembers} total including you).`);
        return prev;
      }
      return [...prev, { user: candidate, displayRole: '' }];
    });
  };

  const handleUpdateMemberRole = (userId: string, displayRole: string) => {
    const trimmed = displayRole.slice(0, 24);
    setSelectedMembers((prev) =>
      prev.map((m) => (m.user.id === userId ? { ...m, displayRole: trimmed } : m))
    );
  };

  const handleCreateCircle = async () => {
    if (!name.trim() || !currentUser?.id) return;

    setIsLoading(true);
    setError(null);
    try {
      const circle = await (convex as any).mutation(convexApi.circles.createCircle, {
        name: name.trim(),
        description: description.trim() || undefined,
        createdById: currentUser.id as any,
        maxMembers,
        creatorDisplayRole: creatorDisplayRole.trim() || undefined,
        initialMembers: selectedMembers.map((m) => ({
          userId: m.user.id as any,
          displayRole: m.displayRole.trim() || undefined,
        })),
      });

      resetState();
      onClose();
      onCircleCreated?.(circle);
    } catch (err: any) {
      console.error('Failed to create circle:', err);
      setError(err.message || 'Failed to create circle');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md dark:bg-slate-950 bg-white border dark:border-white/10 border-slate-200 rounded-2xl shadow-2xl p-6 animate-in zoom-in-95 space-y-4 transition-colors max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl dark:bg-purple-500/20 bg-purple-100 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              {step === 'details' ? (
                <Users className="w-5 h-5" />
              ) : (
                <UserPlus className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold dark:text-white text-slate-900">
                {step === 'details' ? 'New Circle' : 'Add Members'}
              </h3>
              <p className="text-[11px] dark:text-slate-400 text-slate-500 truncate">
                {step === 'details'
                  ? 'Low-noise, intimate discussion space'
                  : `Adding to "${name.trim()}" (${selectedMembers.length + 1} / ${maxMembers})`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading}
            aria-label="Close modal"
            className="p-1.5 rounded-lg dark:text-slate-400 text-slate-500 dark:hover:text-white hover:text-slate-900 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl dark:bg-rose-500/10 bg-rose-50 border dark:border-rose-500/20 border-rose-200 text-xs text-rose-600 dark:text-rose-300 shrink-0">
            {error}
          </div>
        )}

        {step === 'details' ? (
          <form onSubmit={handleAdvanceToMembers} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold dark:text-slate-300 text-slate-700 mb-1.5">
                Circle Name
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Deep Work Collective, Midnight Readers"
                className="w-full px-3.5 py-2.5 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/10 border-slate-200 text-xs dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold dark:text-slate-300 text-slate-700 mb-1.5">
                Description / Intent{' '}
                <span className="font-normal dark:text-slate-500 text-slate-400">(Optional)</span>
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this circle for? (Keeps expectations calm & clear)"
                className="w-full px-3.5 py-2.5 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/10 border-slate-200 text-xs dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold dark:text-slate-300 text-slate-700">
                  Your Display Role{' '}
                  <span className="font-normal dark:text-slate-500 text-slate-400">(Optional)</span>
                </label>
                <span className="text-[10px] dark:text-slate-500 text-slate-400 tabular-nums">
                  {creatorDisplayRole.length}/24
                </span>
              </div>
              <input
                type="text"
                maxLength={24}
                value={creatorDisplayRole}
                onChange={(e) => setCreatorDisplayRole(e.target.value.slice(0, 24))}
                placeholder='e.g. "Lead", "Host", "Admin"'
                className="w-full px-3.5 py-2 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/10 border-slate-200 text-xs dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              <p className="text-[10px] dark:text-slate-500 text-slate-400 mt-1">
                Shown in brackets next to your name in this circle.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold dark:text-slate-300 text-slate-700">
                  Max Member Limit
                </span>
                <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">
                  {maxMembers} members
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={25}
                value={maxMembers}
                onChange={(e) => {
                  const nextMax = parseInt(e.target.value, 10);
                  setMaxMembers(nextMax);
                  setSelectedMembers((prev) => prev.slice(0, Math.max(0, nextMax - 1)));
                }}
                className="w-full h-1.5 dark:bg-slate-800 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
              <p className="text-[11px] dark:text-slate-500 text-slate-400 mt-1">
                Strictly capped at 25 members to maintain quiet, thoughtful conversation without overwhelming notifications.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold dark:text-slate-400 text-slate-600 dark:hover:text-white hover:text-slate-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-600/20 disabled:opacity-50 transition-all flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Members</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col min-h-0 flex-1 space-y-3">
            {/* Search Input */}
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search by name, @username, phone, or email..."
                className="w-full pl-9 pr-8 py-2 rounded-xl dark:bg-slate-900 bg-slate-50 border dark:border-white/10 border-slate-200 text-xs dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
              {memberSearch && (
                <button
                  type="button"
                  onClick={() => setMemberSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Selected Members with Inline Role Inputs */}
            {selectedMembers.length > 0 && (
              <div className="shrink-0 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold dark:text-slate-300 text-slate-700">
                  <span>Selected ({selectedMembers.length})</span>
                  <span className="text-[10px] font-normal dark:text-slate-500 text-slate-400">
                    Optional roles show in brackets
                  </span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar">
                  {selectedMembers.map(({ user: m, displayRole }) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 p-2 rounded-xl dark:bg-purple-500/10 bg-purple-50/80 border dark:border-purple-500/20 border-purple-200/80"
                    >
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt={m.displayName}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 flex items-center justify-center text-white font-bold text-[11px] shrink-0">
                          {m.displayName?.charAt(0).toUpperCase() || 'U'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold dark:text-white text-slate-900 truncate">
                          {m.displayName}
                        </div>
                        <div className="text-[10px] dark:text-slate-400 text-slate-500 truncate">
                          @{m.username}
                        </div>
                      </div>
                      <input
                        type="text"
                        maxLength={24}
                        value={displayRole}
                        onChange={(e) => handleUpdateMemberRole(m.id, e.target.value)}
                        placeholder="Role e.g. Designer"
                        className="w-28 px-2 py-1 rounded-lg dark:bg-slate-900/90 bg-white border dark:border-white/10 border-slate-200 text-[11px] dark:text-white text-slate-900 dark:placeholder-slate-500 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleMember(m)}
                        aria-label={`Remove ${m.displayName}`}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 dark:hover:bg-white/5 hover:bg-white transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Suggested Contacts / Search Results */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between text-[11px] font-semibold dark:text-slate-400 text-slate-500 mb-1.5 shrink-0">
                <span>{memberSearch.trim() ? 'Matching People' : 'Contacts'}</span>
                {isSearching && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-purple-500">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Searching
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1 min-h-[140px] max-h-56 pr-0.5 custom-scrollbar">
                {isLoadingContacts && contacts.length === 0 ? (
                  <div className="py-8 text-center text-xs dark:text-slate-500 text-slate-400">
                    Loading contacts...
                  </div>
                ) : displayedCandidates.length === 0 ? (
                  <div className="py-8 text-center text-xs dark:text-slate-500 text-slate-400">
                    {memberSearch.trim().length > 0 && memberSearch.trim().length < 2
                      ? 'Type at least 2 characters to search directory'
                      : memberSearch.trim()
                      ? 'No matching users found'
                      : 'No contacts yet — search by username, phone, or email'}
                  </div>
                ) : (
                  displayedCandidates.map((candidate) => {
                    const isSelected = selectedIds.has(candidate.id);
                    const atLimit = !isSelected && selectedMembers.length >= maxAdditionalMembers;

                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={atLimit}
                        onClick={() => handleToggleMember(candidate)}
                        className={`w-full p-2 rounded-xl flex items-center gap-2.5 text-left transition-all border ${
                          isSelected
                            ? 'dark:bg-purple-500/15 bg-purple-50 dark:border-purple-500/30 border-purple-200'
                            : atLimit
                            ? 'opacity-50 cursor-not-allowed border-transparent'
                            : 'border-transparent dark:hover:bg-white/5 hover:bg-slate-100/80'
                        }`}
                      >
                        {candidate.avatarUrl ? (
                          <img
                            src={candidate.avatarUrl}
                            alt={candidate.displayName}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs shrink-0">
                            {candidate.displayName?.charAt(0).toUpperCase() || 'U'}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold dark:text-white text-slate-900 truncate">
                            {candidate.displayName}
                          </div>
                          <div className="text-[10px] dark:text-slate-400 text-slate-500 truncate">
                            @{candidate.username}
                            {candidate.phoneNumber ? ` • ${candidate.phoneNumber}` : ''}
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-purple-600 text-white'
                              : 'border dark:border-white/20 border-slate-300'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Step 2 Footer */}
            <div className="pt-2 border-t dark:border-white/10 border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('details');
                }}
                disabled={isLoading}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold dark:text-slate-300 text-slate-700 dark:hover:bg-white/5 hover:bg-slate-100 transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleCreateCircle}
                disabled={isLoading || !name.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-purple-600/20 disabled:opacity-50 transition-all flex items-center gap-1.5"
              >
                {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {selectedMembers.length > 0
                    ? `Start Circle (${selectedMembers.length + 1})`
                    : 'Skip & Open Circle'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
