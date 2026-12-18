import type { BlogPost } from "../types";

export const post: BlogPost = {
  id: 2,
  slug: "ai-resume-builder",
  title: "Using AI to Improve Your Resume: What It Does Well, Where It Goes Wrong, and How to Use It Safely",
  excerpt: "AI can help you tighten a resume, but it can also invent details and flatten your voice. Here is a practical way to use it without hurting your application.",
  
  author: "Hashim Umar",
  readTime: "8 min read",
  category: "Technology",

  image: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&h=400&fit=crop",

  content: `If you're a student or recent graduate, you may be tempted to paste your resume into an AI tool and ask it to "make it better." Sometimes that helps. Sometimes it produces smooth, confident text that includes things you never did.

## Two kinds of AI resume tools

AI resume tools generally fall into two categories: analyzers and generators.

| Tool type | What it does | What to watch for |
|---|---|---|
| Resume analyzers | Review an existing resume and identify possible weaknesses, missing information, or areas for improvement. | Their scores and recommendations are estimates, not employer decisions. |
| Resume generators and rewriters | Create or rewrite resume content using information you provide. | They may introduce inaccurate details or make your experience sound stronger than it really is. |

Some tools combine both approaches. A useful process is to start with feedback, make careful revisions, and then ask a human reviewer to check the result.

## What AI is genuinely good at

AI can help with several parts of resume writing:

- **Spotting vague language:** It can identify descriptions that do not clearly explain what you did.
- **Finding relevant terms:** When given a job description, it can identify skills and qualifications worth addressing in your resume.
- **Checking consistency:** It can flag inconsistent formatting, wording, and section organization.
- **Improving supplied content:** It can suggest clearer ways to describe experience you already have.
- **Asking useful questions:** It can help you identify missing details about projects, responsibilities, and achievements.

These tasks can save time, especially when you are preparing applications for different roles.

## Where AI goes wrong

### 1. It can invent details

AI tools sometimes add achievements, numbers, technologies, or responsibilities that were never part of your experience.

For example, if you built a basic university project, an AI tool might describe it as a production-ready platform serving thousands of users. That sounds impressive, but it is inaccurate.

Always check rewritten content against your actual experience.

### 2. It can make every resume sound the same

AI-generated writing can become repetitive. It often relies on familiar phrases such as "results-driven professional," "proven track record," and "passionate team player."

These phrases do not explain what you actually accomplished.

Use specific details instead of generic professional language.

### 3. It can match keywords without understanding your experience

AI can identify terms in a job description, but that does not mean you have the skills or experience associated with those terms.

Only include a skill when you can honestly support it with your knowledge, education, projects, or work experience.

### 4. A score is not an employer's verdict

A score such as "82/100" reflects one tool's own assessment method. It is not an employer's ATS result or hiring decision.

Use the score as a starting point for improvement, not a target to maximize. Chasing a perfect number can encourage keyword stuffing and reduce readability.

### 5. Bias is a real concern in AI used for hiring

In 2018, [Reuters](https://www.reuters.com/article/us-amazon-com-jobs-automation-insight/amazon-scraps-secret-ai-recruiting-tool-that-showed-bias-against-women-idUSKCN1MK08G) reported that Amazon had abandoned an experimental AI recruiting tool after it showed bias against women. The system had learned patterns from historical resumes, most of which came from men. It reportedly penalized resumes containing the word "women's" and downgraded graduates of two women's colleges.

Amazon said the tool was never used by its recruiters to evaluate candidates, although Reuters reported that recruiters had viewed its recommendations.

This was an employer-side recruiting experiment, not a resume-feedback tool. It demonstrates why AI systems should be evaluated carefully rather than automatically trusted.

### 6. Your resume contains personal information

Resumes often include names, email addresses, phone numbers, education history, and employment details.

Before uploading a resume to an AI service, check its privacy policy. Understand what information is collected, which providers process it, and how long it may be retained.

If you are unsure about a service, consider removing unnecessary personal details before uploading your document.

## A safer workflow: critique first, rewrite second

Instead of asking AI to rewrite your entire resume immediately, use it as a reviewer.

### Step 1: Write down your actual experience

List your education, projects, skills, responsibilities, and achievements. Include numbers only when you can verify them.

### Step 2: Ask AI to critique your resume

Start with a prompt like:

"Review my resume for clarity, structure, and relevance to software development roles. Identify weak sections and explain why they need improvement. Do not rewrite anything yet or invent information."

### Step 3: Review the suggestions

Decide which recommendations are relevant. AI may misunderstand your experience or suggest changes that do not fit your career stage.

### Step 4: Rewrite using verified information

You can ask AI to improve a specific bullet point while keeping its meaning and facts unchanged.

For example:

"Rewrite this bullet point to make it clearer and more professional. Do not add achievements, numbers, tools, or responsibilities that are not already mentioned."

### Step 5: Compare your resume with the job description

Check whether your relevant skills and experience are clearly presented. Do not add keywords simply to increase a score.

### Step 6: Get human feedback

Ask a mentor, university career adviser, or someone experienced in your field to review the final version. A human reviewer can notice context and details that an automated tool may miss.

## Example: when an AI rewrite goes too far

Imagine you built a to-do list application as a university project using React and Firebase.

Your original description:

"Built a to-do app using React and Firebase with user authentication and task management."

An inaccurate AI rewrite might say:

"Engineered a highly scalable productivity platform serving over 500 users, improving task management efficiency by 35%."

The problem is that the rewrite introduces scalability, user numbers, and performance improvements that you never provided.

A more accurate improvement would be:

"Developed a to-do application using React and Firebase, implementing user authentication and task management with Firestore."

This version is clearer and more specific without inventing achievements.

If you have additional verified details, such as the authentication method or features you implemented, include them to make the description more informative.

## What a good AI-assisted resume still needs from you

AI can improve how your experience is presented, but it cannot replace the experience itself.

A strong resume still needs:

- Accurate descriptions of your work and projects.
- Skills you can demonstrate or explain.
- Clear organization and readable formatting.
- Relevant information for the position.
- Your own judgment about which suggestions to accept.

No AI tool can guarantee an interview or job offer. Hiring decisions depend on many factors beyond a resume.

## How RezLens Fits In

RezLens is a resume analysis tool that uses AI to provide feedback on uploaded PDF resumes. It evaluates several aspects of a resume and returns an overall score out of 100, along with individual scores and suggestions.

The analysis covers five areas:

- **ATS compatibility:** Reviews aspects of the resume that may affect how applicant tracking systems process it.
- **Tone and style:** Evaluates writing style, clarity, and professional language.
- **Content:** Reviews the information and descriptions included in the resume.
- **Structure:** Evaluates how the resume is organized.
- **Skills:** Reviews the skills presented in relation to the career context and any job information provided.

You can optionally provide a target job title and job description to give the AI additional context for its analysis.

Keep in mind that the overall score is an AI-generated assessment by RezLens. It is not an official score from an employer's applicant tracking system, and it cannot predict whether an employer will shortlist or hire you.

Your resume is processed by an AI provider to generate feedback. RezLens stores uploaded resumes in Supabase, and you can delete them from your account. Review the [RezLens Privacy Policy](https://rezlens.app/privacy-policy) to understand how your information is handled and how third-party AI providers process submitted data.

The purpose of RezLens is to help you identify areas for improvement. Use its suggestions as guidance, verify that every recommendation accurately represents your experience, and make the final decisions yourself.

## Quick checklist before using an AI resume tool

- [ ] Check the tool's privacy policy before uploading your resume.
- [ ] Provide accurate information about your experience.
- [ ] Review every suggested change.
- [ ] Remove invented achievements and unsupported numbers.
- [ ] Use relevant keywords naturally.
- [ ] Keep the resume readable and easy to navigate.
- [ ] Ask a human reviewer for feedback.

AI can be a useful assistant during resume preparation, but it should not make your career decisions for you. Use it to improve your writing, question its recommendations, and make sure the final resume genuinely represents you.`,
  
};
