package com.readtik.mobile.data

/** TikTok streak gifts (giftType 1) emit ticks until repeatEnd; announce only at end. */
fun shouldAnnounceGift(gift: LiveEvent): Boolean {
    if (gift.type != "gift") return true
    if (gift.giftType == 1) return gift.repeatEnd
    if (!gift.repeatEnd) return false
    return true
}