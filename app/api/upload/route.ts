import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { parseBuffer } from "music-metadata";
import { redis } from "@/lib/redis";
import { NextResponse } from "next/server";
import { claveValida } from "@/lib/auth";
import type { Song } from "@/lib/types";

async function extractTags(
  blobUrl: string,
  contentType: string,
  fallbackTitle: string
): Promise<{ title: string; artist: string; album: string }> {
  try {
    // Fetch only the first 256 KB — enough for ID3v2 headers
    const res = await fetch(blobUrl, {
      headers: { Range: "bytes=0-262143" },
    });
    const buf = Buffer.from(await res.arrayBuffer());
    const { common } = await parseBuffer(buf, { mimeType: contentType });
    return {
      title: common.title?.trim() || fallbackTitle,
      artist: common.artist?.trim() || "Desconocido",
      album: common.album?.trim() || "Sin álbum",
    };
  } catch {
    return { title: fallbackTitle, artist: "Desconocido", album: "Sin álbum" };
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        if (!claveValida(clientPayload)) throw new Error("Unauthorized");
        return {
        allowedContentTypes: [
          "audio/mpeg",
          "audio/flac",
          "audio/wav",
          "audio/ogg",
          "audio/x-flac",
          "audio/mp4",
          "audio/aac",
        ],
        maximumSizeInBytes: 200 * 1024 * 1024,
        };
      },
      onUploadCompleted: async ({ blob }) => {
        const rawName = blob.pathname.split("/").pop() ?? "Desconocido";
        const fallbackTitle = rawName
          .replace(/\.[^/.]+$/, "")
          .replace(/[-_]/g, " ");

        const { title, artist, album } = await extractTags(
          blob.url,
          blob.contentType,
          fallbackTitle
        );

        const song: Song = {
          id: crypto.randomUUID(),
          title,
          artist,
          album,
          url: blob.url,
          contentType: blob.contentType,
          size: 0,
          uploadedAt: new Date().toISOString(),
        };

        const songs = (await redis.get<Song[]>("songs")) ?? [];
        // Vercel puede repetir este aviso: no duplicar la canción.
        if (!songs.some((s) => s.url === song.url)) {
          await redis.set("songs", [...songs, song]);
        }
      },
    });

    return NextResponse.json(json);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}
