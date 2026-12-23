import { GiftEvent } from '@/types/tiktok';

/** TikTok streak gifts (giftType 1) emit ticks until repeatEnd; announce only once at end. */
export function shouldAnnounceGift(gift: Pick<GiftEvent, 'giftType' | 'repeatEnd'>): boolean {
  if (gift.giftType === 1) {
    return gift.repeatEnd === true;
  }
  if (gift.repeatEnd === false) {
    return false;
  }
  return true;
}