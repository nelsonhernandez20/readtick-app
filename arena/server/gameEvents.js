// Traduce los datos de tiktok-live-connector (o del simulador) a eventos del juego.
import { giftByName } from '../shared/gifts.js';

export const TIERS = {
  medium: Number(process.env.GIFT_MEDIUM_DIAMONDS) || 10,
  large: Number(process.env.GIFT_LARGE_DIAMONDS) || 100,
};

// Imagen del regalo: solo https (CDN de TikTok) o una copia local ya guardada
const SAFE_IMAGE = /^(https:\/\/[^\s"'<>]+|\/gift-img\/[\w.-]+(\?v=\d+)?|\/arena\/gifts\/[a-z0-9-]+\.png|\/gifts\/[a-z0-9-]+\.png)$/;
const giftPicture = (data) => {
  const url = data.giftPictureUrl || data.giftDetails?.giftImage?.url?.[0] || data.extendedGiftInfo?.image?.url_list?.[0] || '';
  return SAFE_IMAGE.test(url) ? url : '';
};

const displayName = (data) =>
  String(data.nickname || data.user?.nickname || data.uniqueId || data.user?.displayId || 'Anónimo').slice(0, 24);

const userId = (data) => data.uniqueId || data.user?.displayId || displayName(data);

export function toMemberEvent(data) {
  return { type: 'member', uniqueId: userId(data), nickname: displayName(data) };
}

/** Devuelve null mientras una racha de regalos sigue abierta, para no contarla dos veces. */
export function toGiftEvent(data) {
  const giftType = data.giftType ?? data.giftDetails?.giftType ?? data.gift?.gift_type;
  if (giftType === 1 && !data.repeatEnd) return null;

  const giftName = data.giftName || data.giftDetails?.giftName || data.extendedGiftInfo?.name || data.gift?.name || 'Regalo';
  const unit = data.diamondCount ?? data.giftDetails?.diamondCount ?? data.extendedGiftInfo?.diamond_count ?? data.gift?.diamond_count ?? 1;
  const repeatCount = data.repeatCount || data.gift?.repeat_count || 1;
  const diamonds = unit * repeatCount;
  const tier = diamonds >= TIERS.large ? 'large' : diamonds >= TIERS.medium ? 'medium' : 'small';
  const known = giftByName(giftName);

  return {
    type: 'gift', tier, uniqueId: userId(data), nickname: displayName(data), giftName,
    giftId: known?.id || '', giftPicture: known?.image || giftPicture(data), repeatCount, diamonds,
  };
}

export function toLikeEvent(data) {
  return { type: 'like', uniqueId: userId(data), nickname: displayName(data), count: Math.max(1, Number(data.likeCount) || 1) };
}

export function toSocialEvent(type, data) {
  return { type, uniqueId: userId(data), nickname: displayName(data) };
}

export function toChatEvent(data) {
  const text = String(data.comment || data.content || data.text || '').trim().slice(0, 120);
  return text ? { type: 'chat', uniqueId: userId(data), nickname: displayName(data), text } : null;
}
