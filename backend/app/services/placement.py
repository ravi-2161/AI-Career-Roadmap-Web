import csv
import html
import io
import logging
from datetime import date, datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, status

from backend.app.core.authorization import Principal, Role, require_college_access
from backend.app.core.firebase import get_firestore_client
from backend.app.models.placement import (
    ApplicationStatusUpdate,
    CatalogueEntryCreate,
    CatalogueEntryUpdate,
    CollegeCreate,
    CollegeUpdate,
    DepartmentCreate,
    DepartmentUpdate,
    PlacementDriveCreate,
    PlacementDriveUpdate,
    ReportResponse,
    StudentDirectoryResponse,
    StudentSummary,
    StudentApplicationCreate,
    SystemSettingsUpdate,
    TrainingEnrollmentCreate,
    TrainingEnrollmentUpdate,
    TrainingProgramCreate,
    TrainingProgramUpdate,
)

logger = logging.getLogger(__name__)
_MAX_RECORDS = 1000
_REPORT_TYPES = {
    "readiness",
    "department_skills",
    "roadmap_completion",
    "career_interests",
    "applications",
    "training_progress",
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _data(snapshot: Any) -> dict[str, Any]:
    if not snapshot.exists:
        return {}
    return snapshot.to_dict() or {}


def _resolve_college(principal: Principal, requested: str | None = None) -> str | None:
    if principal.role is Role.PLACEMENT_OFFICER:
        require_college_access(principal, principal.college_id or "")
        if requested is not None and requested != principal.college_id:
            raise HTTPException(status_code=403, detail="You are not authorized to access this college.")
        return principal.college_id
    return requested


def _list_records(
    collection: str,
    *,
    college_id: str | None = None,
    limit: int = _MAX_RECORDS,
) -> list[tuple[str, dict[str, Any]]]:
    query = get_firestore_client().collection(collection)
    if college_id:
        query = query.where("collegeId", "==", college_id)
    return [
        (snapshot.id, snapshot.to_dict() or {})
        for snapshot in query.limit(limit).stream()
    ]


def _get_scoped_record(collection: str, record_id: str, principal: Principal) -> tuple[Any, dict[str, Any]]:
    reference = get_firestore_client().collection(collection).document(record_id)
    snapshot = reference.get()
    data = _data(snapshot)
    if not data:
        raise HTTPException(status_code=404, detail="Record not found.")
    college_id = data.get("collegeId")
    if not isinstance(college_id, str) or not college_id:
        raise HTTPException(status_code=404, detail="Record not found.")
    require_college_access(principal, college_id)
    return reference, data


def _audit(
    batch: Any,
    *,
    principal: Principal,
    action: str,
    target_id: str,
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
) -> None:
    audit_ref = get_firestore_client().collection("audit_logs").document()
    batch.create(
        audit_ref,
        {
            "actorUid": principal.uid,
            "action": action,
            "targetId": target_id,
            "before": before,
            "after": after,
            "createdAt": _now(),
        },
    )


def _parse_interest(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [item.strip() for item in value.replace(";", ",").split(",") if item.strip()]
    return []


def _as_int(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        return int(value) if value is not None and str(value).strip() else None
    except (TypeError, ValueError):
        return None


def _progress_percentage(record: dict[str, Any]) -> int | None:
    progress = record.get("progress")
    if isinstance(progress, dict):
        try:
            return max(0, min(100, int(progress.get("percentage"))))
        except (TypeError, ValueError):
            return None
    return None


def _latest_by_owner(records: list[tuple[str, dict[str, Any]]]) -> dict[str, tuple[str, dict[str, Any]]]:
    latest: dict[str, tuple[str, dict[str, Any]]] = {}
    for record_id, record in records:
        owner_uid = record.get("ownerUid")
        if not isinstance(owner_uid, str) or not owner_uid:
            continue
        current = latest.get(owner_uid)
        current_time = (
            current[1].get("updatedAt", current[1].get("generatedAt", current[1].get("createdAt")))
            if current is not None
            else None
        )
        new_time = record.get("updatedAt", record.get("generatedAt", record.get("createdAt")))
        if current is None or str(new_time or "") >= str(current_time or ""):
            latest[owner_uid] = (record_id, record)
    return latest


def _summarize_students(
    *,
    college_id: str | None,
    department_id: str | None = None,
    graduation_year: int | None = None,
    search: str | None = None,
    limit: int = _MAX_RECORDS,
) -> StudentDirectoryResponse:
    db = get_firestore_client()
    user_query = db.collection("users")
    if college_id:
        user_query = user_query.where("collegeId", "==", college_id)
    users = [
        (snapshot.id, snapshot.to_dict() or {})
        for snapshot in user_query.limit(_MAX_RECORDS + 1).stream()
        if (snapshot.to_dict() or {}).get("role") == Role.STUDENT.value
    ]
    truncated = len(users) > _MAX_RECORDS
    users = users[:_MAX_RECORDS]
    authorized_uids = {uid for uid, _ in users}

    profile_records: dict[str, dict[str, Any]] = {}
    user_by_uid = dict(users)
    for uid in authorized_uids:
        profile = _data(db.collection("student_profiles").document(uid).get())
        if (
            profile
            and profile.get("ownerUid") == uid
            and profile.get("collegeId") == user_by_uid[uid].get("collegeId")
        ):
            profile_records[uid] = profile

    roadmaps = _latest_by_owner(_list_records("roadmaps", college_id=college_id))
    recommendations = _latest_by_owner(_list_records("recommendations", college_id=college_id))
    resumes = _latest_by_owner(_list_records("resumes", college_id=college_id))
    interviews = _list_records("interviews", college_id=college_id)
    interview_scores: dict[str, list[int]] = {}
    for _, record in interviews:
        owner_uid = record.get("ownerUid")
        report = record.get("report")
        if owner_uid in authorized_uids and isinstance(report, dict):
            score = _as_int(report.get("overall_score"))
            if score is not None and 0 <= score <= 100:
                interview_scores.setdefault(owner_uid, []).append(score)

    items: list[StudentSummary] = []
    for uid, user in users:
        profile = profile_records.get(uid, {})
        department = profile.get("department") or profile.get("departmentName")
        grad_year = _as_int(profile.get("graduationYear"))
        if department_id and str(profile.get("departmentId") or department or "").casefold() != department_id.casefold():
            continue
        if graduation_year is not None and grad_year != graduation_year:
            continue

        recommendation = recommendations.get(uid, (None, {}))[1]
        career_matches = recommendation.get("recommendations", [])
        if not isinstance(career_matches, list):
            career_matches = []
        top_match = career_matches[0] if career_matches and isinstance(career_matches[0], dict) else {}
        missing_skills = top_match.get("missing_skills", [])
        if not isinstance(missing_skills, list):
            missing_skills = []
        matching = top_match.get("matching_skills", [])
        if not isinstance(matching, list):
            matching = []
        skill_total = len(matching) + len(missing_skills)
        skill_match = round(100 * len(matching) / skill_total) if skill_total else None
        roadmap = roadmaps.get(uid, (None, {}))[1]
        roadmap_progress = _progress_percentage(roadmap)
        resume_record = resumes.get(uid, (None, {}))[1]
        resume_analysis = resume_record.get("analysis")
        resume_status = "analyzed" if isinstance(resume_analysis, dict) else (
            "uploaded" if resume_record else "not_submitted"
        )
        scores = interview_scores.get(uid, [])
        interview_average = round(sum(scores) / len(scores)) if scores else None

        signals: list[tuple[int, float]] = []
        if skill_match is not None:
            signals.append((skill_match, 0.35))
        if roadmap_progress is not None:
            signals.append((roadmap_progress, 0.25))
        if interview_average is not None:
            signals.append((interview_average, 0.3))
        readiness = (
            round(sum(value * weight for value, weight in signals) / sum(weight for _, weight in signals))
            if len(signals) >= 2
            else None
        )
        interests = _parse_interest(profile.get("interests"))
        career_interests = [
            str(item.get("career_domain"))
            for item in career_matches
            if isinstance(item, dict) and item.get("career_domain")
        ]
        name = profile.get("fullName") or user.get("displayName") or "Student"
        item = StudentSummary(
            uid=uid,
            full_name=str(name),
            email=user.get("email"),
            department=str(department) if department else None,
            graduation_year=grad_year,
            degree=profile.get("degree"),
            interests=interests,
            career_interests=career_interests,
            missing_skills=[str(skill) for skill in missing_skills],
            skill_match_percentage=skill_match,
            roadmap_progress=roadmap_progress,
            resume_status=resume_status,
            interview_average=interview_average,
            readiness_score=readiness,
        )
        if search:
            needle = search.casefold()
            searchable = " ".join(
                [
                    item.full_name,
                    item.email or "",
                    item.department or "",
                    item.degree or "",
                    *item.interests,
                ]
            ).casefold()
            if needle not in searchable:
                continue
        items.append(item)

    items.sort(key=lambda student: (student.full_name.casefold(), student.uid))
    total = len(items)
    return StudentDirectoryResponse(items=items[:limit], total=total, truncated=truncated or total > limit)


def list_students(
    *,
    principal: Principal,
    department_id: str | None = None,
    graduation_year: int | None = None,
    search: str | None = None,
    limit: int = 200,
    college_id: str | None = None,
) -> StudentDirectoryResponse:
    college_id = _resolve_college(principal, college_id)
    return _summarize_students(
        college_id=college_id,
        department_id=department_id,
        graduation_year=graduation_year,
        search=search,
        limit=limit,
    )


def get_student_detail(*, principal: Principal, student_uid: str) -> StudentSummary:
    student = next(
        (
            item
            for item in list_students(principal=principal, limit=_MAX_RECORDS).items
            if item.uid == student_uid
        ),
        None,
    )
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found.")
    return student


def get_placement_dashboard(*, principal: Principal) -> dict[str, Any]:
    college_id = _resolve_college(principal)
    students = _summarize_students(college_id=college_id, limit=_MAX_RECORDS)
    drives = _list_records("placement_drives", college_id=college_id)
    applications = _list_records("applications", college_id=college_id)
    programs = _list_records("training_programs", college_id=college_id)
    scores = [item.readiness_score for item in students.items if item.readiness_score is not None]
    return {
        "college_id": college_id,
        "student_count": students.total,
        "students_with_readiness": len(scores),
        "average_readiness": round(sum(scores) / len(scores)) if scores else None,
        "active_drives": sum(1 for _, item in drives if item.get("status") == "published"),
        "application_count": len(applications),
        "active_training_programs": sum(1 for _, item in programs if item.get("status") == "published"),
        "recent_students": [item.model_dump() for item in students.items[:8]],
        "readiness_note": "A preparation indicator based only on available profile-derived signals; it is not an employment probability.",
    }


def list_departments(*, principal: Principal, college_id: str | None = None) -> list[dict[str, Any]]:
    resolved = _resolve_college(principal, college_id)
    records = _list_records("departments", college_id=resolved)
    return [{"department_id": record_id, **record} for record_id, record in records]


def save_department(
    *,
    principal: Principal,
    payload: DepartmentCreate,
    department_id: str | None = None,
) -> dict[str, Any]:
    college_id = _resolve_college(principal, payload.college_id)
    if not college_id:
        raise HTTPException(status_code=422, detail="college_id is required.")
    db = get_firestore_client()
    if not db.collection("colleges").document(college_id).get().exists:
        raise HTTPException(status_code=404, detail="College not found.")
    ref = db.collection("departments").document(department_id) if department_id else db.collection("departments").document()
    now = _now()
    body = {
        "name": payload.name,
        "code": payload.code,
        "collegeId": college_id,
        "status": payload.status,
        "updatedAt": now,
    }
    batch = db.batch()
    if department_id:
        current = ref.get()
        old = _data(current)
        if not old:
            raise HTTPException(status_code=404, detail="Department not found.")
        require_college_access(principal, old.get("collegeId", ""))
        body.pop("collegeId", None)
        batch.update(ref, body)
        _audit(batch, principal=principal, action="department.updated", target_id=department_id, before=old, after=body)
    else:
        body["createdAt"] = now
        batch.create(ref, body)
        _audit(batch, principal=principal, action="department.created", target_id=ref.id, after=body)
    batch.commit()
    return {"department_id": ref.id, **body}


def update_department(
    *, principal: Principal, department_id: str, payload: DepartmentUpdate
) -> dict[str, Any]:
    ref = get_firestore_client().collection("departments").document(department_id)
    old = _data(ref.get())
    if not old:
        raise HTTPException(status_code=404, detail="Department not found.")
    college_id = old.get("collegeId")
    if not college_id:
        raise HTTPException(status_code=404, detail="Department not found.")
    require_college_access(principal, college_id)
    changes = {key: value for key, value in payload.model_dump(exclude_unset=True).items()}
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one field to update.")
    changes = {
        {"name": "name", "code": "code", "status": "status"}[key]: value
        for key, value in changes.items()
    }
    changes["updatedAt"] = _now()
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action="department.updated", target_id=department_id, before=old, after=changes)
    batch.commit()
    return {"department_id": department_id, **old, **changes}


def list_training_programs(*, principal: Principal, college_id: str | None = None) -> list[dict[str, Any]]:
    resolved = _resolve_college(principal, college_id)
    return [
        {"program_id": record_id, **record}
        for record_id, record in _list_records("training_programs", college_id=resolved)
    ]


def create_training_program(*, principal: Principal, payload: TrainingProgramCreate, college_id: str | None = None) -> dict[str, Any]:
    resolved = _resolve_college(principal, college_id)
    if not resolved:
        raise HTTPException(status_code=422, detail="college_id is required.")
    db = get_firestore_client()
    if not db.collection("colleges").document(resolved).get().exists:
        raise HTTPException(status_code=404, detail="College not found.")
    for department_id in payload.department_ids:
        department = _data(db.collection("departments").document(department_id).get())
        if not department or department.get("collegeId") != resolved:
            raise HTTPException(status_code=422, detail="Every department must belong to the selected college.")
    program_id = str(uuid4())
    now = _now()
    record = {
        **payload.model_dump(mode="json"),
        "collegeId": resolved,
        "createdBy": principal.uid,
        "createdAt": now,
        "updatedAt": now,
    }
    ref = db.collection("training_programs").document(program_id)
    batch = db.batch()
    batch.create(ref, record)
    _audit(batch, principal=principal, action="training_program.created", target_id=program_id, after=record)
    batch.commit()
    return {"program_id": program_id, **record}


def update_training_program(
    *, principal: Principal, program_id: str, payload: TrainingProgramUpdate
) -> dict[str, Any]:
    ref, old = _get_scoped_record("training_programs", program_id, principal)
    changes = payload.model_dump(exclude_unset=True, exclude_none=True, mode="json")
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one field to update.")
    starts_on = changes.get("starts_on", old.get("starts_on"))
    ends_on = changes.get("ends_on", old.get("ends_on"))
    try:
        if starts_on and ends_on and date.fromisoformat(str(ends_on)[:10]) < date.fromisoformat(str(starts_on)[:10]):
            raise HTTPException(status_code=422, detail="ends_on must be on or after starts_on.")
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Training program dates are invalid.") from error
    if "department_ids" in changes:
        db = get_firestore_client()
        for department_id in changes["department_ids"]:
            department = _data(db.collection("departments").document(department_id).get())
            if not department or department.get("collegeId") != old.get("collegeId"):
                raise HTTPException(status_code=422, detail="Every department must belong to this college.")
    changes["updatedAt"] = _now()
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action="training_program.updated", target_id=program_id, before=old, after=changes)
    batch.commit()
    return {"program_id": program_id, **old, **changes}


def enroll_students(
    *, principal: Principal, program_id: str, payload: TrainingEnrollmentCreate
) -> list[dict[str, Any]]:
    program_ref, program = _get_scoped_record("training_programs", program_id, principal)
    del program_ref
    college_id = program["collegeId"]
    db = get_firestore_client()
    existing_enrollments = [
        record
        for _, record in _list_records("training_enrollments", college_id=college_id)
        if record.get("programId") == program_id and record.get("status") != "withdrawn"
    ]
    current_uids = {record.get("ownerUid") for record in existing_enrollments}
    new_uids = [uid for uid in payload.student_uids if uid not in current_uids]
    capacity = _as_int(program.get("capacity"))
    if capacity is not None and len(existing_enrollments) + len(new_uids) > capacity:
        raise HTTPException(status_code=409, detail="This training program has reached its enrollment capacity.")
    batch = db.batch()
    now = _now()
    results: list[dict[str, Any]] = []
    for uid in payload.student_uids:
        user = _data(db.collection("users").document(uid).get())
        if user.get("role") != Role.STUDENT.value or user.get("collegeId") != college_id:
            raise HTTPException(status_code=404, detail="One or more students are not in this college.")
        profile = _data(db.collection("student_profiles").document(uid).get())
        if profile.get("collegeId") != college_id:
            raise HTTPException(status_code=422, detail="Every student must have a profile assigned to this college.")
        target_departments = program.get("department_ids", [])
        target_years = program.get("target_graduation_years", [])
        if target_departments and profile.get("departmentId") not in target_departments:
            raise HTTPException(status_code=422, detail="One or more students do not meet the program department criteria.")
        if target_years and _as_int(profile.get("graduationYear")) not in target_years:
            raise HTTPException(status_code=422, detail="One or more students do not meet the program graduation criteria.")
        enrollment_id = f"{program_id}_{uid}"
        ref = db.collection("training_enrollments").document(enrollment_id)
        existing = ref.get()
        if existing.exists:
            continue
        record = {
            "programId": program_id,
            "ownerUid": uid,
            "collegeId": college_id,
            "progressPercentage": 0,
            "status": "enrolled",
            "createdAt": now,
            "updatedAt": now,
        }
        batch.create(ref, record)
        results.append({"enrollment_id": enrollment_id, **record})
    if results:
        _audit(
            batch,
            principal=principal,
            action="training_program.students_enrolled",
            target_id=program_id,
            after={"studentUids": [item["ownerUid"] for item in results]},
        )
        batch.commit()
    return results


def list_training_enrollments(*, principal: Principal, program_id: str) -> list[dict[str, Any]]:
    _, program = _get_scoped_record("training_programs", program_id, principal)
    college_id = program["collegeId"]
    students = {item.uid: item for item in _summarize_students(college_id=college_id, limit=_MAX_RECORDS).items}
    return [
        {
            "enrollment_id": record_id,
            **record,
            "student_name": students.get(record.get("ownerUid")).full_name if record.get("ownerUid") in students else "Student",
            "student_email": students.get(record.get("ownerUid")).email if record.get("ownerUid") in students else None,
        }
        for record_id, record in _list_records("training_enrollments", college_id=college_id)
        if record.get("programId") == program_id and record.get("ownerUid") in students
    ]


def update_training_enrollment(
    *, principal: Principal, enrollment_id: str, payload: TrainingEnrollmentUpdate
) -> dict[str, Any]:
    ref, old = _get_scoped_record("training_enrollments", enrollment_id, principal)
    changes = {
        "progressPercentage": payload.progress_percentage,
        "status": payload.status,
        "updatedAt": _now(),
        "updatedBy": principal.uid,
    }
    if payload.status == "completed" and payload.progress_percentage != 100:
        raise HTTPException(status_code=422, detail="Completed training must have 100 percent progress.")
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action="training_enrollment.updated", target_id=enrollment_id, before=old, after=changes)
    batch.commit()
    return {"enrollment_id": enrollment_id, **old, **changes}


