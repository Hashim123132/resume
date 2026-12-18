import { cn } from "~/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
} from "./Accordion";
import { useTheme } from "next-themes";


interface Tip {
  type: "good" | "improve";
  tip: string;
  explanation: string;
}

interface SectionFeedback {
  text?: string;
  score?: number;
  tips?: Tip[];
}

interface Feedback {
  toneAndStyle?: SectionFeedback;
  content?: SectionFeedback;
  structure?: SectionFeedback;
  skills?: SectionFeedback;
}

const ScoreBadge = ({ score = 0 }: { score?: number }) => (
  <div
    className={cn(
      "flex flex-row gap-1 items-center px-2 py-0.5 rounded-[96px]",
      score >= 80
        ? "bg-badge-indigo"
        : score >= 40
          ? "bg-badge-yellow"
          : "bg-badge-red"
    )}
  >
    <img
      src={score >= 80 ? "/icons/check.svg" : "/icons/warning.svg"}
      alt="score"
      className="size-4"
    />
    <p
      className={cn(
        "text-sm font-medium",
        score >= 80
          ? "text-badge-indigo-text"
          : score >= 40
            ? "text-badge-yellow-text"
            : "text-badge-red-text"
      )}
    >
      {score}/100
    </p>
  </div>
);

const CategoryHeader = ({
  title,
  categoryScore = 0,
}: {
  title: string;
  categoryScore?: number;
}) => (
  <div className="flex flex-row gap-4 items-center py-2 w-full justify-between">
    <div className="flex flex-row gap-4 items-center">
      <p className="text-2xl font-semibold">{title}</p>
      <ScoreBadge score={categoryScore} />
    </div>
  </div>
);

const CategoryContent = ({
  tips = [],
  text,
}: {
  text?: string;
  tips?: Tip[];
}) => (
  <div className="flex flex-col gap-4 items-center w-full">
    {text && (
      <div className="w-full bg-gray-50 rounded-lg px-5 py-4">
        <p className="text-gray-700 whitespace-pre-line">{text}</p>
      </div>
    )}

    <div className="bg-gray-50 w-full rounded-lg px-5 py-4 grid grid-cols-2 gap-4">
      {tips.map((tip, index) => (
        <div className="flex flex-row gap-2 items-center" key={index}>
          <img
            src={tip.type === "good" ? "/icons/check.svg" : "/icons/warning.svg"}
            alt="score"
            className="size-5"
          />
          <p className="text-xl text-gray-500">{tip.tip}</p>
        </div>
      ))}
    </div>

    <div className="flex flex-col gap-4 w-full">
      {tips.map((tip, index) => (
        <div
          key={index + tip.tip}
          className={cn(
            "flex flex-col gap-2 rounded-2xl p-4",
            tip.type === "good"
              ? "bg-green-50 border border-green-200 text-green-700"
              : "bg-yellow-50 border border-yellow-200 text-yellow-700"
          )}
        >
          <div className="flex flex-row gap-2 items-center">
            <img
              src={tip.type === "good" ? "/icons/check.svg" : "/icons/warning.svg"}
              alt="score"
              className="size-5"
            />
            <p className="text-xl font-semibold">{tip.tip}</p>
          </div>
          <p>{tip.explanation}</p>
        </div>
      ))}
    </div>
  </div>
);

const Details = ({
  feedback,
}: {
  feedback?: Feedback | null;
}) => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  const bgColor =
    currentTheme === "dark"
      ? "bg-zinc-900 text-gray-200"
      : "bg-white text-gray-800";

  if (!feedback) return <div>No feedback available</div>;

  const renderSection = (sectionKey: keyof Feedback, title: string) => {
    const sectionData = feedback[sectionKey];

    return (
      <AccordionItem id={sectionKey}>
        <AccordionHeader itemId={sectionKey}>
          <CategoryHeader
            title={title}
            categoryScore={sectionData?.score ?? 0}
          />
        </AccordionHeader>
        <AccordionContent itemId={sectionKey}>
          <CategoryContent text={sectionData?.text} tips={sectionData?.tips ?? []} />
        </AccordionContent>
      </AccordionItem>
    );
  };

  return (
    <div className={`flex flex-col gap-4 w-full ${bgColor}`}>
      <Accordion>
        {renderSection("toneAndStyle", "Tone & Style")}
        {renderSection("content", "Content")}
        {renderSection("structure", "Structure")}
        {renderSection("skills", "Skills")}
      </Accordion>
    </div>
  );
};

export default Details;
