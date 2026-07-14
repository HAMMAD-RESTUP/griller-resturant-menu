const FIREBASE_LOOKUP_URL =
  "https://identitytoolkit.googleapis.com/v1/accounts:lookup";

function createAuthError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function mapFirebaseError(errorCode) {
  switch (errorCode) {
    case "INVALID_ID_TOKEN":
    case "INVALID_IDP_RESPONSE":
      return createAuthError(
        "auth/invalid-id-token",
        "The Firebase ID token is invalid.",
      );
    case "TOKEN_EXPIRED":
      return createAuthError(
        "auth/id-token-expired",
        "The Firebase ID token has expired.",
      );
    case "USER_DISABLED":
      return createAuthError(
        "auth/user-disabled",
        "This Firebase user has been disabled.",
      );
    case "USER_NOT_FOUND":
      return createAuthError(
        "auth/user-not-found",
        "The Firebase user no longer exists.",
      );
    default:
      return createAuthError(
        "auth/token-verification-failed",
        errorCode || "Firebase token verification failed.",
      );
  }
}

/**
 * Verifies the signed-in Firebase user's ID token through Google's
 * Identity Toolkit endpoint. This intentionally avoids a Firebase Admin
 * private key, which is unnecessary for this upload-token check.
 */
export async function verifyFirebaseUser(idToken) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();

  if (!apiKey) {
    throw createAuthError(
      "auth/configuration-error",
      "NEXT_PUBLIC_FIREBASE_API_KEY is missing on the server.",
    );
  }

  if (!idToken) {
    throw createAuthError(
      "auth/invalid-id-token",
      "The Firebase ID token is missing.",
    );
  }

  let response;
  try {
    response = await fetch(`${FIREBASE_LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
  } catch (networkError) {
    throw createAuthError(
      "auth/token-verification-unavailable",
      networkError?.message || "Firebase token verification is unavailable.",
    );
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const firebaseError = payload?.error?.message || "Firebase token verification failed.";
    throw mapFirebaseError(firebaseError);
  }

  const user = payload?.users?.[0];
  if (!user?.localId) {
    throw createAuthError(
      "auth/invalid-id-token",
      "No Firebase user was found for this ID token.",
    );
  }

  return {
    uid: user.localId,
    email: user.email || "",
    emailVerified: Boolean(user.emailVerified),
    disabled: Boolean(user.disabled),
  };
}