def list_drives(*, principal: Principal, college_id: str | None = None) -> list[dict[str, Any]]:
    resolved = _resolve_college(principal, college_id)
    return [{"drive_id": record_id, **record} for record_id, record in _list_records("placement_drives", college_id=resolved)]


def _student_drive_eligibility(*, principal: Principal, drive: dict[str, Any]) -> list[str]:
    college_id = principal.college_id
    if principal.role is not Role.STUDENT or not college_id:
        raise HTTPException(status_code=403, detail="A student account assigned to a college is required.")
    db = get_firestore_client()
    profile = _data(db.collection("student_profiles").document(principal.uid).get())
    if profile.get("ownerUid") != principal.uid or profile.get("collegeId") != college_id:
        return ["Complete your student profile for this college."]
    eligibility = drive.get("eligibility")
    if not isinstance(eligibility, dict):
        eligibility = {}
    reasons: list[str] = []
    departments = eligibility.get("department_ids") or eligibility.get("departmentIds") or []
    student_department = profile.get("departmentId") or profile.get("department")
    if departments and student_department not in departments:
        reasons.append("Your department does not meet the drive criteria.")
    years = eligibility.get("graduation_years") or eligibility.get("graduationYears") or []
    graduation_year = _as_int(profile.get("graduationYear"))
    if years and graduation_year not in [_as_int(year) for year in years]:
        reasons.append("Your graduation year does not meet the drive criteria.")
    minimum_readiness = _as_int(eligibility.get("minimum_readiness_score", eligibility.get("minimumReadinessScore")))
    if minimum_readiness is not None:
        student = next(
            (item for item in _summarize_students(college_id=college_id, limit=_MAX_RECORDS).items if item.uid == principal.uid),
            None,
        )
        if student is None or student.readiness_score is None:
            reasons.append("There is not enough saved activity to evaluate the minimum readiness requirement.")
        elif student.readiness_score < minimum_readiness:
            reasons.append("Your current readiness indicator is below the drive requirement.")
    required_skills = eligibility.get("required_skills") or eligibility.get("requiredSkills") or []
    if required_skills:
        latest_recommendation = _latest_by_owner(_list_records("recommendations", college_id=college_id)).get(principal.uid)
        recommendation = latest_recommendation[1] if latest_recommendation else {}
        recommendation_items = recommendation.get("recommendations", [])
        top = recommendation_items[0] if recommendation_items and isinstance(recommendation_items[0], dict) else {}
        matching = {
            str(skill).casefold()
            for skill in top.get("matching_skills", [])
        }
        missing = [skill for skill in required_skills if str(skill).casefold() not in matching]
        if missing:
            reasons.append("Your saved career profile does not show all required skills.")
    deadline = drive.get("applicationDeadline")
    if deadline:
        try:
            parsed_deadline = deadline if isinstance(deadline, datetime) else datetime.fromisoformat(str(deadline).replace("Z", "+00:00"))
            if parsed_deadline.tzinfo is None:
                parsed_deadline = parsed_deadline.replace(tzinfo=timezone.utc)
            if parsed_deadline < _now():
                reasons.append("The application deadline has passed.")
        except ValueError:
            logger.warning("Placement drive has invalid application deadline")
            reasons.append("The application deadline could not be verified.")
    return reasons


