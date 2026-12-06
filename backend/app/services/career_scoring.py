import re
import unicodedata
from dataclasses import dataclass

from backend.app.models.recommendation import (
    CareerDomain,
    CareerRecommendationRequest,
    CareerScoreBreakdown,
    CareerScoreWeights,
)
from backend.app.services.career_catalog import (
    CAREER_CATALOG,
    CAREER_PROFILES_BY_DOMAIN,
    CareerProfile,
)

_ALIASES = {
    "ai": "artificial intelligence",
    "c sharp": "csharp",
    "c plus plus": "cpp",
    "js": "javascript",
    "ml": "machine learning",
    "postgres": "postgresql",
    "ts": "typescript",
    "ui": "user interface",
    "ux": "user experience",
}


@dataclass(frozen=True)
class ScoredCareer:
    profile: CareerProfile
    score: float
    breakdown: CareerScoreBreakdown
    matching_skills: tuple[str, ...]
    missing_skills: tuple[str, ...]


def _normalize(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).casefold()
    normalized = normalized.replace("c++", "c plus plus").replace("c#", "c sharp")
    normalized = normalized.replace("node.js", "nodejs").replace("ci/cd", "ci cd")
    tokens = re.findall(r"[a-z0-9]+", normalized)
    phrase = " ".join(tokens)
    return _ALIASES.get(phrase, phrase)


def _contains_phrase(text_tokens: list[str], phrase: str) -> bool:
    phrase_tokens = _normalize(phrase).split()
    if not phrase_tokens or len(phrase_tokens) > len(text_tokens):
        return False
    return any(
        text_tokens[index:index + len(phrase_tokens)] == phrase_tokens
        for index in range(len(text_tokens) - len(phrase_tokens) + 1)
    )


def _text_match_score(user_texts: list[str], candidate_terms: tuple[str, ...]) -> int:
    tokens = _normalize(" ".join(user_texts)).split()
    if not tokens or not candidate_terms:
        return 0

    matched = 0
    for term in candidate_terms:
        term_tokens = _normalize(term).split()
        if _contains_phrase(tokens, term):
            matched += 1
            continue
        overlap = len(set(tokens) & set(term_tokens))
        if overlap and overlap / len(set(term_tokens)) >= 0.5:
            matched += 1

    denominator = min(3, len(candidate_terms))
    return min(100, round(100 * matched / denominator))


def _education_match_score(profile: CareerProfile, degree: str, department: str) -> int:
    education_tokens = _normalize(f"{degree} {department}").split()
    if any(_contains_phrase(education_tokens, term) for term in profile.education_terms):
        return 100
    if any(
        _contains_phrase(education_tokens, term)
        for term in profile.transferable_education_terms
    ):
        return 70
    return 0


def _skill_match(profile: CareerProfile, user_skills: list[str]) -> tuple[int, tuple[str, ...], tuple[str, ...]]:
    skill_tokens = [_normalize(skill).split() for skill in user_skills]
    matching = tuple(
        skill
        for skill in profile.core_skills
        if any(_contains_phrase(tokens, skill) for tokens in skill_tokens)
    )
    missing = tuple(skill for skill in profile.core_skills if skill not in matching)
    score = round(100 * len(matching) / len(profile.core_skills))
    return score, matching, missing


def _interest_match_score(
    profile: CareerProfile,
    preferred_domains: list[CareerDomain],
    interests: list[str],
) -> int:
    text_score = _text_match_score(interests, profile.interest_terms)
    if not preferred_domains:
        return text_score

    if profile.domain in preferred_domains:
        domain_score = 100
    elif any(
        preferred in profile.related_domains
        or profile.domain in CAREER_PROFILES_BY_DOMAIN[preferred].related_domains
        for preferred in preferred_domains
    ):
        domain_score = 70
    else:
        domain_score = 0

    return round(domain_score * 0.75 + text_score * 0.25)


def _aptitude_match_score(
    profile: CareerProfile,
    request: CareerRecommendationRequest,
) -> int:
    if request.aptitude_assessment is None:
        return 50

    scores = {
        result.domain: result.score
        for result in request.aptitude_assessment.scores
    }
    if profile.domain in scores:
        return scores[profile.domain]
    related_scores = [
        scores[domain]
        for domain in profile.related_domains
        if domain in scores
    ]
    if related_scores:
        return round(sum(related_scores) / len(related_scores) * 0.75)
    return 50


def score_careers(
    request: CareerRecommendationRequest,
    weights: CareerScoreWeights,
) -> list[ScoredCareer]:
    user_skills = request.technical_skills + request.programming_languages
    scored: list[ScoredCareer] = []
    for profile in CAREER_CATALOG:
        skill_score, matching_skills, missing_skills = _skill_match(profile, user_skills)
        goals_score = _text_match_score(
            request.career_goals,
            (*profile.goal_terms, profile.title, profile.domain.value),
        )
        breakdown = CareerScoreBreakdown(
            interest_match=_interest_match_score(
                profile,
                request.preferred_domains,
                request.interests,
            ),
            technical_skill_match=skill_score,
            education_match=_education_match_score(
                profile,
                request.degree,
                request.department,
            ),
            career_goal_match=goals_score,
            aptitude_match=_aptitude_match_score(profile, request),
        )
        components = breakdown.model_dump()
        score = round(
            sum(
                components[component] * weight
                for component, weight in weights.model_dump().items()
            ),
            1,
        )
        scored.append(
            ScoredCareer(
                profile=profile,
                score=score,
                breakdown=breakdown,
                matching_skills=matching_skills,
                missing_skills=missing_skills,
            )
        )

    return sorted(scored, key=lambda item: (-item.score, item.profile.career_id))
