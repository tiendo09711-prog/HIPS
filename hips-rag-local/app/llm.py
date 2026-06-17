import requests
import re

from app.config import OLLAMA_MODEL, OLLAMA_URL
from app.utils import normalize_text, strip_accents


SOCIAL_REPLIES = {
    "xin chào": "Chào bạn, mình là Trợ lý HIPS. Bạn muốn hỏi về quy trình khám, giấy tờ cần mang, BHYT, đặt lịch hay tra cứu thuốc?",
    "xin chao": "Chào bạn, mình là Trợ lý HIPS. Bạn muốn hỏi về quy trình khám, giấy tờ cần mang, BHYT, đặt lịch hay tra cứu thuốc?",
    "chào": "Chào bạn, mình là Trợ lý HIPS. Bạn cần mình hỗ trợ thông tin gì?",
    "chao": "Chào bạn, mình là Trợ lý HIPS. Bạn cần mình hỗ trợ thông tin gì?",
    "cảm ơn": "Rất vui được hỗ trợ bạn. Bạn cần hỏi thêm thông tin nào về HIPS không?",
    "cam on": "Rất vui được hỗ trợ bạn. Bạn cần hỏi thêm thông tin nào về HIPS không?",
}

DANGER_SIGNS = [
    "đau ngực dữ dội",
    "dau nguc du doi",
    "kho tho",
    "khó thở",
    "ngất",
    "co giật",
    "chảy máu nhiều",
    "chay mau nhieu",
]


def quick_social_reply(question: str) -> str | None:
    q = normalize_text(question)
    q_no_accent = strip_accents(q)
    combined = f"{q} {q_no_accent}"
    if any(sign in combined for sign in DANGER_SIGNS):
        return (
            "Nếu bạn đang có dấu hiệu nguy hiểm như đau ngực dữ dội, khó thở, ngất, co giật "
            "hoặc chảy máu nhiều, bạn nên đến khoa Cấp cứu ngay hoặc gọi hotline/cấp cứu tại địa phương. "
            "Chatbot không thay thế bác sĩ trong tình huống khẩn cấp."
        )
    if q in SOCIAL_REPLIES:
        return SOCIAL_REPLIES[q]
    if q_no_accent in SOCIAL_REPLIES:
        return SOCIAL_REPLIES[q_no_accent]
    if q.startswith("tôi tên ") or q.startswith("toi ten ") or q.startswith("mình tên "):
        name = question.split()[-1].strip(".,!")
        return f"Rất vui được hỗ trợ bạn, {name}. Bạn muốn hỏi về quy trình khám, giấy tờ cần mang hay đặt lịch?"
    return None


def build_prompt(question: str, contexts: list[dict]) -> str:
    context_text = "\n\n---\n\n".join(
        f"Nguồn: {item['metadata'].get('source', 'unknown')}\n{item['text']}"
        for item in contexts
    )

    return f"""
Bạn là Trợ lý HIPS, chatbot hỗ trợ người dân và bệnh nhân của bệnh viện.

Chỉ trả lời dựa trên CONTEXT bên dưới. Không tự bịa thông tin, không tự thêm chức năng, bác sĩ, khoa phòng, giá thuốc hoặc quy định nếu CONTEXT không nói.

Nguyên tắc:
- Trả lời bằng tiếng Việt, thân thiện, ngắn gọn.
- Nếu hướng dẫn thao tác, trình bày theo từng bước.
- Nếu câu hỏi liên quan tới thuốc, ưu tiên đúng mẫu: Tên thuốc, Mã thuốc, Thành phần, Giá bán, Giá nhập, Số lượng tồn, Hướng dẫn sử dụng, Danh mục.
- Nếu câu hỏi chung chung nhưng có chủ đề rõ như quy trình khám, BHYT, giờ làm việc, giấy tờ cần mang, hãy trả lời tổng quát trước.
- Không đưa chẩn đoán y khoa chắc chắn. Nếu có dấu hiệu nguy hiểm như đau ngực dữ dội, khó thở, ngất, co giật, chảy máu nhiều, hãy khuyên người dùng đến cấp cứu ngay.
- Nếu CONTEXT không đủ chắc, nói: "Mình chưa thấy thông tin đủ chắc trong dữ liệu HIPS đã nạp, nên chưa dám trả lời khẳng định."

CONTEXT:
{context_text}

CÂU HỎI:
{question}

TRẢ LỜI:
""".strip()