def list_student_drives(*, principal: Principal) -> list[dict[str, Any]]:
    if principal.role is not Role.STUDENT or not principal.college_id:
        raise HTTPException(status_code=403, detail="A student account assigned to a college is required.")
    rows = []
    for drive_id, drive in _list_records("placement_drives", college_id=principal.college_id):
        if drive.get("status") != "published":
            continue
        reasons = _student_drive_eligibility(principal=principal, drive=drive)
        rows.append(
            {
                "drive_id": drive_id,
                "company_name": drive.get("companyName"),
                "role_title": drive.get("roleTitle"),
                "location": drive.get("location"),
                "description": drive.get("description"),
                "application_deadline": drive.get("applicationDeadline"),
                "eligibility": drive.get("eligibility", {}),
                "eligible": not reasons,
                "eligibility_reasons": reasons,
            }
        )
    return rows


def list_student_applications(*, principal: Principal) -> list[dict[str, Any]]:
    if principal.role is not Role.STUDENT or not principal.college_id:
        raise HTTPException(status_code=403, detail="A student account assigned to a college is required.")
    drives = {
        drive_id: drive
        for drive_id, drive in _list_records("placement_drives", college_id=principal.college_id)
    }
    return [
        {
            "application_id": record_id,
            "drive_id": record.get("driveId"),
            "company_name": drives.get(record.get("driveId"), {}).get("companyName"),
            "role_title": drives.get(record.get("driveId"), {}).get("roleTitle"),
            "status": record.get("status"),
            "created_at": record.get("createdAt"),
        }
        for record_id, record in _list_records("applications", college_id=principal.college_id)
        if record.get("ownerUid") == principal.uid
    ]


