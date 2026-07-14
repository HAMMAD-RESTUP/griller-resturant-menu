import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_FOLDER = "griller-restaurant-menu/menu-items/";

export async function POST(request) {
  try {
    const [{ default: cloudinary }, { verifyFirebaseUser }] = await Promise.all([
      import("@/app/lib/cloudinary"),
      import("@/app/lib/verifyFirebaseUser"),
    ]);

    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ message: "Unauthorized request." }, { status: 401 });
    }

    const idToken = authorization.slice(7).trim();
    if (!idToken) {
      return NextResponse.json({ message: "Firebase ID token is missing." }, { status: 401 });
    }

    await verifyFirebaseUser(idToken);

    const body = await request.json();
    const publicId = String(body?.publicId || "").trim();
    if (!publicId) {
      return NextResponse.json({ message: "Image public ID is required." }, { status: 400 });
    }
    if (!publicId.startsWith(ALLOWED_FOLDER)) {
      return NextResponse.json({ message: "Invalid image location." }, { status: 400 });
    }

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });

    return NextResponse.json({ success: true, message: "Image deleted successfully.", result: result.result });
  } catch (error) {
    console.error("Cloudinary delete route error:", {
      code: error?.code,
      message: error?.message,
      stack: error?.stack,
    });

    const code = String(error?.code || "");
    const authenticationError = [
      "auth/id-token-expired",
      "auth/id-token-revoked",
      "auth/invalid-id-token",
      "auth/user-disabled",
      "auth/user-not-found",
      "auth/argument-error",
    ].includes(code);
    const configurationError = code === "auth/configuration-error";
    const verificationUnavailable = code === "auth/token-verification-unavailable";

    return NextResponse.json(
      {
        success: false,
        message: authenticationError
          ? "Your admin session has expired. Please sign in again."
          : configurationError
            ? "Firebase web API key is not available on the server. Add NEXT_PUBLIC_FIREBASE_API_KEY and redeploy."
            : verificationUnavailable
              ? "Firebase authentication service could not be reached. Please try again."
              : "Image could not be deleted.",
        details: process.env.NODE_ENV === "development" ? error?.message : undefined,
      },
      { status: authenticationError ? 401 : 500 },
    );
  }
}
