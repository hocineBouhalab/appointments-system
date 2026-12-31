import { create } from "zustand";
import { giftCardService } from "../services/giftCardService";
import useUiStore from "./uiStore";

const useGiftCardStore = create((set, get) => ({
  giftCards: [],
  isLoading: false,
  error: null,

  fetchGiftCards: async (uid) => {
    set({ isLoading: true, error: null });
    try {
      const giftCards = await giftCardService.getProviderGiftCards(uid);
      // Sort by createdAt descending
      giftCards.sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      });
      set({ giftCards, isLoading: false });
    } catch (error) {
      console.error(error);
      set({ error: "فشل في جلب بطاقات الإهداء", isLoading: false });
    }
  },

  handleRealtimeGiftCardCreated: (giftCard) => {
    if (!giftCard?.id) return;

    set((state) => ({
      giftCards: [
        giftCard,
        ...state.giftCards.filter((card) => card.id !== giftCard.id),
      ],
    }));
  },

  updateGiftCardStatus: async (uid, giftCardId, status) => {
    try {
      await giftCardService.updateGiftCardStatus(uid, giftCardId, status);
      set(state => ({
        giftCards: state.giftCards.map(gc => 
          gc.id === giftCardId ? { ...gc, status } : gc
        )
      }));
      useUiStore.getState().showToast(`تم تغيير حالة البطاقة إلى ${status}`, "success");
      return true;
    } catch (error) {
      console.error(error);
      useUiStore.getState().showToast("حدث خطأ أثناء تحديث حالة البطاقة", "error");
      return false;
    }
  }
}));

export default useGiftCardStore;
