"use client";

import { useEffect, useRef, useState } from "react";

const TITLE_TEXT = `
 ██████╗ ███████╗████████╗████████╗███████╗██████╗
 ██╔══██╗██╔════╝╚══██╔══╝╚══██╔══╝██╔════╝██╔══██╗
 ██████╔╝█████╗     ██║      ██║   █████╗  ██████╔╝
 ██╔══██╗██╔══╝     ██║      ██║   ██╔══╝  ██╔══██╗
 ██████╔╝███████╗   ██║      ██║   ███████╗██║  ██║
 ╚═════╝ ╚══════╝   ╚═╝      ╚═╝   ╚══════╝╚═╝  ╚═╝

 ████████╗    ███████╗████████╗ █████╗  ██████╗██╗  ██╗
 ╚══██╔══╝    ██╔════╝╚══██╔══╝██╔══██╗██╔════╝██║ ██╔╝
    ██║       ███████╗   ██║   ███████║██║     █████╔╝
    ██║       ╚════██║   ██║   ██╔══██║██║     ██╔═██╗
    ██║       ███████║   ██║   ██║  ██║╚██████╗██║  ██╗
    ╚═╝       ╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝
 `;

export default function Home() {
  const [response, setResponse] = useState<unknown>(null);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  async function sendTestChunk() {
    setIsSending(true);
    try {
      const res = await fetch("http://localhost:3000/api/chunks/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunkId: "frontend-test-1",
          data: "hello from frontend",
        }),
      });

      const json = (await res.json()) as unknown;
      console.log("chunk upload response:", json);
      setResponse(json);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      const json = { success: false, error: message };
      console.log("chunk upload response:", json);
      setResponse(json);
    } finally {
      setIsSending(false);
    }
  }

  function blobToBase64(blob: Blob) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read blob"));
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.readAsDataURL(blob);
    });
  }

  async function saveToOPFS(chunkId: string, data: string) {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(`${chunkId}.txt`, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
  }

  async function readFromOPFS(chunkId: string) {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(`${chunkId}.txt`);
    const file = await fileHandle.getFile();
    return await file.text();
  }

  async function deleteFromOPFS(chunkId: string) {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(`${chunkId}.txt`);
  }

  async function getAllOPFSFiles() {
    const root = await navigator.storage.getDirectory();
    const fileNames: string[] = [];
    // @ts-expect-error: OPFS async iteration types depend on lib.dom version
    for await (const [name, handle] of root.entries()) {
      if (handle.kind === "file") fileNames.push(String(name));
    }
    return fileNames;
  }

  async function retryPendingChunks() {
    console.log("Retrying chunks...");
    try {
      const files = await getAllOPFSFiles();
      const txtFiles = files.filter((f) => f.endsWith(".txt"));

      for (const fileName of txtFiles) {
        const chunkId = fileName.replace(/\.txt$/i, "");
        try {
          const data = await readFromOPFS(chunkId);
          const res = await fetch("http://localhost:3000/api/chunks/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chunkId, data }),
          });

          const json = (await res.json()) as unknown;
          const uploadOk =
            res.ok &&
            typeof json === "object" &&
            json !== null &&
            "success" in json &&
            (json as { success?: unknown }).success === true;

          if (uploadOk) {
            await deleteFromOPFS(chunkId);
            console.log("Recovered chunk", chunkId);
          } else {
            console.log("Retry failed", chunkId);
          }
        } catch {
          console.log("Retry failed", chunkId);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("Retrying chunks failed:", message);
    }
  }

  async function handleChunk(blob: Blob) {
    try {
      const dataUrl = await blobToBase64(blob);
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] ?? "" : dataUrl;
      const chunkId = `chunk-${Date.now()}`;

      await saveToOPFS(chunkId, base64);
      console.log("Saved to OPFS", chunkId);

      const res = await fetch("http://localhost:3000/api/chunks/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunkId, data: base64 }),
      });

      const json = (await res.json()) as unknown;
      const uploadOk =
        res.ok &&
        typeof json === "object" &&
        json !== null &&
        "success" in json &&
        (json as { success?: unknown }).success === true;

      if (uploadOk) {
        console.log("Uploaded successfully", chunkId);
        await deleteFromOPFS(chunkId);
        console.log("Deleted from OPFS", chunkId);
      } else {
        console.error("failed to upload audio chunk:", chunkId, json);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("failed to upload audio chunk:", message);
    }
  }

  useEffect(() => {
    void retryPendingChunks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startRecording() {
    if (isRecording) return;
    if (typeof window === "undefined") return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) void handleChunk(e.data);
      };

      recorder.onerror = (e) => {
        console.error("MediaRecorder error:", e);
      };

      recorder.onstart = () => setIsRecording(true);
      recorder.onstop = () => setIsRecording(false);

      recorder.start(1000);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("failed to start recording:", message);
      setIsRecording(false);
    }
  }

  function stopRecording() {
    try {
      recorderRef.current?.stop();
      recorderRef.current = null;

      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("failed to stop recording:", message);
    } finally {
      setIsRecording(false);
    }
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-2">
      <pre className="overflow-x-auto font-mono text-sm">{TITLE_TEXT}</pre>
      <div className="grid gap-6">
        <section className="rounded-lg border p-4">
          <h2 className="mb-2 font-medium">API Status</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={sendTestChunk}
              disabled={isSending}
              className="rounded-md bg-black px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {isSending ? "Sending..." : "Send Test Chunk"}
            </button>

            <button
              type="button"
              onClick={startRecording}
              disabled={isRecording}
              className="rounded-md border px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Start Recording
            </button>

            <button
              type="button"
              onClick={stopRecording}
              disabled={!isRecording}
              className="rounded-md border px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              Stop Recording
            </button>

            <button
              type="button"
              onClick={() => void retryPendingChunks()}
              className="rounded-md border px-3 py-2 text-sm font-medium"
            >
              Retry Failed Chunks
            </button>
          </div>

          <div className="mt-4">
            <pre className="overflow-x-auto rounded-md bg-neutral-50 p-3 text-xs">
              {response === null ? "No response yet." : JSON.stringify(response, null, 2)}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