def create_student_application(
    *, principal: Principal, drive_id: str, payload: StudentApplicationCreate
) -> dict[str, Any]:
    if principal.role is not Role.STUDENT or not principal.college_id:
        raise HTTPException(status_code=403, detail="A student account assigned to a college is required.")
    db = get_firestore_client()
    drive = _data(db.collection("placement_drives").document(drive_id).get())
    if not drive or drive.get("collegeId") != principal.college_id or drive.get("status") != "published":
        raise HTTPException(status_code=404, detail="Placement drive not found.")
    reasons = _student_drive_eligibility(principal=principal, drive=drive)
    if reasons:
        raise HTTPException(
            status_code=403,
            detail=f"You do not meet this drive's eligibility criteria: {' '.join(reasons)}",
        )
    if payload.resume_id:
        resume = _data(db.collection("resumes").document(payload.resume_id).get())
        if resume.get("ownerUid") != principal.uid:
            raise HTTPException(status_code=404, detail="Resume not found.")
    existing = [
        record
        for _, record in _list_records("applications", college_id=principal.college_id)
        if record.get("ownerUid") == principal.uid and record.get("driveId") == drive_id
    ]
    if existing:
        raise HTTPException(status_code=409, detail="You have already applied to this placement drive.")
    application_id = f"{drive_id}_{principal.uid}"
    now = _now()
    record = {
        "ownerUid": principal.uid,
        "collegeId": principal.college_id,
        "driveId": drive_id,
        "resumeId": payload.resume_id,
        "answers": payload.answers,
        "status": "submitted",
        "createdAt": now,
        "updatedAt": now,
    }
    batch = db.batch()
    batch.create(db.collection("applications").document(application_id), record)
    _audit(batch, principal=principal, action="application.submitted", target_id=application_id, after={"driveId": drive_id})
    batch.commit()
    return {"application_id": application_id, "drive_id": drive_id, "status": "submitted", "created_at": now}


