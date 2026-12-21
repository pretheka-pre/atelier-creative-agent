import { NextResponse } from "next/server";
import { formatServerError, getFalClient } from "@/lib/fal-server";

export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Expected a multipart form field named 'file'." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "Uploaded file is empty." }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 50 MB upload limit." },
        { status: 413 }
      );
    }

    const fal = getFalClient();
    const url = await fal.storage.upload(file);

    const kind = file.type.startsWith("video/")
      ? "video"
      : file.type.startsWith("image/")
        ? "image"
        : "file";

    return NextResponse.json({
      url,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      kind,
      size: file.size,
    });
  } catch (err) {
    const formatted = formatServerError(err);
    return NextResponse.json(
      { error: formatted.message, code: formatted.code },
      { status: formatted.status }
    );
  }
}
