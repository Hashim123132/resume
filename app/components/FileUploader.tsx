import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { formatSize } from "~/lib/utils";
import { useTheme } from "next-themes";

interface FileUploaderProps {
  onFileSelect?: (file: File | null) => void;
}

const FileUploader = ({ onFileSelect }: FileUploaderProps) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0] || null;
      setSelectedFile(file);
      onFileSelect?.(file);
    },
    [onFileSelect]
  );

  const maxFileSize = 20 * 1024 * 1024;

  const { getRootProps, getInputProps, fileRejections } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      "application/pdf": [".pdf"],
      "application/x-pdf": [".pdf"]
    },
    maxSize: maxFileSize,
  });

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    onFileSelect?.(null);
  };

  const textPrimary =
    currentTheme === "dark" ? "text-gray-200" : "text-gray-700";
  const textSecondary =
    currentTheme === "dark" ? "text-gray-400" : "text-gray-500";
  const textError =
    currentTheme === "dark" ? "text-red-400" : "text-red-600";
  const borderColor =
    currentTheme === "dark" ? "border-gray-700" : "border-gray-300";
  const borderError =
    currentTheme === "dark" ? "border-red-500/50" : "border-red-500";

  // Get error message from file rejections
  const getErrorMessage = () => {
    if (fileRejections.length === 0) return null;
    const rejection = fileRejections[0];
    const error = rejection.errors[0];
    if (error.code === "file-too-large") {
      return `File is too large. Max size is ${formatSize(maxFileSize)}`;
    }
    if (error.code === "file-invalid-type") {
      return "Please upload a PDF file";
    }
    return error.message;
  };

  const errorMessage = getErrorMessage();

  return (
    <div className={`w-full gradient-border border ${errorMessage ? borderError : borderColor} ${errorMessage ? "bg-red-500/5" : ""} rounded-xl transition-colors`}>
      <div {...getRootProps()}>
        <input {...getInputProps()} />
        <div className="space-y-4 cursor-pointer">
          {selectedFile ? (
            <div
              className=" flex items-center justify-between px-4 py-3 rounded-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center space-x-3">
                <img src="/images/pdf.png" alt="PDF file icon indicating uploaded document format" className="size-10" />
                <div>
                  <p
                    className={`text-sm font-medium truncate max-w-xs ${textPrimary}`}
                  >
                    {selectedFile.name}
                  </p>
                  <p className={`text-sm ${textSecondary}`}>
                    {formatSize(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                className="p-2 cursor-pointer hover:opacity-80"
                onClick={handleRemove}
                aria-label="Remove selected file"
              >
                <img src="/icons/cross.svg" alt="Remove selected file" className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="text-center px-6 py-6">
              <div className="mx-auto w-16 h-16 flex items-center justify-center mb-3">
                <img src="/icons/info.svg" alt="upload" className="size-20" />
              </div>
              <p className={`text-base ${textSecondary} mb-1`}>
                <span className="font-semibold">Tap to upload</span>
              </p>
              <p className={`text-sm ${textSecondary}`}>
                PDF files up to {formatSize(maxFileSize)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className={`px-4 pb-3 text-sm ${textError} text-center font-medium`}>
          {errorMessage}
        </div>
      )}
    </div>
  );
};

export default FileUploader;