def answer_from_context(question: str, contexts: list[dict]) -> str | None:
    if not contexts:
        return None

    q = normalize_text(question)

    for item in contexts:
        text = item.get("text", "").strip()
        metadata = item.get("metadata", {})

        if not text:
            continue

        if metadata.get("doc_type") == "medicine" and (
            item.get("exact_match") or "thuốc" in q or re.search(r"\bhips-\d{4}\b", q)
        ):
            return format_medicine_answer(text)

        if "Trả lời:" in text:
            answer = text.split("Trả lời:", 1)[1].strip()
            if answer:
                return compact_answer(answer)

        lines = [line.strip() for line in text.splitlines() if line.strip()]
        if not lines:
            continue

        first_line = normalize_text(lines[0])
        direct_heading = any(
            key in first_line
            for key in [
                "xem đơn thuốc",
                "xem kết quả xét nghiệm",
                "xem hồ sơ khám",
                "thanh toán",
                "quên mật khẩu",
                "đăng ký tài khoản",
                "các chức năng chính",
                "nội quy",
            ]
        )

        if direct_heading and len(lines) > 1:
            return compact_answer("\n".join(lines[1:]))

    return None


def has_useful_context(question: str, contexts: list[dict]) -> bool:
    if not contexts:
        return False

    q_norm = normalize_text(question)
    q_no_accent = strip_accents(q_norm)
    text_norm = normalize_text("\n".join(item.get("text", "") for item in contexts[:2]))
    text_no_accent = strip_accents(text_norm)
    medicine_codes = set(re.findall(r"\bhips-\d{4}\b", q_norm))

    for item in contexts[:2]:
        metadata = item.get("metadata", {})
        medicine_name = normalize_text(metadata.get("medicine_name", ""))
        medicine_code = normalize_text(metadata.get("medicine_code", ""))
        if metadata.get("doc_type") == "medicine" and (
            item.get("exact_match")
            or (medicine_codes and medicine_code in medicine_codes)
            or (medicine_name and len(medicine_name) >= 4 and medicine_name in q_norm)
        ):
            return True

    intent_terms = [
        "bệnh viện",
        "benh vien",
        "tên",
        "ten",
        "địa chỉ",
        "dia chi",
        "số điện thoại",
        "so dien thoai",
        "hotline",
        "đặt lịch",
        "dat lich",
        "đổi lịch",
        "doi lich",
        "đơn thuốc",
        "don thuoc",
        "xét nghiệm",
        "xet nghiem",
        "thanh toán",
        "thanh toan",
        "bhyt",
        "bảo hiểm",
        "bao hiem",
        "giấy tờ",
        "giay to",
        "giờ",
        "gio",
        "khoa",
        "bác sĩ",
        "bac si",
        "quy trình",
        "quy trinh",
        "khám",
        "kham",
        "hồ sơ",
        "ho so",
        "bệnh án",
        "benh an",
        "thuốc",
        "thuoc",
        "giá",
        "gia",
        "phí",
        "phi",
        "tạm ứng",
        "tam ung",
    ]
    question_terms = [term for term in intent_terms if term in q_norm or term in q_no_accent]
    if not question_terms:
        return False

    return any(term in text_norm or term in text_no_accent for term in question_terms)


def fallback_answer() -> str:
    return (
        "Mình chưa thấy thông tin đủ chắc trong dữ liệu HIPS đã nạp, nên chưa dám trả lời khẳng định. "
        "Bạn có thể hỏi cụ thể hơn một chút, hoặc liên hệ quầy hỗ trợ để được xác nhận."
    )


def compact_answer(answer: str) -> str:
    answer = answer.strip()
    if not answer:
        return ""

    lines = [line.rstrip() for line in answer.splitlines()]
    compact_lines = []
    for line in lines:
        if line:
            compact_lines.append(line)
        if len(compact_lines) >= 8:
            break

    return "\n".join(compact_lines).strip()


def format_medicine_answer(text: str) -> str:
    fields = {}
    for line in text.splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        fields[normalize_text(key)] = value.strip()

    order = [
        ("tên thuốc", "Tên thuốc"),
        ("mã thuốc", "Mã thuốc"),
        ("thành phần", "Thành phần"),
        ("giá bán", "Giá bán"),
        ("giá nhập", "Giá nhập"),
        ("số lượng tồn", "Số lượng tồn"),
        ("hướng dẫn sử dụng", "Hướng dẫn sử dụng"),
        ("danh mục", "Danh mục"),
    ]

    lines = []
    for key, label in order:
        value = fields.get(key)
        if value:
            lines.append(f"{label}: {value}")

    return "\n".join(lines) if lines else compact_answer(text)


def ask_ollama(question: str, contexts: list[dict]) -> str:
    if not has_useful_context(question, contexts):
        return fallback_answer()

    direct_answer = answer_from_context(question, contexts)
    if direct_answer:
        return direct_answer

    prompt = build_prompt(question, contexts)

    response = requests.post(
        OLLAMA_URL,
        json={
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": 0.15,
                "num_predict": 180,
                "top_p": 0.85,
            },
            "keep_alive": "5m",
        },
        timeout=180,
    )
    response.raise_for_status()
    data = response.json()
    answer = data.get("response", "").strip()
    return answer or fallback_answer()
