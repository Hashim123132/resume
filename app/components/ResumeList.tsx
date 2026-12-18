import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabaseClient";
import ResumeCard from "./ResumeCard";

interface Resume {
  id: string;
  company_name?: string;
  job_title?: string;
  feedback?: { overallScore?: number };
  image_path?: string;
  resume_path?: string;
}

interface ResumeWithUrl extends Resume {
  resumeUrl?: string; // Signed URL
  previewIsPdf?: boolean;
}

const ResumeList = ({ resumes }: { resumes: Resume[] }) => {
  const [resumesWithUrl, setResumesWithUrl] = useState<ResumeWithUrl[]>([]);

  useEffect(() => {
    if (!resumes || resumes.length === 0) return;

    const fetchUrls = async () => {
      const updatedResumes: ResumeWithUrl[] = await Promise.all(
        resumes.map(async (r) => {
          if (r.image_path) {
            const { data, error } = await supabase.storage
              .from("resumes")
              .createSignedUrl(r.image_path, 3600);

            if (!error && data?.signedUrl) {
              return { ...r, resumeUrl: data.signedUrl, previewIsPdf: false };
            }
          }

          if (r.resume_path) {
            const { data, error } = await supabase.storage
              .from("resumes")
              .createSignedUrl(r.resume_path, 3600);

            if (!error && data?.signedUrl) {
              return { ...r, resumeUrl: data.signedUrl, previewIsPdf: true };
            }
          }

          return r;
        })
      );

      setResumesWithUrl(updatedResumes);
    };

    fetchUrls();
    // Signed URLs expire after 1h; refresh before expiry so long-open pages
    // keep working without a reload.
    const refresh = setInterval(fetchUrls, 50 * 60 * 1000);
    return () => clearInterval(refresh);
  }, [resumes]);
  const handleDelete = async (id: string) => {
    const resume = resumesWithUrl.find((r) => r.id === id);

    const storagePaths: string[] = [];
    if (resume?.resume_path) storagePaths.push(resume.resume_path);
    if (resume?.image_path) storagePaths.push(resume.image_path);

    if (storagePaths.length > 0) {
      await supabase.storage.from("resumes").remove(storagePaths);
    }

    const { error } = await supabase.from("resumes").delete().eq("id", id);

    if (error) {
      return;
    }

    setResumesWithUrl((prev) => prev.filter((r) => r.id !== id));
  };

  if (resumesWithUrl.length === 0) {
    return (
      <p className="text-center text-gray-500">
        No resumes available.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
      {resumesWithUrl.map((resume) => {
        return (
          <ResumeCard
            key={resume.id}
            resume={resume}
            onDelete={handleDelete}
          />
        );
      })}
    </div>
  );
};

export default ResumeList;
