import type { BlogPost } from "../types";

export const post: BlogPost = {
        id: 1,
        slug: "resume-tips-2026",
        title: "Resume Tips for 2026: A Practical Guide for Students, Graduates, and Software Job Seekers",
        excerpt: "Ten practical resume tips for students and early-career software job seekers, covering formatting, project descriptions, tailoring, and a final checklist.",       
        author: "Hashim Umar",
        readTime: "8 min read",
        category: "Career Tips",
        image: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&h=400&fit=crop",

        content: `If you're a student or recent graduate, writing a resume can feel like a catch-22. Employers want experience, but you need a job to get experience. The good news is that a resume is not just a list of job titles. It is evidence that you can do the work. Projects, coursework, internships, and open-source contributions can all provide that evidence.


This guide covers what to put on the page and how to present it, with practical examples for people entering the software industry. Much of the advice also applies to other fields.

## What you should know about resume screening

Applicant tracking systems (ATS) help employers collect, organize, and process job applications. Their features vary, and employers configure them differently.

Some systems extract information from resumes so recruiters can review candidate profiles. Some also allow employers to create automatic screening rules. For example, Greenhouse supports rules that automatically reject applicants based on their answers to specific application questions. Workday also supports configured rules that can automatically move or disposition candidates.

Resume parsing is not always perfect. Greenhouse identifies complex layouts, columns, tables, graphics, and contact details placed in headers or footers as possible causes of parsing problems.

This is why a clear, readable resume is useful. It makes your information easier to review and reduces the risk of important details being missed during parsing.

## 1. Use a plain, single-column layout

Resume parsers extract text from your file. Complex layouts such as multiple columns, tables, text boxes, icons, and graphics can cause text to be extracted in the wrong order or skipped, depending on the system.

- Use one column with standard section headings: Education, Projects, Experience, and Skills.
- Avoid skill-level bars, star ratings, and charts. They carry little useful information for a resume parser or recruiter.
- Keep contact details in the main body of the page rather than placing them in headers or footers.
- Submit the file type requested by the employer. If no format is specified, a text-based PDF or DOCX is a reasonable choice.

**Quick test:** Copy all the text from your PDF and paste it into a plain text editor. Check whether the text appears in the correct order and whether anything is missing.

## 2. Order your sections for your situation

When you have limited work history, lead with your strongest evidence. A common order for students and fresh graduates applying for software roles is:

1. **Header:** Name, email, phone, city, and links to GitHub, LinkedIn, and your portfolio, if relevant.
2. **Education:** Degree, university, expected or actual graduation date, and relevant coursework.
3. **Projects:** Often one of the most important sections for entry-level software applicants.
4. **Experience:** Internships, freelance work, part-time jobs, and volunteering.
5. **Skills:** Programming languages, frameworks, and tools you can actually use.

If you have relevant internship or professional experience, consider moving Experience above Projects.

## 3. Describe projects the way you would explain them in an interview

For a student, the Projects section can provide evidence of practical skills. For each project, help the reader understand four things: what it does, what you built, which technologies you used, and what the result was.

**Example structure:**

**Project name** | Technologies used | GitHub or live demo link

- Explain what the project does and who it is for.
- Describe the parts you personally built.
- Mention important technical decisions or challenges you solved.

**Illustrative example:**

**Campus Event Booking App** | React, Node.js, PostgreSQL

- Built a web application that lets students browse and book seats for campus events.
- Designed the booking API and database schema.
- Added a check to prevent two users from booking the same seat.

Choose two to four projects you can explain in detail. If a project came from a course, mention what you added beyond the assignment. If it was a team project, clearly explain your own contribution.

## 4. Write bullets that show evidence, not just duties

A weak bullet describes a task without explaining what you did. A stronger bullet gives specific information about your contribution.

A useful structure is:

**Action verb + what you did + how you did it + result, if measurable.**

| Weak description | Stronger illustrative description |
|---|---|
| Worked on the backend of a project. | Implemented REST API endpoints using Express and PostgreSQL for a booking application. |
| Responsible for website maintenance. | Fixed layout issues and improved the website's mobile responsiveness. |
| Helped with a hackathon project. | Built the search feature for a four-person hackathon team. |

Use action verbs such as built, designed, implemented, tested, and deployed because they explain your contribution clearly. Only use words like led or launched when they accurately describe your role.

## 5. Use numbers only when you can defend them

Numbers can make achievements easier to understand, but invented metrics can damage your credibility.

Look for accurate numbers in:

- **Scale:** Number of users, records, endpoints, or team members.
- **Time:** How long a project or task took.
- **Performance:** Load time or query speed, if you measured it.
- **Quality:** Number of tests written or bugs fixed.
- **Results:** Competition placements, grades, or actual project usage.

If you cannot provide a reliable number, describe your work precisely instead.

For example, "Added role-based access control so administrators and students see different dashboards" is specific without needing a metric.

## 6. Tailor your resume to each job honestly

Tailoring means making it easy for the employer to see how your real experience matches the role. It does not mean rewriting your entire resume or claiming skills you do not have.

Try this process:

1. Read the job description and identify its important requirements.
2. Find honest evidence of those skills in your projects, coursework, internships, or previous work.
3. Make relevant evidence easier to find by adjusting the order of your projects and skills.
4. Use the employer's terminology when it accurately describes your experience.
5. Do not add skills or experience you do not have.

**Illustrative example:** A job description asks for REST APIs, PostgreSQL, and Docker. If you used all three, explain how you used them in your project. If you have not used Docker, do not list it just to match the job description.

## 7. Use keywords in context

Recruiters may search resume text for specific skills and technologies. However, listing keywords without showing how you used them does not demonstrate your abilities.

- Mention technologies in relevant project and experience descriptions.
- Include your main technical skills in a dedicated Skills section.
- Use commonly recognized names such as JavaScript, Node.js, PostgreSQL, and Python.
- Avoid adding unrelated keywords simply because they appear in a job description.
- Only list skills you can explain and discuss in an interview.

You can organize your Skills section like this:

**Languages:** Python, JavaScript, TypeScript, SQL

**Frameworks and libraries:** React, Node.js, Express

**Tools:** Git, Docker, Postman, Linux

## 8. Show soft skills through evidence

Skills such as communication, teamwork, and problem-solving are easier to understand when supported by examples.

Instead of writing "excellent communicator," explain what you did:

- **Teamwork:** Coordinated tasks and code reviews for a team of four using GitHub issues and pull requests.
- **Communication:** Presented a project and wrote setup documentation for other students.
- **Problem-solving:** Investigated a slow database query and changed its implementation to improve performance.

These are illustrative examples. Adapt them to your actual experience.

## 9. Decide whether you need a summary

A professional summary is optional. A generic objective such as "seeking a challenging position where I can grow" does not tell the employer much.

A short summary can help when it clearly explains your background, skills, and target role.

**Illustrative student example:**

"Computer science student building full-stack web applications with React and Node.js. Developed academic and personal projects involving APIs, databases, and responsive interfaces. Interested in junior full-stack development opportunities."

If you cannot write a specific summary, use that space for relevant projects instead.

## 10. Format your resume for readability

Your resume should be easy to read and navigate.

- **Length:** For most students and recent graduates, one page is a sensible target. A second page is acceptable if it contains relevant information.
- **Font and spacing:** Use a readable font such as Arial, Calibri, or Georgia. Keep font sizes, spacing, and headings consistent.
- **Bullets:** Keep descriptions concise and use consistent formatting.
- **Links:** Check that your GitHub, portfolio, and LinkedIn links work correctly.
- **Consistency:** Use the same date format, heading style, and bullet formatting throughout the document.

## Before you send it: a final checklist

- Names, dates, job titles, and company names are correct.
- Every claim is something you can explain in an interview.
- Every link opens correctly.
- Your PDF text appears in the correct order when copied into a plain text editor.
- Spelling and grammar have been checked.
- The file name is professional, such as Firstname-Lastname-Resume.pdf.
- You have answered application screening questions honestly.
- Your resume is relevant to the role you are applying for.

## Where an automated resume checker helps, and where it doesn't

An automated resume checker can help identify issues in resume content, formatting, and keyword relevance. However, its score is an assessment produced by that tool. It is not an employer's ATS result and cannot guarantee that your application will pass a company's screening process.

Use automated feedback to identify areas for improvement, then review the suggestions yourself. A tool cannot verify whether your achievements are true, judge every project fairly, or know exactly how a particular employer evaluates candidates.

A human reviewer, such as a mentor, university career adviser, or someone experienced in your field, can provide additional feedback that automated tools may miss.`,
};
