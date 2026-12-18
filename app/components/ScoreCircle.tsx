const ScoreCircle = ({ score = 0, color, textClassName }: { score: number, color?: string, textClassName?: string }) => {
  const radius = 28;
  const stroke = 6;
  const normalizedRadius = radius - stroke / 2;
  const circumference = 2 * Math.PI * normalizedRadius;
  const progress = score / 100;
  const strokeDashoffset = circumference * (1 - progress);

  const getScoreColor = () => {
    if (color) return color;
    if (score >= 70) return "#6366f1"; // App theme indigo - good
    if (score >= 40) return "#f59e0b"; // Amber - medium
    return "#ef4444"; // Red - low
  };

  const scoreColor = getScoreColor();

  return (
    <div className="relative w-16 h-16 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90">
        <circle
          cx="32"
          cy="32"
          r={normalizedRadius}
          stroke={`${scoreColor}30`}
          strokeWidth={stroke}
          fill="transparent"
        />
        <circle
          cx="32"
          cy="32"
          r={normalizedRadius}
          stroke={scoreColor}
          strokeWidth={stroke}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <span className={`absolute text-[11px] font-bold ${textClassName || "text-white"}`}>{`${score}/100`}</span>
    </div>
  );
};

export default ScoreCircle;