def save_drive(
    *,
    principal: Principal,
    payload: PlacementDriveCreate | PlacementDriveUpdate,
    drive_id: str | None = None,
    college_id: str | None = None,
) -> dict[str, Any]:
    db = get_firestore_client()
    now = _now()
    if drive_id:
        ref, old = _get_scoped_record("placement_drives", drive_id, principal)
        changes = payload.model_dump(exclude_unset=True, exclude_none=True)
        if not changes:
            raise HTTPException(status_code=422, detail="Provide at least one field to update.")
        body = {
            {
                "company_name": "companyName",
                "role_title": "roleTitle",
                "location": "location",
                "description": "description",
                "application_deadline": "applicationDeadline",
                "eligibility": "eligibility",
                "status": "status",
            }[key]: (value.model_dump(mode="json") if hasattr(value, "model_dump") else value)
            for key, value in changes.items()
        }
        body["updatedAt"] = now
        batch = db.batch()
        batch.update(ref, body)
        _audit(batch, principal=principal, action="placement_drive.updated", target_id=drive_id, before=old, after=body)
        batch.commit()
        return {"drive_id": drive_id, **old, **body}

    resolved = _resolve_college(principal, college_id)
    if not resolved:
        raise HTTPException(status_code=422, detail="college_id is required.")
    if not db.collection("colleges").document(resolved).get().exists:
        raise HTTPException(status_code=404, detail="College not found.")
    drive_id = str(uuid4())
    body = {
        "companyName": payload.company_name,
        "roleTitle": payload.role_title,
        "location": payload.location,
        "description": payload.description,
        "applicationDeadline": payload.application_deadline,
        "eligibility": payload.eligibility.model_dump(mode="json"),
        "status": payload.status,
        "collegeId": resolved,
        "createdBy": principal.uid,
        "createdAt": now,
        "updatedAt": now,
    }
    batch = db.batch()
    batch.create(db.collection("placement_drives").document(drive_id), body)
    _audit(batch, principal=principal, action="placement_drive.created", target_id=drive_id, after=body)
    batch.commit()
    return {"drive_id": drive_id, **body}


