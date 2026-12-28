from src.modules.rag.api import _has_valid_citations


def test_accepts_valid_citation_numbers() -> None:
    assert _has_valid_citations(
        "Input tax credit is blocked in this case [1].",
        evidence_count=2,
    )


def test_accepts_multiple_valid_citations() -> None:
    assert _has_valid_citations(
        "The provision is supported by [1] and [2].",
        evidence_count=2,
    )


def test_rejects_citation_outside_evidence_range() -> None:
    assert not _has_valid_citations(
        "This is permitted under the law [3].",
        evidence_count=2,
    )


def test_rejects_answer_without_citations() -> None:
    assert not _has_valid_citations(
        "Input tax credit is blocked.",
        evidence_count=2,
    )


def test_rejects_empty_answer() -> None:
    assert not _has_valid_citations("", evidence_count=2)