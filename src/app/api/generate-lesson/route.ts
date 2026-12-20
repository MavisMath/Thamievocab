import { NextResponse } from "next/server";
import type { WordUnit } from "@/data/vocabSeed";

interface GenerateRequestBody {
  topic?: string;
  existingWords?: string[];
  apiKey?: string;
}

interface RawGeneratedItem {
  word?: string;
  ipa?: string;
  meaning?: string;
  mavisTip?: {
    funnySound?: string;
    legoBreakdown?: string;
    story?: string;
  };
  contextSentence?: string;
  answer?: string;
  vietnameseTranslation?: string;
  reversePromptVi?: string;
}

export async function POST(request: Request) {
  let body: GenerateRequestBody;
  try {
    body = (await request.json()) as GenerateRequestBody;
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 }
    );
  }

  const topic = body.topic?.trim() || "Technology";
  const existingWords = Array.isArray(body.existingWords)
    ? body.existingWords.slice(0, 60)
    : [];

  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    request.headers.get("x-gemini-api-key")?.trim() ||
    body.apiKey?.trim() ||
    "";

  if (!apiKey) {
    return NextResponse.json(
      {
        error: "MISSING_API_KEY",
        message:
          "Chưa có GEMINI_API_KEY. Vui lòng mở Cài đặt (biểu tượng bánh răng trên Header) để nhập API Key của bạn.",
      },
      { status: 400 }
    );
  }

  const excludeClause =
    existingWords.length > 0
      ? `KHÔNG trùng với các từ đã có sau: ${existingWords.join(", ")}.`
      : "";

  const prompt = `Bạn là chuyên gia ngôn ngữ của hệ sinh thái Thamie Mavis.
Hãy tạo đúng 5 từ vựng tiếng Anh thuộc danh sách Oxford 3000 (có cấu tạo ghép từ rõ ràng càng tốt) theo chủ đề "${topic}".
${excludeClause}

Yêu cầu BẮT BUỘC cho mỗi từ:
1. "mavisTip.legoBreakdown": Phải tách cấu tạo gốc từ theo dạng Prefix + Root + Suffix (ví dụ: "re- (lại) + port (mang) + -er (người) = người đưa tin"). Nếu từ không có prefix/suffix rõ ràng thì tách theo gốc từ + hậu tố/tiền tố liên quan.
2. "mavisTip.funnySound": Chế một câu liên kết âm thanh tiếng Việt hài hước, hơi "bựa" nhưng cực kỳ dễ nhớ theo phong cách Mavis (ví dụ: "Đọc lái: ...").
3. "mavisTip.story": Một câu chuyện ngắn 1-2 câu gắn liền với âm thanh bựa đó và nghĩa của từ.
4. "contextSentence": Câu tiếng Anh ngắn tự nhiên chứa đúng 1 chỗ trống "_____" thay cho từ mục tiêu.
5. "answer": Từ mục tiêu viết thường (trùng với "word").
6. "vietnameseTranslation": Bản dịch tiếng Việt chuẩn của "contextSentence" (đã điền từ).
7. "reversePromptVi": Một câu tiếng Việt ngắn MỚI hoàn toàn để học viên luyện dịch ngược Việt -> Anh có dùng từ đó.

Trả về DUY NHẤT JSON hợp lệ theo dạng object:
{
  "items": [
    {
      "word": "string",
      "ipa": "/.../",
      "meaning": "nghĩa tiếng Việt ngắn gọn",
      "mavisTip": {
        "funnySound": "string",
        "legoBreakdown": "string",
        "story": "string"
      },
      "contextSentence": "string with _____",
      "answer": "string",
      "vietnameseTranslation": "string",
      "reversePromptVi": "string"
    }
  ]
}`;

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errorText = await geminiRes.text();
      return NextResponse.json(
        {
          error: "GEMINI_API_ERROR",
          message: `Gemini API trả về lỗi (${geminiRes.status}). Kiểm tra lại API Key hoặc thử lại sau.`,
          detail: errorText.slice(0, 300),
        },
        { status: geminiRes.status === 401 || geminiRes.status === 403 ? 401 : 502 }
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      geminiJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

    if (!rawText) {
      return NextResponse.json(
        {
          error: "EMPTY_RESPONSE",
          message: "Gemini không trả về dữ liệu bài học.",
        },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as { items?: RawGeneratedItem[] };
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

    if (rawItems.length === 0) {
      return NextResponse.json(
        {
          error: "INVALID_SCHEMA",
          message: "AI trả về danh sách từ trống. Vui lòng thử lại.",
        },
        { status: 502 }
      );
    }

    const stamp = Date.now();
    const items: WordUnit[] = rawItems.slice(0, 5).map((raw, idx) => {
      const word = (raw.word ?? `word${idx + 1}`).trim();
      const answer = (raw.answer ?? word).trim().toLowerCase();
      const slug = word.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "word";
      let contextSentence = (raw.contextSentence ?? "").trim();
      if (!contextSentence.includes("_____")) {
        contextSentence = `We often use the word _____ when talking about ${topic.toLowerCase()}.`;
      }

      return {
        id: `gen-${stamp}-${idx}-${slug}`,
        stage: "compounds",
        category: topic,
        word,
        ipa: raw.ipa?.trim() || "/.../",
        meaning: raw.meaning?.trim() || "từ vựng Oxford 3000",
        mavisTip: {
          funnySound:
            raw.mavisTip?.funnySound?.trim() ||
            `Đọc lái vui nhộn gắn với từ ${word}.`,
          legoBreakdown:
            raw.mavisTip?.legoBreakdown?.trim() ||
            `Gốc từ: ${word} (chủ đề ${topic})`,
          story:
            raw.mavisTip?.story?.trim() ||
            `Ghi nhớ từ ${word} qua ngữ cảnh ${topic}.`,
        },
        contextSentence,
        answer,
        vietnameseTranslation:
          raw.vietnameseTranslation?.trim() ||
          `Chúng ta thường dùng từ ${word} trong chủ đề ${topic}.`,
        reversePromptVi:
          raw.reversePromptVi?.trim() ||
          `Hãy đặt một câu với từ ${word} (${raw.meaning ?? ""}).`,
      };
    });

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      {
        error: "SERVER_ERROR",
        message: "Không thể kết nối tới Gemini API để tạo bài học.",
      },
      { status: 500 }
    );
  }
}
