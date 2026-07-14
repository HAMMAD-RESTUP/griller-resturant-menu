import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function uploadImage(cloudinary, buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "griller-restaurant-menu/menu-items",
        resource_type: "image",
        transformation: [{ width: 1600, height: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export async function GET() {
  const environment = {
    cloudinaryCloudName: Boolean(process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME),
    cloudinaryApiKey: Boolean(process.env.CLOUDINARY_API_KEY),
    cloudinaryApiSecret: Boolean(process.env.CLOUDINARY_API_SECRET),
    firebaseApiKey: Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
    firebaseVerificationMethod: "identity-toolkit",
  };

  return NextResponse.json({
    success: true,
    route: "/api/cloudinary/upload",
    ready: Object.values(environment).every(Boolean),
    environment,
  });
}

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

    const formData = await request.formData();
    const image = formData.get("image");
    if (!image || typeof image === "string") {
      return NextResponse.json({ message: "Please select an image." }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.includes(image.type)) {
      return NextResponse.json({ message: "Only JPG, PNG and WebP images are allowed." }, { status: 400 });
    }
    if (image.size > MAX_FILE_SIZE) {
      return NextResponse.json({ message: "Image size must be less than 5 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await image.arrayBuffer());
    const result = await uploadImage(cloudinary, buffer);

    return NextResponse.json({
      success: true,
      message: "Image uploaded successfully.",
      imageUrl: result.secure_url,
      publicId: result.public_id,
    });
  } catch (error) {
    console.error("Cloudinary upload route error:", {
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
              : "Image upload failed.",
        details: process.env.NODE_ENV === "development" ? error?.message : undefined,
      },
      { status: authenticationError ? 401 : 500 },
    );
  }
}
