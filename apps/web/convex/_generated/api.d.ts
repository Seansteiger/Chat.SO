/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth_email from "../auth_email.js";
import type * as circleCalls from "../circleCalls.js";
import type * as circles from "../circles.js";
import type * as files from "../files.js";
import type * as games from "../games.js";
import type * as messages from "../messages.js";
import type * as polls from "../polls.js";
import type * as push from "../push.js";
import type * as pushActions from "../pushActions.js";
import type * as users from "../users.js";
import type * as webrtc from "../webrtc.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth_email: typeof auth_email;
  circleCalls: typeof circleCalls;
  circles: typeof circles;
  files: typeof files;
  games: typeof games;
  messages: typeof messages;
  polls: typeof polls;
  push: typeof push;
  pushActions: typeof pushActions;
  users: typeof users;
  webrtc: typeof webrtc;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