def delete_drive(*, principal: Principal, drive_id: str) -> None:
    ref, old = _get_scoped_record("placement_drives", drive_id, principal)
    db = get_firestore_client()
    applications = [
        record for _, record in _list_records("applications", college_id=old["collegeId"])
        if record.get("driveId") == drive_id
    ]
    if applications:
        raise HTTPException(status_code=409, detail="A drive with applications cannot be deleted; close it instead.")
    batch = db.batch()
    batch.delete(ref)
    _audit(batch, principal=principal, action="placement_drive.deleted", target_id=drive_id, before=old)
    batch.commit()


def list_applications(
    *, principal: Principal, drive_id: str | None = None, status_filter: str | None = None, college_id: str | None = None
) -> list[dict[str, Any]]:
    resolved = _resolve_college(principal, college_id)
    db = get_firestore_client()
    users: dict[str, dict[str, Any]] = {}
    drives: dict[str, dict[str, Any]] = {}
    for uid, user in _list_records("users", college_id=resolved):
        if user.get("role") == Role.STUDENT.value:
            users[uid] = user
    for item_id, drive in _list_records("placement_drives", college_id=resolved):
        drives[item_id] = drive
    rows = []
    for application_id, application in _list_records("applications", college_id=resolved):
        owner = application.get("ownerUid")
        current_drive = application.get("driveId")
        if owner not in users or current_drive not in drives:
            continue
        if drive_id and current_drive != drive_id:
            continue
        if status_filter and application.get("status") != status_filter:
            continue
        rows.append(
            {
                "application_id": application_id,
                "student_uid": owner,
                "student_name": users[owner].get("displayName") or "Student",
                "student_email": users[owner].get("email"),
                "drive_id": current_drive,
                "company_name": drives[current_drive].get("companyName"),
                "role_title": drives[current_drive].get("roleTitle"),
                "status": application.get("status"),
                "applied_at": application.get("createdAt"),
                "notes": application.get("officerNotes"),
            }
        )
    return sorted(rows, key=lambda row: str(row.get("applied_at") or ""), reverse=True)


def update_application_status(
    *, principal: Principal, application_id: str, payload: ApplicationStatusUpdate
) -> dict[str, Any]:
    ref, old = _get_scoped_record("applications", application_id, principal)
    before_status = old.get("status")
    if before_status in {"rejected", "selected", "withdrawn"}:
        raise HTTPException(status_code=409, detail="This application is already in a terminal status.")
    changes = {
        "status": payload.status,
        "officerNotes": payload.notes,
        "officerUpdatedAt": _now(),
    }
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action="application.status.updated", target_id=application_id, before={"status": before_status}, after=changes)
    batch.commit()
    return {"application_id": application_id, **old, **changes}


