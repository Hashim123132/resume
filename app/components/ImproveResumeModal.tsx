import { useState } from "react";
import { supabase } from "~/lib/supabaseClient";

// API URL - in production this should be your deployed API
// In local dev, fallback to production API if VITE_API_URL is not set
const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

type Props = {
  resumeId: string;
  provider: "groq" | "gemini";
  feedback: any;
  onClose: () => void;
  onReplace: (newPdfUrl: string) => void;
};

export default function ImproveResumeModal({
  resumeId,
  provider,
  feedback,
  onClose,
  onReplace,
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState("idle");
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
  };

  const handleImprove = async () => {
    if (!file) return alert("Please upload a DOCX, HTML, or LaTeX file first.");

    setIsUploading(true);
    setStatus("Uploading and improving resume...");

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Upload file to Supabase temp folder
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const filePath = `temp/${user.id}-${Date.now()}-${safeName}`;

      const { data: uploaded, error: uploadErr } = await supabase.storage
        .from("resumes")
        .upload(filePath, file);

      if (uploadErr || !uploaded) throw uploadErr;
      setUploadedPath(filePath);

      const { data: signedUrl } = await supabase.storage
        .from("resumes")
        .createSignedUrl(filePath, 900);

      // Get auth token
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      // Call backend API
      setStatus("Calling AI to improve resume...");

      const res = await fetch(`${API_URL}/.netlify/functions/improveResume`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({

          userId: user.id,
          resumeId,
          resumeType: file.name.endsWith(".tex")
            ? "latex"
            : file.name.endsWith(".html")
              ? "html"
              : "docx",
          structuredSignedUrl: signedUrl?.signedUrl,
          provider,
          feedback,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Server error ${res.status}: ${text}`);
      }

      const result = await res.json();
      if (!result.success) throw new Error(result.error || "AI failed");

      setPreviewUrl(result.improvedFilePath || null);
      setStatus("done");
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirm = async () => {
    if (!previewUrl) return;

    setStatus("Confirming improved version...");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const res = await fetch(`${API_URL}/.netlify/functions/confirmResume`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          resumeId,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Server error ${res.status}: ${text}`);
      }

      const result = await res.json();
      if (result.success) {
        onReplace(previewUrl);
        setUploadedPath(null); // Don't clean up - file is confirmed
        onClose();
      } else {
        alert("Failed to confirm improved version.");
      }
    } catch (err: any) {
      setStatus(`Error: ${err.message}`);
    }
  };

  const handleClose = async () => {
    // Cleanup temp file from storage
    if (uploadedPath) {
      try { await supabase.storage.from("resumes").remove([uploadedPath]); } catch (_) {}
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg p-6 w-full max-w-lg relative">
        <button
          onClick={handleClose}
          className="absolute right-3 top-3 text-xl font-bold"
        >
          ×
        </button>
        <h2 className="text-2xl font-semibold mb-4">Improve Resume (AI)</h2>

        {status === "done" && previewUrl ? (
          <>
            <iframe
              src={previewUrl}
              className="w-full h-96 rounded-md mb-4"
            ></iframe>
            <p className="text-sm text-gray-500 mb-2">
              This improved version will replace your current resume.
            </p>
            <button
              onClick={handleConfirm}
              className="bg-green-600 text-white rounded-md px-4 py-2"
            >
              Confirm & Replace
            </button>
          </>
        ) : (
          <>
            <input
              type="file"
              accept=".docx,.html,.tex"
              onChange={handleUpload}
              className="mb-4"
            />
            <p className="text-sm text-gray-500 mb-4">
              Upload your resume in <b>DOCX</b>, <b>HTML</b>, or <b>LaTeX</b>{" "}
              format.
              <br />
              We recommend using <b>DOCX</b> for best styling results.
            </p>
            <button
              onClick={handleImprove}
              disabled={isUploading}
              className="bg-indigo-600 text-white rounded-md px-4 py-2 disabled:opacity-50"
            >
              {isUploading ? "Processing..." : "Generate Improved Resume"}
            </button>
          </>
        )}

        {status !== "idle" && (
          <p className="mt-4 text-sm text-gray-400">{status}</p>
        )}
      </div>
    </div>
  );
}
