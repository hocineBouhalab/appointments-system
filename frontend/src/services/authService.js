import {
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export const authService = {
  initAuth: (onUserChanged) => {
    const unsubscribe = onAuthStateChanged(auth, async (client) => {
      if (!client) {
        onUserChanged(null);
        return;
      }

      try {
        const profileSnap = await getDoc(doc(db, "users", client.uid));
        const profile = profileSnap.exists() ? profileSnap.data() : {};

        if (profile.isActive === false || profile.accountStatus === "disabled") {
          await signOut(auth);
          onUserChanged(null);
          return;
        }
      } catch (error) {
        console.error("Auth profile validation failed:", error);
      }

      onUserChanged(client);
    });
    return unsubscribe;
  },

  logout: async () => {
    try {
      await signOut(auth);
      return true;
    } catch (error) {
      console.error("Logout error:", error.message);
      throw error;
    }
  },
};
