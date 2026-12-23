import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  User,
  UserCredential,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  ActionCodeSettings,
  updateProfile,
  AuthError,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  Firestore,
  serverTimestamp,
} from "firebase/firestore";
import { getFirebaseAuth, getFirestoreDb, initializeFirebase } from "../config/firebase";
import type { Salon, SalonSettings, WorkingHours } from "../types/salon";

export interface RegistrationData {
  ownerName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegistrationResult {
  success: boolean;
  user?: User;
  error?: {
    code: string;
    message: string;
  };
}

export interface VerificationResult {
  success: boolean;
  error?: {
    code: string;
    message: string;
  };
}

export interface SalonCreationResult {
  success: boolean;
  salon?: Salon;
  error?: {
    code: string;
    message: string;
  };
}

const DEFAULT_WORKING_HOURS: WorkingHours = {
  open: "09:00",
  close: "20:00",
  days: [1, 2, 3, 4, 5, 6], // Monday to Saturday
};

const DEFAULT_SALON_SETTINGS: SalonSettings = {
  theme: "system",
  language: "en",
  workingHours: DEFAULT_WORKING_HOURS,
  ownerName: "",
};

function mapAuthError(error: AuthError): { code: string; message: string } {
  switch (error.code) {
    case "auth/email-already-in-use":
      return {
        code: error.code,
        message: "An account with this email already exists.",
      };
    case "auth/invalid-email":
      return {
        code: error.code,
        message: "Please enter a valid email address.",
      };
    case "auth/weak-password":
      return {
        code: error.code,
        message: "Password must be at least 6 characters long.",
      };
    case "auth/network-request-failed":
      return {
        code: error.code,
        message: "Network error. Please check your connection and try again.",
      };
    case "auth/too-many-requests":
      return {
        code: error.code,
        message: "Too many attempts. Please try again later.",
      };
    case "auth/user-not-found":
      return {
        code: error.code,
        message: "No account found with this email.",
      };
    case "auth/wrong-password":
      return {
        code: error.code,
        message: "Incorrect password.",
      };
    case "auth/invalid-credential":
      return {
        code: error.code,
        message: "Invalid credentials. Please check your email and password.",
      };
    default:
      return {
        code: error.code,
        message: error.message || "An unexpected error occurred.",
      };
  }
}

export async function registerOwner(data: RegistrationData): Promise<RegistrationResult> {
  // Validate inputs
  if (!data.ownerName.trim()) {
    return { success: false, error: { code: "validation/empty-name", message: "Please enter your name." } };
  }
  if (!data.email.trim()) {
    return { success: false, error: { code: "validation/empty-email", message: "Please enter your email." } };
  }
  if (!data.password) {
    return { success: false, error: { code: "validation/empty-password", message: "Please enter a password." } };
  }
  if (data.password !== data.confirmPassword) {
    return { success: false, error: { code: "validation/password-mismatch", message: "Passwords do not match." } };
  }
  if (data.password.length < 6) {
    return { success: false, error: { code: "validation/weak-password", message: "Password must be at least 6 characters long." } };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(data.email)) {
    return { success: false, error: { code: "validation/invalid-email", message: "Please enter a valid email address." } };
  }

  const { auth } = initializeFirebase();

  try {
    const userCredential: UserCredential = await createUserWithEmailAndPassword(auth, data.email.trim(), data.password);
    const user = userCredential.user;

    // Update display name
    await updateProfile(user, { displayName: data.ownerName.trim() });

    // Send verification email
    await sendEmailVerification(user, {
      url: "https://pankaj-hair-salon.firebaseapp.com/verify-email",
      handleCodeInApp: false,
    } as ActionCodeSettings);

    return { success: true, user };
  } catch (error) {
    const authError = error as AuthError;
    return { success: false, error: mapAuthError(authError) };
  }
}

export async function resendVerificationEmail(): Promise<VerificationResult> {
  const { auth } = initializeFirebase();
  const user = auth.currentUser;

  if (!user) {
    return { success: false, error: { code: "auth/no-user", message: "No user signed in." } };
  }

  if (user.emailVerified) {
    return { success: true };
  }

  try {
    await sendEmailVerification(user, {
      url: "https://pankaj-hair-salon.firebaseapp.com/verify-email",
      handleCodeInApp: false,
    } as ActionCodeSettings);
    return { success: true };
  } catch (error) {
    const authError = error as AuthError;
    return { success: false, error: mapAuthError(authError) };
  }
}

export async function checkEmailVerification(): Promise<VerificationResult> {
  const { auth } = initializeFirebase();
  const user = auth.currentUser;

  if (!user) {
    return { success: false, error: { code: "auth/no-user", message: "No user signed in." } };
  }

  // Reload user to get latest emailVerified status
  await user.reload();

  if (user.emailVerified) {
    return { success: true };
  }

  return { success: false, error: { code: "auth/email-not-verified", message: "Email not verified yet." } };
}

export async function createSalonProfile(ownerName: string, language: "en" | "mr" = "en"): Promise<SalonCreationResult> {
  const { auth, db } = initializeFirebase();
  const user = auth.currentUser;

  if (!user) {
    return { success: false, error: { code: "auth/no-user", message: "No user signed in." } };
  }

  if (!user.emailVerified) {
    return { success: false, error: { code: "auth/email-not-verified", message: "Email must be verified before creating salon." } };
  }

  const salonId = user.uid;
  const salonRef = doc(db, "salons", salonId);

  try {
    // Check if salon already exists
    const existingSalon = await getDoc(salonRef);
    if (existingSalon.exists()) {
      return { success: true, salon: existingSalon.data() as Salon };
    }

    // Create salon with default settings
    const settings: SalonSettings = {
      ...DEFAULT_SALON_SETTINGS,
      ownerName: ownerName.trim(),
      language,
    };

    const salon: Omit<Salon, "id"> = {
      name: `${ownerName.trim()}'s Salon`,
      email: user.email || "",
      currency: "INR",
      timezone: "Asia/Kolkata",
      ownerId: user.uid,
      settings,
      createdAt: serverTimestamp() as any,
      updatedAt: serverTimestamp() as any,
    };

    await setDoc(salonRef, salon);

    return { success: true };
  } catch (error) {
    console.error("Error creating salon profile:", error);
    return {
      success: false,
      error: { code: "firestore/create-failed", message: "Failed to create salon profile. Please try again." },
    };
  }
}

export async function loginWithEmailPassword(email: string, password: string): Promise<RegistrationResult> {
  const { auth } = initializeFirebase();

  if (!email.trim()) {
    return { success: false, error: { code: "validation/empty-email", message: "Please enter your email." } };
  }
  if (!password) {
    return { success: false, error: { code: "validation/empty-password", message: "Please enter your password." } };
  }

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { success: true, user: userCredential.user };
  } catch (error) {
    const authError = error as AuthError;
    return { success: false, error: mapAuthError(authError) };
  }
}

export async function logoutUser(): Promise<void> {
  const { auth } = initializeFirebase();
  await signOut(auth);
}

export function onAuthStateChange(callback: (user: User | null) => void): () => void {
  const { auth } = initializeFirebase();
  return onAuthStateChanged(auth, callback);
}

export function getCurrentUser(): User | null {
  const { auth } = initializeFirebase();
  return auth.currentUser;
}

export function isEmailVerified(): boolean {
  const { auth } = initializeFirebase();
  return auth.currentUser?.emailVerified ?? false;
}