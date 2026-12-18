import { modernTemplate } from "./modern";
import { jakeTemplate } from "./jake";
import { alineTemplate } from "./aline";
import { yuanTemplate } from "./yuan";
import type { TemplateStrategy } from "./types";

export const TEMPLATES: Record<string, TemplateStrategy> = {
    modern: modernTemplate,
    jake: jakeTemplate,
    aline: alineTemplate,
    yuan: yuanTemplate
};

export const getTemplateById = (id: string): TemplateStrategy => {
    // Heuristic for matching gallery IDs to strategy IDs
    if (id.includes("jake") || id.includes("modern-corporate")) return jakeTemplate;
    if (id.includes("aline") || id.includes("academic-standard")) return alineTemplate;
    if (id.includes("yuan")) return yuanTemplate;
    return modernTemplate;
};

export const detectTemplateByContent = (latex: string): TemplateStrategy => {
    if (!latex) return modernTemplate;

    // 1. Primary Check: Unique Signatures in Comments
    if (latex.includes("Author : Jake Gutierrez") || latex.includes("Author: Jake Gutierrez")) return jakeTemplate;
    if (latex.includes("by: Aline R. Antunes") || latex.includes("by: Aline Antunes")) return alineTemplate;
    if (latex.includes("by: Modern Template") || latex.includes("Modern Corporate Template")) return modernTemplate;
    if (latex.includes("Author:  HF Yuan") || latex.includes("yuan-resume")) return yuanTemplate;

    // 2. Secondary Check: Specific LaTeX Commands
    // Jake template uses \resumeSubheading and \resumeItemListStart
    if (latex.includes("\\resumeSubheading") && latex.includes("\\resumeItemListStart")) return jakeTemplate;

    // Aline/Harvard uses specific structure
    if (latex.includes("youremail@college.harvard.edu") || latex.includes("Harvard Standard")) return alineTemplate;

    // Yuan template uses specific commands
    if (latex.includes("\\sectionBlock") && latex.includes("\\eduHeading") && latex.includes("\\itemListStart")) return yuanTemplate;

    // 3. Fallback Check: Names (least reliable)
    if (latex.includes("Jake Ryan")) return jakeTemplate;
    if (latex.includes("Aline R. Antunes")) return alineTemplate;
    if (latex.includes("Xiao Yuan")) return yuanTemplate;

    return modernTemplate;
};
