import re

from backend.app.models.skill_gap import (
    ProficiencyLevel,
    SkillGapAnalysisResponse,
    SkillGapItem,
    SkillGapRequest,
    SkillPriority,
)
from backend.app.services.career_catalog import CAREER_PROFILES_BY_DOMAIN

_LEVEL_VALUE = {
    ProficiencyLevel.NOT_STARTED: 0,
    ProficiencyLevel.BEGINNER: 1,
    ProficiencyLevel.INTERMEDIATE: 2,
    ProficiencyLevel.ADVANCED: 3,
}
_LEVEL_HOURS = {
    ProficiencyLevel.BEGINNER: 12,
    ProficiencyLevel.INTERMEDIATE: 24,
    ProficiencyLevel.ADVANCED: 40,
}
_BEGINNER_SKILLS = {
    "Accessibility",
    "Attention to detail",
    "Bug reporting",
    "CSS",
    "Documentation",
    "Git",
    "HTML",
    "Programming fundamentals",
    "Problem solving",
    "Testing",
    "User research",
    "Wireframing",
}
_ADVANCED_SKILLS = {
    "Backup and recovery",
    "Data security",
    "Incident response",
    "Machine learning",
    "Model evaluation",
    "Network security",
    "Performance tuning",
    "Risk analysis",
    "Statistics",
}
_PRIORITY_WEIGHT = {
    SkillPriority.HIGH: 3,
    SkillPriority.MEDIUM: 2,
    SkillPriority.LOW: 1,
}
_TOKEN_PATTERN = re.compile(r"[a-z0-9]+")


def _normalize(value: str) -> str:
    return " ".join(_TOKEN_PATTERN.findall(value.casefold()))


def _contains_skill(text: str, skill: str) -> bool:
    text_tokens = _normalize(text).split()
    skill_tokens = _normalize(skill).split()
    return any(
        text_tokens[index:index + len(skill_tokens)] == skill_tokens
        for index in range(len(text_tokens) - len(skill_tokens) + 1)
    )


def _required_proficiency(skill: str) -> ProficiencyLevel:
    if skill in _BEGINNER_SKILLS:
        return ProficiencyLevel.BEGINNER
    if skill in _ADVANCED_SKILLS:
        return ProficiencyLevel.ADVANCED
    return ProficiencyLevel.INTERMEDIATE


def _remaining_hours(
    current: ProficiencyLevel,
    required: ProficiencyLevel,
) -> int:
    current_value = _LEVEL_VALUE[current]
    required_value = _LEVEL_VALUE[required]
    if current_value >= required_value:
        return 0
    target_hours = _LEVEL_HOURS[required]
    remaining_steps = required_value - current_value
    return round(target_hours * remaining_steps / required_value)


def analyze_skill_gap(request: SkillGapRequest) -> SkillGapAnalysisResponse:
    profile = CAREER_PROFILES_BY_DOMAIN[request.career_domain]
    matched_input_names: set[str] = set()
    results: list[SkillGapItem] = []
    weighted_match = 0
    total_weight = 0
    for index, required_skill in enumerate(profile.core_skills):
        matching_input = next(
            (
                item for item in request.current_skills
                if _contains_skill(item.skill, required_skill)
                or _normalize(item.skill) == _normalize(required_skill)
            ),
            None,
        )
        current_level = (
            matching_input.proficiency
            if matching_input is not None
            else ProficiencyLevel.NOT_STARTED
        )
        if matching_input is not None:
            matched_input_names.add(_normalize(matching_input.skill))
        required_level = _required_proficiency(required_skill)
        priority = (
            SkillPriority.HIGH if index < 2
            else SkillPriority.MEDIUM if index < 4
            else SkillPriority.LOW
        )
        weight = _PRIORITY_WEIGHT[priority]
        required_value = _LEVEL_VALUE[required_level]
        attained_value = min(_LEVEL_VALUE[current_level], required_value)
        match_percentage = round(attained_value / required_value * 100)
        weighted_match += match_percentage * weight
        total_weight += weight
        results.append(
            SkillGapItem(
                skill=required_skill,
                current_proficiency=current_level,
                required_proficiency=required_level,
                priority=priority,
                estimated_learning_hours=_remaining_hours(current_level, required_level),
                match_percentage=match_percentage,
            )
        )

    strong = [
        item for item in results
        if _LEVEL_VALUE[item.current_proficiency] >= _LEVEL_VALUE[item.required_proficiency]
    ]
    missing = [
        item for item in results
        if item.current_proficiency is ProficiencyLevel.NOT_STARTED
    ]
    unmatched = [
        item.skill
        for item in request.current_skills
        if _normalize(item.skill) not in matched_input_names
    ]
    recommended = sorted(
        (item for item in results if item.estimated_learning_hours > 0),
        key=lambda item: (
            -_PRIORITY_WEIGHT[item.priority],
            profile.core_skills.index(item.skill),
        ),
    )
    return SkillGapAnalysisResponse(
        career_domain=request.career_domain,
        career_path=profile.title,
        skill_match_percentage=round(weighted_match / total_weight),
        total_estimated_learning_hours=sum(
            item.estimated_learning_hours for item in results
        ),
        strong_skills=strong,
        missing_skills=missing,
        beginner_skills=[
            item for item in results
            if item.current_proficiency is ProficiencyLevel.BEGINNER
        ],
        intermediate_skills=[
            item for item in results
            if item.current_proficiency is ProficiencyLevel.INTERMEDIATE
        ],
        advanced_skills=[
            item for item in results
            if item.current_proficiency is ProficiencyLevel.ADVANCED
        ],
        required_skills=results,
        recommended_learning_order=[item.skill for item in recommended],
        unmatched_skills=unmatched,
    )
