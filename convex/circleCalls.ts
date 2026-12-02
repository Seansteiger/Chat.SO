import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";

export const startCircleCall = mutation({
  args: {
    circleId: v.id("circles"),
    userId: v.id("users"),
    isVideo: v.boolean(),
  },
  handler: async (ctx, args) => {
    const circle = await ctx.db.get(args.circleId);
    if (!circle) throw new Error("Circle not found");

    const membership = await ctx.db
      .query("circleMembers")
      .withIndex("by_circle_user", (q) =>
        q.eq("circleId", args.circleId).eq("userId", args.userId)
      )
      .first();
    if (!membership) {
      throw new Error("You must be a circle member to start a call");
    }

    const now = Date.now();
    const existing = await ctx.db
      .query("circleCalls")
      .withIndex("by_circle", (q) =>
        q.eq("circleId", args.circleId).eq("status", "ACTIVE")
      )
      .first();

    if (existing) {
      const existingParticipant = await ctx.db
        .query("circleCallParticipants")
        .withIndex("by_call_user", (q) =>
          q.eq("callId", existing._id).eq("userId", args.userId)
        )
        .first();

      if (existingParticipant) {
        await ctx.db.patch(existingParticipant._id, {
          isActive: true,
          isMuted: false,
          isCameraOff: !args.isVideo,
          joinedAt: now,
          leftAt: undefined,
        });
      } else {
        await ctx.db.insert("circleCallParticipants", {
          callId: existing._id,
          circleId: args.circleId,
          userId: args.userId,
          isMuted: false,
          isCameraOff: !args.isVideo,
          joinedAt: now,
          isActive: true,
        });
      }

      return { callId: existing._id, joinedExisting: true };
    }

    const callId = await ctx.db.insert("circleCalls", {
      circleId: args.circleId,
      startedById: args.userId,
      isVideo: args.isVideo,
      status: "ACTIVE",
      startedAt: now,
    });

    await ctx.db.insert("circleCallParticipants", {
      callId,
      circleId: args.circleId,
      userId: args.userId,
      isMuted: false,
      isCameraOff: !args.isVideo,
      joinedAt: now,
      isActive: true,
    });

    const starter = await ctx.db.get(args.userId);
    const starterName = starter?.displayName || "Someone";
    const members = await ctx.db
      .query("circleMembers")
      .withIndex("by_circle", (q) => q.eq("circleId", args.circleId))
      .collect();

    for (const member of members) {
      if (member.userId === args.userId) continue;
      await ctx.scheduler.runAfter(0, (internal.pushActions as any).dispatchPush, {
        targetUserId: member.userId,
        title: `Incoming ${args.isVideo ? "Video" : "Voice"} Call • ${circle.name}`,
        body: `${starterName} started a group ${args.isVideo ? "video" : "voice"} call`,
        type: "CALL",
        callId,
        callerId: args.userId,
        tag: "chatso-incoming-call",
      });
    }

    return { callId, joinedExisting: false };
  },
});

export const joinCircleCall = mutation({
  args: {
    callId: v.id("circleCalls"),
    userId: v.id("users"),
    isVideo: v.boolean(),
  },
  handler: async (ctx, args) => {
    const call = await ctx.db.get(args.callId);
    if (!call || call.status !== "ACTIVE") {
      throw new Error("This circle call is no longer active");
    }

    const membership = await ctx.db
      .query("circleMembers")
      .withIndex("by_circle_user", (q) =>
        q.eq("circleId", call.circleId).eq("userId", args.userId)
      )
      .first();
    if (!membership) {
      throw new Error("You must be a circle member to join this call");
    }

    const now = Date.now();
    const existingParticipant = await ctx.db
      .query("circleCallParticipants")
      .withIndex("by_call_user", (q) =>
        q.eq("callId", args.callId).eq("userId", args.userId)
      )
      .first();

    if (existingParticipant) {
      await ctx.db.patch(existingParticipant._id, {
        isActive: true,
        isMuted: false,
        isCameraOff: !args.isVideo,
        joinedAt: now,
        leftAt: undefined,
      });
    } else {
      await ctx.db.insert("circleCallParticipants", {
        callId: args.callId,
        circleId: call.circleId,
        userId: args.userId,
        isMuted: false,
        isCameraOff: !args.isVideo,
        joinedAt: now,
        isActive: true,
      });
    }

    return { success: true };
  },
});

