import { NextResponse } from "next/server";

interface GradeRequestBody {
  sourceText?: string;
  userTranslation?: string;
  direction?: "en-to-vi" | "vi-to-en";
  targetWord?: string;
  apiKey?: string;
}

interface GradeResponsePayload {
  isPass: boolean;
  score: number;
  feedbackVi: string;
  naturalSuggestion: string;
}

export async function POST(request: Request) {
  let body: GradeRequestBody;
  try {
    body = (await request.json()) as GradeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 }
    );
  }

  const sourceText = body.sourceText?.trim() ?? "";
  const userTranslation = body.userTranslation?.trim() ?? "";
  const direction = body.direction ?? "en-to-vi";
  const targetWord = body.targetWord?.trim() ?? "";

  if (!sourceText || !userTranslation || !targetWord) {
    return NextResponse.json(
      {
        error: "MISSING_FIELDS",
        message: "Thiếu câu gốc, bản dịch hoặc từ mục tiêu.",
      },
      { status: 400 }
    );
  }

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

  const directionDesc =
    direction === "en-to-vi"
      ? "Dịch từ tiếng Anh sang tiếng Việt"
      : `Dịch từ tiếng Việt sang tiếng Anh (bắt buộc sử dụng đúng từ/gốc từ "${targetWord}")`;

  const prompt = `Bạn là giáo viên tiếng Anh thân thiện của hệ sinh thái Thamie Mavis.
Hãy chấm bản dịch câu ngắn sau đây:
- Hướng dịch: ${directionDesc}
- Từ mục tiêu: "${targetWord}"
- Câu gốc: "${sourceText}"
- Bản dịch của học viên: "${userTranslation}"

Yêu cầu chấm điểm:
1. Đánh giá độ chính xác về nghĩa và ngữ pháp cơ bản.
2. Nếu hướng dịch là Việt -> Anh, kiểm tra xem học viên có dùng từ "${targetWord}" (hoặc biến thể phù hợp) đúng ngữ cảnh không.
3. Cho điểm từ 0 đến 100. Điểm >= 70 thì isPass = true, ngược lại isPass = false.
4. Viết feedbackVi ngắn gọn, khích lệ bằng tiếng Việt (1-2 câu).
5. Viết naturalSuggestion là một câu dịch tự nhiên nhất (bằng tiếng Việt nếu là Anh->Việt, bằng tiếng Anh nếu là Việt->Anh).

Trả về DUY NHẤT JSON hợp lệ theo schema:
{
  "isPass": boolean,
  "score": number,
  "feedbackVi": string,
  "naturalSuggestion": string
}`;

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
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
          message: "Gemini không trả về kết quả chấm điểm.",
        },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<GradeResponsePayload>;

    const result: GradeResponsePayload = {
      isPass: Boolean(parsed.isPass),
      score:
        typeof parsed.score === "number"
          ? Math.max(0, Math.min(100, Math.round(parsed.score)))
          : parsed.isPass
          ? 85
          : 50,
      feedbackVi:
        typeof parsed.feedbackVi === "string" && parsed.feedbackVi.trim()
          ? parsed.feedbackVi.trim()
          : parsed.isPass
          ? "Bản dịch chính xác và tự nhiên!"
          : "Bản dịch chưa sát nghĩa lắm, bạn thử chỉnh lại nhé.",
      naturalSuggestion:
        typeof parsed.naturalSuggestion === "string"
          ? parsed.naturalSuggestion.trim()
          : "",
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        error: "SERVER_ERROR",
        message: "Không thể kết nối tới Gemini API. Vui lòng thử lại.",
      },
      { status: 500 }
    );
  }
}