def _report_rows(*, report_type: str, principal: Principal, college_id: str | None, department_id: str | None) -> list[dict[str, Any]]:
    if report_type not in _REPORT_TYPES:
        raise HTTPException(status_code=404, detail="Unknown report type.")
    students = _summarize_students(college_id=college_id, department_id=department_id, limit=_MAX_RECORDS).items
    student_by_uid = {student.uid: student for student in students}
    if report_type == "readiness":
        return [
            {
                "student_uid": student.uid,
                "student": student.full_name,
                "email": student.email,
                "department": student.department,
                "graduation_year": student.graduation_year,
                "readiness_score": student.readiness_score,
                "skill_match_percentage": student.skill_match_percentage,
                "roadmap_progress": student.roadmap_progress,
                "resume_status": student.resume_status,
                "interview_average": student.interview_average,
            }
            for student in students
        ]
    if report_type == "department_skills":
        counts: dict[tuple[str, str], int] = {}
        for student in students:
            department = student.department or "Unspecified"
            for skill in student.missing_skills:
                key = (department, skill)
                counts[key] = counts.get(key, 0) + 1
        return [
            {"department": department, "missing_skill": skill, "students_with_gap": count}
            for (department, skill), count in sorted(counts.items())
        ]
    if report_type == "roadmap_completion":
        return [
            {
                "student_uid": student.uid,
                "student": student.full_name,
                "department": student.department,
                "graduation_year": student.graduation_year,
                "roadmap_progress": student.roadmap_progress,
            }
            for student in students
        ]
    if report_type == "career_interests":
        counts: dict[tuple[str, str], int] = {}
        for student in students:
            for interest in student.interests + student.career_interests:
                key = (student.department or "Unspecified", interest)
                counts[key] = counts.get(key, 0) + 1
        return [
            {"department": department, "career_interest": interest, "student_count": count}
            for (department, interest), count in sorted(counts.items())
        ]
    if report_type == "applications":
        rows = list_applications(principal=principal, college_id=college_id)
        return [row for row in rows if not department_id or student_by_uid.get(row["student_uid"], StudentSummary(uid="", full_name="")).department == department_id]

    programs = {program_id: record for program_id, record in _list_records("training_programs", college_id=college_id)}
    users = {
        uid: user
        for uid, user in _list_records("users", college_id=college_id)
        if user.get("role") == Role.STUDENT.value and uid in student_by_uid
    }
    rows = []
    for enrollment_id, enrollment in _list_records("training_enrollments", college_id=college_id):
        uid = enrollment.get("ownerUid")
        program_id = enrollment.get("programId")
        if uid not in users or program_id not in programs:
            continue
        student = student_by_uid[uid]
        rows.append(
            {
                "student_uid": uid,
                "student": student.full_name,
                "department": student.department,
                "program": programs[program_id].get("name"),
                "progress_percentage": enrollment.get("progressPercentage", 0),
                "status": enrollment.get("status"),
                "enrollment_id": enrollment_id,
            }
        )
    return rows


def get_report(*, report_type: str, principal: Principal, college_id: str | None = None, department_id: str | None = None) -> ReportResponse:
    resolved = _resolve_college(principal, college_id)
    rows = _report_rows(
        report_type=report_type,
        principal=principal,
        college_id=resolved,
        department_id=department_id,
    )
    return ReportResponse(
        report_type=report_type,
        generated_at=_now(),
        filters={"college_id": resolved, "department_id": department_id},
        rows=rows,
    )


