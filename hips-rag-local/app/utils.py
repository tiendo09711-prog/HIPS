import re
import unicodedata
from typing import Iterable


def normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFC", text or "")
    text = text.lower().strip()
    text = re.sub(r"\s+", " ", text)
    return text


def strip_accents(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text or "")
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def tokenize(text: str) -> list[str]:
    normalized = normalize_text(text)
    no_accent = strip_accents(normalized)
    combined = f"{normalized} {no_accent}"
    return re.findall(r"[a-zA-Z0-9À-ỹĐđ%.-]+", combined)


def simple_chunk_markdown(text: str, max_chars: int = 1200, overlap: int = 150) -> list[str]:
    sections = re.split(r"\n(?=##+ )", text or "")
    chunks: list[str] = []

    for section in sections:
        section = section.strip()
        if not section:
            continue

        if len(section) <= max_chars:
            chunks.append(section)
            continue

        start = 0
        while start < len(section):
            end = min(start + max_chars, len(section))
            chunk = section[start:end].strip()
            if chunk:
                chunks.append(chunk)
            if end >= len(section):
                break
            start = max(0, end - overlap)

    return chunks


def dedupe_preserve_order(items: Iterable[str]) -> list[str]:
    seen = set()
    result = []
    for item in items:
        if item not in seen:
            result.append(item)
            seen.add(item)
    return result


def expand_question(question: str) -> list[str]:
    q = normalize_text(question)
    no_accent = strip_accents(q)
    variants = [q, no_accent]

    replacements = {
        "đi khám": "quy trình khám",
        "khám bệnh": "quy trình khám",
        "giấy tờ": "hồ sơ cần mang theo",
        "bảo hiểm": "bảo hiểm y tế bhyt",
        "bhyte": "bảo hiểm y tế bhyt",
        "xét nghiệm": "kết quả xét nghiệm labs",
        "kết quả máu": "kết quả xét nghiệm labs",
        "đơn thuốc": "prescriptions thuốc",
        "xem thuốc": "đơn thuốc prescriptions",
        "thuốc bác sĩ kê": "đơn thuốc prescriptions",
        "lịch hẹn": "appointments đặt lịch khám",
        "thanh toán": "payments viện phí",
        "quên mật khẩu": "forgot password đặt lại mật khẩu",
        "mật khẩu": "quên mật khẩu reset password phone identityNo password mới",
        "otp": "đăng ký tài khoản mã xác thực OTP",
        "đăng ký": "đăng ký tài khoản bệnh nhân họ tên số điện thoại email username mật khẩu OTP",
        "chức năng": "các chức năng chính patient portal profile appointments booking records labs prescriptions payments notifications",
        "patient portal": "các chức năng chính cổng bệnh nhân profile appointments booking records labs prescriptions payments notifications",
        "cổng bệnh nhân": "patient portal các chức năng chính profile appointments booking records labs prescriptions payments notifications",
        "bookingcode": "bookingCode mã lịch hẹn sau khi đặt lịch",
        "mã đặt lịch": "bookingCode mã lịch hẹn sau khi đặt lịch",
        "sốt": "gợi ý khoa phòng sơ bộ nội tổng quát hô hấp cấp cứu",
        "ho": "gợi ý khoa phòng sơ bộ nội tổng quát hô hấp cấp cứu",
        "nội tổng quát": "khoa Nội tổng quát vị trí tầng 2 khu A",
    }

    for key, value in replacements.items():
        if key in q:
            variants.append(f"{q} {value}")

    if re.search(r"\bhips-\d{4}\b", no_accent):
        variants.append(f"{q} mã thuốc tên thuốc giá bán thành phần")
    if "thuốc" in q or "thuoc" in no_accent:
        variants.append(f"{q} mã thuốc tên thuốc thành phần giá bán giá nhập số lượng tồn hướng dẫn sử dụng")

    return dedupe_preserve_order(variants)
