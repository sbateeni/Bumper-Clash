import { GoogleGenAI } from "@google/genai";
import { CommentaryRequest } from "../types";
import { GEMINI_MODEL } from "../constants";

let genAI: GoogleGenAI | null = null;

if (process.env.API_KEY) {
  genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });
}

export const generateCommentary = async (request: CommentaryRequest): Promise<string> => {
  if (!genAI) {
    return "أهلاً بك في حلبة الصدام! (الذكاء الاصطناعي غير مفعل)";
  }

  const promptContext = `
    أنت معلق رياضي حماسي جداً باللغة العربية في لعبة تصادم سيارات (Bumper Cars).
    الجمهور يصرخ والحماس في أشده.
    
    حالة اللعبة الحالية:
    - المستوى: ${request.stats.level} (${request.stats.difficulty})
    - النتيجة: ${request.stats.score}
    - عدد الإقصاءات: ${request.stats.eliminations}
    
    الحدث الذي حصل للتو: ${getEventDescription(request)}
    
    المطلوب: جملة واحدة قصيرة جداً (أقل من 15 كلمة) وحماسية جداً تناسب الحدث باللهجة العربية الممتعة.
    لا تستخدم هاشتاقات أو رموز غريبة. فقط نص.
  `;

  try {
    const response = await genAI.models.generateContent({
      model: GEMINI_MODEL,
      contents: promptContext,
      config: {
        maxOutputTokens: 50,
        temperature: 0.9,
        thinkingConfig: { thinkingBudget: 0 },
      }
    });

    return response.text?.trim() || "يا له من اصطدام!";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "";
  }
};

function getEventDescription(req: CommentaryRequest): string {
  switch (req.type) {
    case 'intro': return `بداية المرحلة ${req.stats.level} في صعوبة ${req.stats.difficulty}.`;
    case 'hit': return "اصطدام قوي بين اللاعب وخصم.";
    case 'elimination': return "اللاعب قام بتدمير سيارة خصم وإخراجها من الحلبة.";
    case 'game_over': return "انتهت اللعبة، اللاعب خسر وتحطمت سيارته.";
    case 'victory': return "اللاعب فاز بالمرحلة وانتقل للمرحلة التالية!";
    case 'powerup': return "اللاعب التقط قدرة خاصة (سلاح أو تجميد)!";
    case 'levelup': return "مرحلة جديدة وتحدي أصعب!";
    case 'idle': return "اللاعب يناور ويبحث عن ضحية.";
    default: return "حدث حماسي.";
  }
}