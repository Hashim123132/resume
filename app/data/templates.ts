//font: computer modern
export const JAKE_LATEX = `% Jake Gutierrez Template
%Modified by Hashim
\\name{Jake Ryan}
\\jobtitle{Software Engineer}
\\email{jake@su.edu}
\\phone{123-456-7890}
\\location{Georgetown, TX}

\\summary{
Undergraduate Research Assistant with experience in REST API development and full-stack web applications.
}

\\section{Education}
\\education{Southwestern University}{Bachelor of Arts in Computer Science}{Aug. 2018 - May 2021}
\\education{Blinn College}{Associate's in Liberal Arts}{Aug. 2014 - May 2018}

\\section{Experience}
\\experience{Texas A&M University}{Undergraduate Research Assistant}{June 2020 - Present}{Developed REST APIs and full-stack applications.}
\\experience{Southwestern University}{IT Support Specialist}{Sep. 2018 - Present}{Troubleshot computer problems and maintained campus hardware.}

\\skills{Java, Python, C/C++, SQL, React, Node.js, Docker}`;
//Computer Modern.
export const ALINE_LATEX = `
%Modified by Hashim
% Aline R. Antunes Template
\\name{Firstname Lastname}
\\jobtitle{Student}
\\email{youremail@college.harvard.edu}
\\phone{phone number}
\\location{City, State}

\\summary{
Dedicated student at Harvard University with a focus on leadership and academic excellence.
}

\\section{Education}
\\education{Harvard University}{Degree, Concentration}{Graduation Date}

\\section{Experience}
\\experience{Organization}{Position Title}{Month Year - Present}{Describe your achievements and skills in bullet form.}

\\skills{Technical, Language, Laboratory, Interests}`;
//The font used is Calluna for the main text, with Courier for code
export const YUAN_LATEX = `%-------------------------------------
% Modified by Hashim
% Resume in LaTeX (XeLaTeX)
% Author:  HF Yuan
% License: MIT
%------------------------------------

\\documentclass[a4paper, 10pt]{article}
\\usepackage{myresume}

\\begin{document}

% -------------------- HEADING --------------------
\\begin{flushright}
  \\item {\\Calluna (+00) 111-2222-3333}
  \\item {\\Calluna yuanhf@example.com}
  \\item {\\Calluna http://www.example.com}
\\end{flushright}\\vspace{-45pt}

\\begin{flushleft}
  {\\Calluna \\fontsize{30pt}{30pt}\\selectfont \\textsc{Xiao Yuan}} \\quad {\\Calluna \\fontsize{14.5pt}{14.5pt}\\selectfont \\textsc{Ph.D.}}
  \\noindent\\rule{\\textwidth}{0.4pt}
\\end{flushleft}

% -------------------- EDUCATION --------------------
\\sectionBlock{
\\section{Education}
}{
\\eduHeading
  {Department of Automation, Tsinghua University}{Beijing, China}
  {Ph.D. in Control Science and Engineering}{2022 - 2028}
\\itemListStart
  \\myItem{Advisor: Prof. Xiao Yuan}
  \\myItem{Research area: Operations Research and ML}
\\itemListEnd
}

% -------------------- PUBLICATIONS --------------------
\\sectionBlock{
\\section{Publications}
}{
\\pubListStart
\\item \\textbf{Xiao Yuan}, Hua Li. The Future Urban Transportation Systems. \\textit{Journal of OR and Optimization}, 2024.
\\pubListEnd
}

% -------------------- PROJECTS --------------------
\\sectionBlock{
\\section{Projects}
}{
\\projHeading
{\\textbf{Smart Grid Management}}{NSFC}{2023.01 - 2024.01}
}

% -------------------- SKILLS --------------------
\\sectionBlock{
\\section{Skills}
}{
\\skillListStart
\\item \\emph{Languages}: Chinese, English, French.
\\item \\emph{Programming}: Python, C++, MATLAB.
\\skillListEnd
}

\\end{document}`;
