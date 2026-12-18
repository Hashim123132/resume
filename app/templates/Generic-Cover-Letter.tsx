import type { CoverLetterState, CoverLetterTemplateStrategy } from "./types";

const escapeLatex = (str: string) => {
    if (!str) return "";
    return str
        .replace(/\\/g, '\\\\textbackslash ')
        .replace(/([&%$#_{}])/g, '\\$1')
        .replace(/~/g, '\\\\textasciitilde ')
        .replace(/\^/g, '\\\\textasciicircum ');
};

export const academicCoverLetterTemplate: CoverLetterTemplateStrategy = {
    id: "academic-cover-letter",
    name: "Academic Cover Letter",
    config: {
        sections: ['sender', 'recipient', 'body'],
        labels: {
            sender: "Sender Information",
            recipient: "Recipient Information",
            body: "Letter Content"
        }
    },
    Preview: ({ state }) => {
        return (
            <div className="bg-white w-full h-full p-8 text-[#000000] space-y-4 font-serif">
                <div className="border-b border-black mb-6"></div>
                
                <div className="text-left text-xs mb-8">
                    <div>{state.date || 'January 1, 2024'}</div>
                </div>

                <div className="mb-6">
                    <div className="text-xs">{state.recipient.name || 'Recipient Name'}</div>
                    <div className="text-xs">{state.recipient.position || 'Position'}</div>
                    <div className="text-xs italic">{state.recipient.organization || 'Organization'}</div>
                </div>

                <div className="text-sm mb-6">
                    {state.greeting || 'Dear Sir/Madam,'}
                </div>

                <div className="text-xs space-y-3 leading-relaxed">
                    {state.body.split('\n\n').map((paragraph, i) => (
                        <p key={i}>{paragraph}</p>
                    ))}
                </div>

                <div className="mt-8 text-xs">
                    <div>{state.closing || 'Sincerely,'}</div>
                    <div className="mt-4 font-bold">{state.sender.name || 'Your Name'}</div>
                    <div>{state.sender.location || 'City, Country'}</div>
                    <div>{state.sender.email || 'email@example.com'}</div>
                </div>
            </div>
        );
    },
    generateLatex: (state) => {
        const senderName = escapeLatex(state.sender.name || 'Your Name');
        const senderEmail = escapeLatex(state.sender.email || 'your@email.com');
        const senderPhone = escapeLatex(state.sender.phone || '+00 000 0000000');
        const senderLocation = escapeLatex(state.sender.location || 'City, Country');
        const recipientName = escapeLatex(state.recipient.name || 'Recipient Name');
        const recipientPosition = escapeLatex(state.recipient.position || 'Position');
        const recipientOrg = escapeLatex(state.recipient.organization || 'Organization / Journal Name');
        const greeting = escapeLatex(state.greeting || 'Dear Sir/Madam,');
        const body = escapeLatex(state.body || 'Your letter body here...');
        const closing = escapeLatex(state.closing || 'Sincerely,');

        return `% Modified from NJU Cover Letter Template
% License: LPPL 1.3c
% Generic Academic Cover Letter Template

\\documentclass{article}

\\usepackage{charter}
\\usepackage[
    a4paper,
    top=1in,
    bottom=1in,
    left=1in,
    right=1in
]{geometry}

\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{1em}

\\usepackage{graphicx}
\\usepackage{fancyhdr}

\\fancypagestyle{firstpage}{%
    \\fancyhf{}
    \\fancyfoot[C]{\\thepage}
    \\fancyfoot[R]{\\footrulewidth}
    \\fancyfoot[L]{\\footrulewidth}
}

\\fancypagestyle{subsequentpages}{%
    \\fancyhf{}
    \\fancyhead[C]{\\headrulewidth}
    \\fancyfoot[C]{\\thepage}
    \\fancyfoot[R]{\\footrulewidth}
    \\fancyfoot[L]{\\footrulewidth}
}

\\AtBeginDocument{\\thispagestyle{firstpage}}
\\pagestyle{subsequentpages}

\\begin{document}

%----------------------------------------------------------------------------------------
% HEADER
%----------------------------------------------------------------------------------------

\\vspace{-1em}

\\rule{\\linewidth}{1pt}

\\bigskip\\bigskip

%----------------------------------------------------------------------------------------
% SENDER INFORMATION
%----------------------------------------------------------------------------------------

\\hfill
\\begin{tabular}{l @{}}
\\hfill \\today \\bigskip\\\\
\\hfill ${senderName} \\\\
\\hfill Email: ${senderEmail} \\\\
\\hfill Phone: ${senderPhone} \\\\
\\hfill ${senderLocation} \\\\
\\end{tabular}

\\bigskip

%----------------------------------------------------------------------------------------
% ADDRESSEE
%----------------------------------------------------------------------------------------

\\begin{tabular}{@{} l}
    ${recipientName} \\\\
    ${recipientPosition} \\\\
    \\textit{${recipientOrg}}
\\end{tabular}

\\bigskip

${greeting}

\\bigskip

%----------------------------------------------------------------------------------------
% LETTER CONTENT
%----------------------------------------------------------------------------------------

${body}

\\bigskip

${closing}

\\vspace{20pt}

${senderName} \\\\
${senderLocation} \\\\
Email: ${senderEmail}

\\end{document}`;
    },
    parseLatex: (latex) => {
        const details: Partial<CoverLetterState> = {};

        const senderSection = latex.match(/\\begin\{tabular\}\{l @\{\}\}.*?\\end\{tabular\}/s);
        if (senderSection) {
            const nameMatch = senderSection[0].match(/\\hfill\s*([A-Z][A-Za-z\s]+?)(?=\s*\\\\|\\end)/);
            const emailMatch = senderSection[0].match(/Email:\s*([^\s\\\\]+)/);
            const phoneMatch = senderSection[0].match(/Phone:\s*([^\s\\\\]+)/);
            
            details.sender = {
                name: nameMatch ? nameMatch[1].trim() : '',
                email: emailMatch ? emailMatch[1] : '',
                phone: phoneMatch ? phoneMatch[1] : '',
                location: ''
            };
        }

        const recipientSection = latex.match(/\\begin\{tabular\}\{@\{\}\s*l\}.*?\\end\{tabular\}/s);
        if (recipientSection) {
            const lines = recipientSection[0].split(/\\\\/).filter(l => l.trim() && !l.includes('begin') && !l.includes('end'));
            details.recipient = { name: '', position: '', organization: '' };
            lines.forEach((line, i) => {
                const cleanLine = line.replace(/\\textit\{([^}]+)\}/, '$1').replace(/[^A-Za-z0-9\s]/g, '').trim();
                if (cleanLine && i < 3) {
                    if (i === 0) details.recipient!.name = cleanLine;
                    if (i === 1) details.recipient!.position = cleanLine;
                    if (i === 2) details.recipient!.organization = cleanLine;
                }
            });
        }

        const greetingMatch = latex.match(/^(.+?),$/m);
        if (greetingMatch) details.greeting = greetingMatch[1].trim();

        const closingMatch = latex.match(/\\bigskip\s*\n(.+?),/s);
        if (closingMatch) details.closing = closingMatch[1].trim();

        return details;
    }
};

export const defaultCoverLetterData: CoverLetterState = {
    sender: {
        name: "Your Name",
        email: "your@email.com",
        phone: "+00 000 0000000",
        location: "City, Country"
    },
    recipient: {
        name: "Recipient Name",
        position: "Position",
        organization: "Organization / Journal Name"
    },
    date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    greeting: "Dear Sir/Madam,",
    body: `I am pleased to submit my manuscript entitled "XXXXX XXXXX XXXXX" for your consideration for publication in Journal Name.

This study investigates XXXXX XXXXX XXXXX XXXXX XXXXX XXXXX XXXXX. The findings provide valuable insights into XXXXX XXXXX XXXXX, which may contribute significantly to future academic research and practical applications.

The manuscript has not been submitted elsewhere and is not under consideration for publication in any other journal. All authors have approved the manuscript and agree with its submission.`,
    closing: "Sincerely,",
};
