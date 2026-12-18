  // Summary.tsx
  import ScoreBadge from "./ScoreBadge";
  import ScoreGauge from "./ScoreGauge";
  import { useTheme } from "next-themes";

  const Category = ({ title, score }: { title: string; score: number }) => {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;

      const bgColor = currentTheme === "dark" ? "bg-zinc-800" : "bg-gray-100";

    const textColor =
      score >= 80 ? "text-indigo-600" : score >= 40 ? "text-amber-600" : "text-red-600";

    return (
      <div className="resume-summary ">
        <div className={`category ${bgColor}`}>
          <div className="flex flex-row gap-2 items-center justify-center">
            <p className="text-2xl">{title}</p>
            <ScoreBadge score={score} />
          </div>
          <p className="text-2xl">
            <span className={textColor}>{score}</span>
          </p>
        </div>
      </div>
    );
  };

  const Summary = ({ feedback }: { feedback: Feedback | null }) => {
    if (!feedback) return <div>No feedback available</div>;
  const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;

      const bgColor = currentTheme === "dark" ? "bg-zinc-900 text-gray-200" : "bg-white text-gray-800";

    return (
      <div className={`rounded-2xl shadow-md w-full ${bgColor}`}>
        <div className="flex flex-row items-center p-4 gap-8">
          <ScoreGauge score={feedback.overallScore ?? 0} />
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold">Your Resume Score</h2>
            <p>This score is calculated based on the variables listed below</p>
          </div>
        </div>
        <Category title="Tone & Style" score={feedback.toneAndStyle?.score ?? 0} />
        <Category title="Content" score={feedback.content?.score ?? 0} />
        <Category title="Structure" score={feedback.structure?.score ?? 0} />
        <Category title="Skills" score={feedback.skills?.score ?? 0} />
      </div>
    );
  };

  export default Summary;