def export_report(
    *, report_type: str, principal: Principal, export_format: str, college_id: str | None = None, department_id: str | None = None
) -> tuple[bytes, str, str]:
    report = get_report(
        report_type=report_type,
        principal=principal,
        college_id=college_id,
        department_id=department_id,
    )
    columns = list(dict.fromkeys(key for row in report.rows for key in row))
    if not columns:
        columns = ["report_type", "message"]
        rows: list[dict[str, Any]] = [{"report_type": report_type, "message": "No records matched the selected filters."}]
    else:
        rows = report.rows
    if export_format == "csv":
        buffer = io.StringIO(newline="")
        writer = csv.DictWriter(buffer, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(
            {column: _export_value(row.get(column)) for column in columns}
            for row in rows
        )
        return buffer.getvalue().encode("utf-8-sig"), "text/csv; charset=utf-8", f"{report_type}.csv"
    if export_format == "xlsx":
        from openpyxl import Workbook

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = report_type[:31]
        sheet.append(columns)
        for row in rows:
            sheet.append([_export_value(row.get(column)) for column in columns])
        output = io.BytesIO()
        workbook.save(output)
        return (
            output.getvalue(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            f"{report_type}.xlsx",
        )
    if export_format == "pdf":
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import landscape, letter
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle

        output = io.BytesIO()
        document = SimpleDocTemplate(output, pagesize=landscape(letter), title=f"{report_type} report")
        styles = getSampleStyleSheet()
        table_data = [[Paragraph(html.escape(str(column)), styles["BodyText"]) for column in columns]]
        for row in rows:
            table_data.append(
                [Paragraph(html.escape(str(_export_value(row.get(column)) or "")), styles["BodyText"]) for column in columns]
            )
        table = Table(
            table_data,
            repeatRows=1,
            colWidths=[document.width / max(len(columns), 1)] * len(columns),
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#183b37")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#d5ddd9")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f4f7f5")]),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        document.build([Paragraph(f"{html.escape(report_type.replace('_', ' ').title())} report", styles["Title"]), table])
        return output.getvalue(), "application/pdf", f"{report_type}.pdf"
    raise HTTPException(status_code=422, detail="format must be csv, xlsx, or pdf.")


def _export_value(value: Any) -> Any:
    if isinstance(value, (dict, list, tuple)):
        value = str(value)
    if isinstance(value, datetime):
        value = value.isoformat()
    if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + value
    return value


def list_colleges() -> list[dict[str, Any]]:
    return [{"college_id": record_id, **record} for record_id, record in _list_records("colleges")]


def save_college(*, principal: Principal, payload: CollegeCreate, college_id: str | None = None) -> dict[str, Any]:
    db = get_firestore_client()
    now = _now()
    ref = db.collection("colleges").document(college_id) if college_id else db.collection("colleges").document()
    body = {**payload.model_dump(), "updatedAt": now}
    batch = db.batch()
    if college_id:
        old = _data(ref.get())
        if not old:
            raise HTTPException(status_code=404, detail="College not found.")
        batch.update(ref, body)
        _audit(batch, principal=principal, action="college.updated", target_id=college_id, before=old, after=body)
    else:
        body["createdAt"] = now
        batch.create(ref, body)
        _audit(batch, principal=principal, action="college.created", target_id=ref.id, after=body)
    batch.commit()
    return {"college_id": ref.id, **body}


def update_college(*, principal: Principal, college_id: str, payload: CollegeUpdate) -> dict[str, Any]:
    ref = get_firestore_client().collection("colleges").document(college_id)
    old = _data(ref.get())
    if not old:
        raise HTTPException(status_code=404, detail="College not found.")
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one field to update.")
    changes["updatedAt"] = _now()
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action="college.updated", target_id=college_id, before=old, after=changes)
    batch.commit()
    return {"college_id": college_id, **old, **changes}


def list_admin_users(*, college_id: str | None = None, role: str | None = None) -> list[dict[str, Any]]:
    items = _list_records("users", college_id=college_id)
    return [
        {
            "uid": uid,
            "email": record.get("email"),
            "display_name": record.get("displayName"),
            "role": record.get("role"),
            "college_id": record.get("collegeId"),
            "created_at": record.get("createdAt"),
        }
        for uid, record in items
        if not role or record.get("role") == role
    ]


def list_catalogue(collection: str) -> list[dict[str, Any]]:
    return [
        {"entry_id": record_id, **record}
        for record_id, record in _list_records(collection)
    ]


def save_catalogue_entry(
    *, principal: Principal, collection: str, payload: CatalogueEntryCreate, entry_id: str | None = None
) -> dict[str, Any]:
    if collection not in {"career_roles", "skill_catalog"}:
        raise HTTPException(status_code=404, detail="Catalogue not found.")
    db = get_firestore_client()
    ref = db.collection(collection).document(entry_id) if entry_id else db.collection(collection).document()
    now = _now()
    body = {
        "name": payload.name,
        "description": payload.description,
        "category": payload.category,
        "status": payload.status,
        "metadata": payload.metadata,
        "updatedAt": now,
    }
    batch = db.batch()
    if entry_id:
        old = _data(ref.get())
        if not old:
            raise HTTPException(status_code=404, detail="Catalogue entry not found.")
        batch.update(ref, body)
        _audit(batch, principal=principal, action=f"{collection}.updated", target_id=entry_id, before=old, after=body)
    else:
        body["createdAt"] = now
        batch.create(ref, body)
        _audit(batch, principal=principal, action=f"{collection}.created", target_id=ref.id, after=body)
    batch.commit()
    return {"entry_id": ref.id, **body}


def update_catalogue_entry(
    *, principal: Principal, collection: str, entry_id: str, payload: CatalogueEntryUpdate
) -> dict[str, Any]:
    if collection not in {"career_roles", "skill_catalog"}:
        raise HTTPException(status_code=404, detail="Catalogue not found.")
    ref = get_firestore_client().collection(collection).document(entry_id)
    old = _data(ref.get())
    if not old:
        raise HTTPException(status_code=404, detail="Catalogue entry not found.")
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one field to update.")
    changes["updatedAt"] = _now()
    db = get_firestore_client()
    batch = db.batch()
    batch.update(ref, changes)
    _audit(batch, principal=principal, action=f"{collection}.updated", target_id=entry_id, before=old, after=changes)
    batch.commit()
    return {"entry_id": entry_id, **old, **changes}


def list_ai_usage(*, limit: int = 100) -> list[dict[str, Any]]:
    records = _list_records("ai_usage", limit=limit)
    records.sort(key=lambda item: str(item[1].get("createdAt") or ""), reverse=True)
    return [{"event_id": record_id, **record} for record_id, record in records]


def list_audit_logs(*, limit: int = 100) -> list[dict[str, Any]]:
    records = _list_records("audit_logs", limit=limit)
    records.sort(key=lambda item: str(item[1].get("createdAt") or ""), reverse=True)
    return [{"event_id": record_id, **record} for record_id, record in records]


def get_admin_dashboard() -> dict[str, Any]:
    collections = ("colleges", "users", "departments", "career_roles", "skill_catalog", "ai_usage")
    counts = {name: len(_list_records(name)) for name in collections}
    return {
        "college_count": counts["colleges"],
        "user_count": counts["users"],
        "department_count": counts["departments"],
        "career_catalogue_count": counts["career_roles"],
        "skill_catalogue_count": counts["skill_catalog"],
        "ai_usage_events": counts["ai_usage"],
    }


def get_system_settings() -> dict[str, Any]:
    record = _data(get_firestore_client().collection("system_settings").document("platform").get())
    return {
        key: record[key]
        for key in ("maintenanceMode", "supportEmail", "maximumUploadMegabytes", "allowedAiFeatures", "updatedAt")
        if key in record
    }


def update_system_settings(*, principal: Principal, payload: SystemSettingsUpdate) -> dict[str, Any]:
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Provide at least one setting to update.")
    key_map = {
        "maintenance_mode": "maintenanceMode",
        "support_email": "supportEmail",
        "maximum_upload_megabytes": "maximumUploadMegabytes",
        "allowed_ai_features": "allowedAiFeatures",
    }
    body = {key_map[key]: value for key, value in changes.items()}
    body["updatedAt"] = _now()
    ref = get_firestore_client().collection("system_settings").document("platform")
    previous = _data(ref.get())
    db = get_firestore_client()
    batch = db.batch()
    batch.set(ref, body, merge=True)
    _audit(batch, principal=principal, action="system_settings.updated", target_id="platform", before=previous, after=body)
    batch.commit()
    return {**previous, **body}
