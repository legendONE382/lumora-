import type { VideoCategory } from "@/types";

export interface CategoryExample {
  title: string;
  brief: string;
  outcome: string;
}

export interface CategorySection {
  title: string;
  body: string;
  points: string[];
}

export interface CategoryFaq {
  question: string;
  answer: string;
}

export interface CategoryPageData {
  slug: string;
  navLabel: string;
  eyebrow: string;
  metaTitle: string;
  description: string;
  headline: string[];
  intro: string;
  contentType: VideoCategory;
  audience: string;
  examples: CategoryExample[];
  sections: CategorySection[];
  faqs: CategoryFaq[];
  disclosure: string;
  related: Array<{ href: string; label: string; description: string }>;
}

export const CATEGORY_PAGES: Record<string, CategoryPageData> = {
  "educational-videos": {
    slug: "/educational-videos",
    navLabel: "Explainers",
    eyebrow: "Educational explainers",
    metaTitle: "Educational Video Maker for Short Explainers",
    description:
      "Turn a topic, article or lesson into a short narrated explainer. Lumora plans the explanation, sources stock footage, creates narration, captions and music, and assembles a vertical film.",
    headline: ["Explain it clearly.", "Make it land."],
    intro:
      "Lumora is an AI director for short educational videos. Give it a topic, an article or a lesson, and it plans the explanation, selects relevant stock footage, writes narration and assembles captions and music into a finished vertical film.",
    contentType: "educational",
    audience:
      "Teachers, course creators, science communicators, museums and teams who need to make a subject clear without building a timeline.",
    examples: [
      {
        title: "Why leaves change colour",
        brief: "Explain the pigment change to a general audience in 30 seconds.",
        outcome: "A hook, a three-step mechanism and a memorable takeaway.",
      },
      {
        title: "How a bill becomes law",
        brief: "A classroom explainer that follows a bill through each stage.",
        outcome: "A clear sequence with one idea per scene and on-screen labels.",
      },
      {
        title: "What compound interest actually does",
        brief: "A beginner-friendly finance explainer built around one example.",
        outcome: "A concrete example, a visual metaphor and a closing summary.",
      },
    ],
    sections: [
      {
        title: "Structured like a lesson",
        body: "The plan starts with what the viewer needs to understand, then builds a short spine: hook, context, explanation, example, takeaway. Scenes are written to be spoken, not read.",
        points: ["One idea per scene", "15–60 second runtimes", "Narration written for listening"],
      },
      {
        title: "Visuals that support the explanation",
        body: "Lumora searches Pexels for stock video and photography that matches each scene, then falls back to motion graphics when the library has no strong match. It does not pretend stock footage is original reporting.",
        points: ["Relevant stock footage", "Motion-graphic fallbacks", "Vertical framing by default"],
      },
      {
        title: "Built for sound-off viewing",
        body: "Captions are burned into the frame, the music bed is ducked under the voice, and the final cut is exported as a 1080 × 1920 MP4 ready for short-form feeds.",
        points: ["Burned-in captions", "Local Piper narration", "One finished MP4"],
      },
    ],
    faqs: [
      {
        question: "Can I turn my own article or script into an explainer?",
        answer:
          "Yes. Paste the text or provide a source URL. Lumora uses that material to plan the video. You keep responsibility for the accuracy of the source and should review the final narration.",
      },
      {
        question: "Does Lumora fact-check the topic?",
        answer:
          "No. Lumora works from the material you provide and selects stock footage. It does not independently verify claims, so check the script and narration before publishing.",
      },
      {
        question: "How long can an educational video be?",
        answer:
          "The creation form supports 15 to 60 second runtimes. Short explainers work best when they teach one idea and leave related detail for another video.",
      },
      {
        question: "What does the finished file look like?",
        answer:
          "A 1080 × 1920 vertical MP4 with narration, burned-in captions, music and selected visual footage. You can download it from the project page.",
      },
    ],
    disclosure:
      "Lumora uses stock footage and synthetic narration. It does not film original events or verify every factual claim. Review the script before publishing.",
    related: [
      {
        href: "/documentary-shorts",
        label: "Documentary shorts",
        description: "For real-world stories with context and observation.",
      },
      {
        href: "/psychology-videos",
        label: "Psychology videos",
        description: "For behaviour, emotion and human-growth topics.",
      },
    ],
  },
  "documentary-shorts": {
    slug: "/documentary-shorts",
    navLabel: "Documentaries",
    eyebrow: "Mini-documentaries",
    metaTitle: "Documentary Shorts for Real-World Stories",
    description:
      "Turn a reported story, place or community into a short documentary-style video. Lumora structures context, sources stock footage, narrates the story and assembles captions and music.",
    headline: ["Real stories,", "short cuts."],
    intro:
      "Lumora turns a reported article, a place, a community or a moment into a short documentary-style video. It shapes the context, selects stock footage, writes observational narration, and assembles captions and music into a finished vertical film.",
    contentType: "documentary",
    audience:
      "Independent journalists, nonfiction creators, community organisations and educators who have a real-world story to tell in a short format.",
    examples: [
      {
        title: "A market before sunrise",
        brief: "A place portrait built from the routines that start a city day.",
        outcome: "An observational opening, three human details and a quiet close.",
      },
      {
        title: "The last shift at a local factory",
        brief: "A reported story about work, change and a town's identity.",
        outcome: "Context, a turning point and a question worth carrying away.",
      },
      {
        title: "How a neighbourhood rebuilt after a flood",
        brief: "A community story of recovery told through small decisions.",
        outcome: "A clear timeline, a human scale and a measured conclusion.",
      },
    ],
    sections: [
      {
        title: "A story spine, not a clip reel",
        body: "The plan looks for the context a viewer needs, the moment that changes the story, and the detail that makes it land. Every scene has a job in the arc.",
        points: ["Context before conclusion", "A visible turning point", "Room for reflection"],
      },
      {
        title: "Stock footage, used honestly",
        body: "Lumora sources Pexels footage to illustrate the story. It does not film the people or events in your source and does not present stock as documentary evidence. Use it for atmosphere and explanation, not as proof.",
        points: ["Licensed stock footage", "Clear attribution records", "No fabricated footage"],
      },
      {
        title: "A short format with room for context",
        body: "The result is a concise vertical film with narration and captions. It is a starting point for a story, not a substitute for reporting, editorial review or fact-checking.",
        points: ["15–60 second cuts", "Narrated and captioned", "Ready for review"],
      },
    ],
    faqs: [
      {
        question: "Does Lumora film original documentary footage?",
        answer:
          "No. Lumora selects stock footage from Pexels and uses the source material you provide. It does not send a crew or film events. Treat the footage as illustration, not evidence.",
      },
      {
        question: "Can it verify the facts in my story?",
        answer:
          "No. It structures and narrates the material you provide. Independent fact-checking and editorial responsibility remain with you.",
      },
      {
        question: "Can I use my own reporting or interview transcript?",
        answer:
          "Yes. Paste the reporting or transcript into the brief or provide a source URL. The plan will work from that material, and you can review the narration before publishing.",
      },
      {
        question: "Is this a replacement for a documentary editor?",
        answer:
          "No. It is a short-form assembly tool for a first cut. Complex stories still need editorial judgement, original reporting and review.",
      },
    ],
    disclosure:
      "Lumora does not film real events or independently verify documentary facts. It uses source material plus stock footage. Review every claim before publishing.",
    related: [
      {
        href: "/educational-videos",
        label: "Educational explainers",
        description: "For clear explanations of a subject or process.",
      },
      {
        href: "/psychology-videos",
        label: "Psychology videos",
        description: "For stories about behaviour, emotion and growth.",
      },
    ],
  },
  "psychology-videos": {
    slug: "/psychology-videos",
    navLabel: "Psychology",
    eyebrow: "Psychology & human behaviour",
    metaTitle: "Psychology Videos About Behaviour and Human Growth",
    description:
      "Turn a psychology topic or article into a short narrated video essay. Lumora plans the story, sources stock footage, creates narration and assembles captions and music.",
    headline: ["Make behaviour", "make sense."],
    intro:
      "Lumora turns a psychology topic or article into a short narrated video essay about how people think, feel and behave. It plans the narrative, selects stock footage, writes narration, and assembles captions and music into a finished vertical film.",
    contentType: "psychological",
    audience:
      "Psychology communicators, coaches, educators, counsellors and personal-growth creators who want to explain an idea without overclaiming.",
    examples: [
      {
        title: "Why we procrastinate",
        brief: "Explain the gap between intention and action in 30 seconds.",
        outcome: "A relatable opening, one mechanism and a practical reframe.",
      },
      {
        title: "The spotlight effect",
        brief: "Show how people overestimate how much others notice them.",
        outcome: "A concrete scene, the concept and a closing question.",
      },
      {
        title: "What makes a habit stick",
        brief: "A self-improvement video about cues, friction and repetition.",
        outcome: "A simple progression from cue to routine to takeaway.",
      },
    ],
    sections: [
      {
        title: "From concept to narrative",
        body: "A good psychology short needs a moment the viewer recognises, then an explanation that earns the insight. Lumora builds that progression instead of stacking quotes over b-roll.",
        points: ["Relatable opening", "One clear mechanism", "A useful takeaway"],
      },
      {
        title: "Visual metaphor, not diagnosis",
        body: "Stock footage and motion graphics carry the idea. The narration is written to inform and reflect, not to diagnose a viewer or replace professional support.",
        points: ["Illustrative visuals", "Reflective narration", "No clinical claims"],
      },
      {
        title: "Responsible framing",
        body: "Psychology content needs care. Lumora works from the source you provide and keeps the language explanatory. You decide whether the final cut is accurate and appropriate for your audience.",
        points: ["Source-led scripts", "Review before publishing", "Educational framing"],
      },
    ],
    faqs: [
      {
        question: "Is Lumora a therapist or a source of clinical advice?",
        answer:
          "No. Lumora is an educational video production tool. It does not provide therapy, diagnosis or clinical advice. Use responsible sources and review the script with a qualified professional when appropriate.",
      },
      {
        question: "Can I make self-improvement and personal-growth videos?",
        answer:
          "Yes. Choose the psychology or motivational format and describe the topic. Lumora will build a short narrative with an opening, explanation, reflection and takeaway.",
      },
      {
        question: "Does it cite research papers?",
        answer:
          "It can work from an article, paper summary or script you provide, but it does not independently retrieve or verify citations. Add your sources and check every claim before publishing.",
      },
      {
        question: "What runtimes work best for psychology shorts?",
        answer:
          "Fifteen to sixty seconds is the supported range. One concept per film is usually clearer than compressing several ideas into a single short.",
      },
    ],
    disclosure:
      "Lumora creates educational video essays, not therapy or clinical advice. It does not independently verify sources or diagnose viewers.",
    related: [
      {
        href: "/educational-videos",
        label: "Educational explainers",
        description: "For teaching a concept with a clear explanation.",
      },
      {
        href: "/documentary-shorts",
        label: "Documentary shorts",
        description: "For real-world stories and reported context.",
      },
    ],
  },
};

export const CATEGORY_PAGE_LIST = Object.values(CATEGORY_PAGES);