export const leaveCircleCall = mutation({
  args: {
    callId: v.id("circleCalls"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const participant = await ctx.db
      .query("circleCallParticipants")
      .withIndex("by_call_user", (q) =>
        q.eq("callId", args.callId).eq("userId", args.userId)
      )
      .first();

    if (participant && participant.isActive) {
      await ctx.db.patch(participant._id, {
        isActive: false,
        leftAt: now,
      });
    }

    const remainingActive = await ctx.db
      .query("circleCallParticipants")
      .withIndex("by_call", (q) =>
        q.eq("callId", args.callId).eq("isActive", true)
      )
      .collect();

    if (remainingActive.length === 0) {
      const call = await ctx.db.get(args.callId);
      if (call && call.status === "ACTIVE") {
        await ctx.db.patch(args.callId, {
          status: "ENDED",
          endedAt: now,
        });
      }
    }

    return { success: true };
  },
});

export const updateParticipantMedia = mutation({
  args: {
    callId: v.id("circleCalls"),
    userId: v.id("users"),
    isMuted: v.optional(v.boolean()),
    isCameraOff: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const participant = await ctx.db
      .query("circleCallParticipants")
      .withIndex("by_call_user", (q) =>
        q.eq("callId", args.callId).eq("userId", args.userId)
      )
      .first();

    if (!participant) return { success: false };

    const patch: Partial<{ isMuted: boolean; isCameraOff: boolean }> = {};
    if (args.isMuted !== undefined) patch.isMuted = args.isMuted;
    if (args.isCameraOff !== undefined) patch.isCameraOff = args.isCameraOff;

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(participant._id, patch);
    }

    return { success: true };
  },
});

export const sendCircleSignal = mutation({
  args: {
    callId: v.id("circleCalls"),
    fromUserId: v.id("users"),
    toUserId: v.id("users"),
    type: v.union(v.literal("offer"), v.literal("answer"), v.literal("ice_candidate")),
    payload: v.string(),
  },
  handler: async (ctx, args) => {
    const call = await ctx.db.get(args.callId);
    if (!call || call.status !== "ACTIVE") return { success: false };

    await ctx.db.insert("circleCallSignals", {
      callId: args.callId,
      fromUserId: args.fromUserId,
      toUserId: args.toUserId,
      type: args.type,
      payload: args.payload,
      createdAt: Date.now(),
    });

    return { success: true };
  },
});

export const getActiveCircleCall = query({
  args: {
    circleId: v.id("circles"),
  },
  handler: async (ctx, args) => {
    const call = await ctx.db
      .query("circleCalls")
      .withIndex("by_circle", (q) =>
        q.eq("circleId", args.circleId).eq("status", "ACTIVE")
      )
      .first();

    if (!call) return null;

    const participantDocs = await ctx.db
      .query("circleCallParticipants")
      .withIndex("by_call", (q) =>
        q.eq("callId", call._id).eq("isActive", true)
      )
      .collect();

    const participants = await Promise.all(
      participantDocs.map(async (p) => {
        const user = await ctx.db.get(p.userId);
        const member = await ctx.db
          .query("circleMembers")
          .withIndex("by_circle_user", (q) =>
            q.eq("circleId", call.circleId).eq("userId", p.userId)
          )
          .first();

        return {
          userId: p.userId,
          displayName: user?.displayName || "User",
          username: user?.username || "user",
          avatarUrl: user?.avatarUrl || null,
          displayRole: member?.displayRole || null,
          isMuted: p.isMuted,
          isCameraOff: p.isCameraOff,
          joinedAt: p.joinedAt,
        };
      })
    );

    return {
      id: call._id,
      circleId: call.circleId,
      startedById: call.startedById,
      isVideo: call.isVideo,
      status: call.status,
      startedAt: call.startedAt,
      participants,
    };
  },
});

export const getCircleCallSignals = query({
  args: {
    callId: v.id("circleCalls"),
    userId: v.id("users"),
    afterTimestamp: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const after = args.afterTimestamp || 0;
    const signals = await ctx.db
      .query("circleCallSignals")
      .withIndex("by_call_to", (q) =>
        q.eq("callId", args.callId).eq("toUserId", args.userId)
      )
      .collect();

    return signals
      .filter((s) => s.createdAt > after)
      .sort((a, b) => a.createdAt - b.createdAt);
  },
});
