import re

from app.retrieval import hybrid_search


QUESTIONS_FILE = r"..\hips_chatbot_dify_bundle\09_BO_CAU_HOI_TEST_CHATBOT.md"


def load_questions():
    questions = []
    with open(QUESTIONS_FILE, "r", encoding="utf-8") as file:
        for line in file:
            match = re.match(r"\s*\d+\.\s+(.+?)\s*$", line)
            if match:
                questions.append(match.group(1))
    return questions


def main():
    questions = load_questions()
    print(f"Loaded {len(questions)} questions")

    for index, question in enumerate(questions, start=1):
        contexts = hybrid_search(question)
        top = contexts[0] if contexts else None
        source = top["metadata"].get("source") if top else "NO_CONTEXT"
        score = top.get("final_score", top.get("hybrid_score", 0.0)) if top else 0.0
        preview = top["text"].replace("\n", " ")[:110] if top else ""
        print(f"{index:02d}. {question}")
        print(f"    top={source} score={score:.3f} text={preview}")


if __name__ == "__main__":
    main()

