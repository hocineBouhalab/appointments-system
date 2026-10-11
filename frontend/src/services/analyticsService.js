import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  updateDoc,
} from "firebase/firestore";

export const analyticsService = {
  fetchTotalRevenue: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // ✅ تم الإصلاح: إزالة فلترة status من الاستعلام لتجنب خطأ Index المفقود، والفلترة تتم برمجياً
    const q = query(
      myCollection,
      where("uid", "==", uid),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      // الفلترة هنا
      const confirmedData = data.filter(item => item.status === "confirmed");
      const total = confirmedData.reduce((sum, item) => sum + Number(item.price || 0), 0);
      onData(total);
    });
    return unsubscribe;
  },

  updateTotal: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس - يتم الحساب برمجياً في الواجهة
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyRevenu.${Monthkey}`]: Number(data),
      });
    } catch (err) {
      console.error("failed to update total", err);
    }
    */
  },

  updateCurrentAppointmens: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      const finalData = data || [];
      await updateDoc(docRef, {
        [`monthlyAppointments.${key}`]: finalData,
      });
    } catch (err) {
      console.error("failed to update current appointments");
    }
    */
  },

  updateCurrentClients: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      const finalData = data || [];
      await updateDoc(docRef, {
        [`monthlyClients.${key}`]: finalData,
      });
      console.info("succesful update montly Clients");
    } catch (err) {
      console.error("failed to update current Clients");
    }
    */
  },

  updateCurrentAvg: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyAvg.${key}`]: Number(data),
      });
      console.info("succesful update montly Avg");
    } catch {
      console.error("failed to update current Avg");
    }
    */
  },

  fetchTotalUser: (uid, ondata) => {
    try {
      let currentUnsub = null;
      let businessUnsub = null;

      const loadProfile = () => {
        const currentRef = doc(db, "users", uid);
        currentUnsub = onSnapshot(currentRef, (currentSnap) => {
          if (!currentSnap.exists()) {
            ondata([]);
            return;
          }

          const currentData = { id: currentSnap.id, ...currentSnap.data() };
          const businessUid =
            currentData.primaryAccountUid ||
            currentData.linkedAccountUid ||
            currentData.managedBy ||
            currentData.businessUid ||
            uid;

          if (businessUnsub) {
            businessUnsub();
            businessUnsub = null;
          }

          businessUnsub = onSnapshot(doc(db, "users", businessUid), (businessSnap) => {
            const businessData = businessSnap.exists()
              ? { id: businessSnap.id, ...businessSnap.data() }
              : {};

            const mergedData = {
              ...businessData,
              ...currentData,
              id: businessData.id || currentData.id || businessUid,
              uid: businessUid,
              authUid: currentData.uid || uid,
              businessUid,
              role: currentData.role || businessData.role || "admin",
              primaryAccountUid: currentData.primaryAccountUid || businessData.primaryAccountUid || businessUid,
              linkedAccountUid: currentData.linkedAccountUid || businessData.linkedAccountUid || null,
              managedBy: currentData.managedBy || businessData.managedBy || null,
            };

            ondata([mergedData]);
          });
        });
      };

      loadProfile();

      return () => {
        if (currentUnsub) currentUnsub();
        if (businessUnsub) businessUnsub();
      };
    } catch (err) {
      console.error("Error in fetchTotalUser service:", err);
    }
  },

  updateUserDataName: async (uid, newName) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        displayName: newName,
      });
    } catch {
      // Update name error handled
    }
  },

  updateUserDataPhone: async (uid, newPhone) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        phone: newPhone,
      });
    } catch {
      // Update phone error handled
    }
  },

  updateUserDataPhoneCountry: async (uid, newCountry) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        phoneCountry: newCountry,
      });
    } catch {
      // Update phone country error handled
    }
  },

  updateUserDataLanguage: async (uid, newLanguage) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        language: newLanguage,
      });
    } catch {
      // Update language error handled
    }
  },

  updateUserDataCurrency: async (uid, newCurrency) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        currency: newCurrency,
      });
    } catch {
      // Update currency error handled
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        notificationsEnabled: Boolean(notificationsEnabled),
      });
    } catch {
      // Update notifications error handled
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        workingHours: workingHours,
      });
    } catch {
      // Update working hours error handled
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        holidays: holidays,
      });
    } catch {
      // Update holidays error handled
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        slotInterval: Number(interval),
      });
      console.info("Successful update slot interval");
    } catch (err) {
      console.error("Failed to update slot interval", err);
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        capacity: Number(capacity),
      });
      console.info("Successful update capacity");
    } catch (err) {
      console.error("Failed to update capacity", err);
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        useFixedInterval: Boolean(useFixedInterval),
      });
      console.info("Successful update useFixedInterval");
    } catch (err) {
      console.error("Failed to update useFixedInterval", err);
    }
  },

  updateUse12HourFormat: async (uid, use12HourFormat) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        use12HourFormat: Boolean(use12HourFormat),
      });
      console.info("Successful update use12HourFormat");
    } catch (err) {
      console.error("Failed to update use12HourFormat", err);
    }
  },

  updateUseWorkerFilter: async (uid, useWorkerFilter) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        useWorkerFilter: Boolean(useWorkerFilter),
      });
      console.info("Successful update useWorkerFilter");
    } catch (err) {
      console.error("Failed to update useWorkerFilter", err);
    }
  },

  updateUserDataPhoto: async (uid, photoURL) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        photoURL: photoURL,
      });
    } catch {
      // Update photo error handled
    }
  },

  updateUserSocialMedia: async (uid, socialMediaData) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        socialMedia: socialMediaData,
      });
    } catch (err) {
      console.error("Failed to update social media", err);
    }
  },

  updateWhatsAppTemplates: async (uid, templates) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        whatsappTemplates: templates,
      });
    } catch (err) {
      console.error("Failed to update WhatsApp templates", err);
    }
  },
  updateUserOffers: async (uid, offers) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        offers: offers,
      });
    } catch (err) {
      console.error("Failed to update offers", err);
    }
  },

  updateUserCoverImage: async (uid, coverImageURL) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        coverImageURL: coverImageURL,
      });
    } catch (err) {
      console.error("Failed to update cover image", err);
    }
  },

  updateUserBrandDescription: async (uid, brandDescription) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        brandDescription: brandDescription,
      });
    } catch (err) {
      console.error("Failed to update brand description", err);
    }
  },
};
