import { MessageDto } from '@chatso/shared';

export interface DmConvInfoCacheEntry {
  conversationId?: string;
  status?: 'ACCEPTED' | 'PENDING' | 'DECLINED';
  initiatedBy?: string;
  initiatorId?: string;
  isSelfVault?: boolean;
  pinnedMessageId?: string;
}

const dmMessagesCache = new Map<string, MessageDto[]>();
const dmConvInfoCache = new Map<string, DmConvInfoCacheEntry>();
const circleMessagesCache = new Map<string, any[]>();
const circleDetailsCache = new Map<string, any>();

export const messageMemoryCache = {
  getDmMessages(key: string): MessageDto[] | undefined {
    return dmMessagesCache.get(key);
  },
  setDmMessages(key: string, msgs: MessageDto[]) {
    dmMessagesCache.set(key, msgs);
  },
  getDmConvInfo(key: string): DmConvInfoCacheEntry | undefined {
    return dmConvInfoCache.get(key);
  },
  setDmConvInfo(key: string, info: DmConvInfoCacheEntry) {
    dmConvInfoCache.set(key, info);
  },
  getCircleMessages(circleId: string): any[] | undefined {
    return circleMessagesCache.get(circleId);
  },
  setCircleMessages(circleId: string, msgs: any[]) {
    circleMessagesCache.set(circleId, msgs);
  },
  getCircleDetails(circleId: string): any | undefined {
    return circleDetailsCache.get(circleId);
  },
  setCircleDetails(circleId: string, details: any) {
    circleDetailsCache.set(circleId, details);
  },
};
