import logging
import secrets
from datetime import datetime, timezone
from typing import Annotated, Any, Literal

import firebase_admin.auth as firebase_auth
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from firebase_admin.exceptions import FirebaseError
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError

from backend.app.core.authorization import Principal, Role, require_roles
from backend.app.core.firebase import get_firebase_app, get_firestore_client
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
    UserInvitationCreate,
)
from backend.app.services.placement import (
    create_training_program,
    create_student_application,
    delete_drive,
    enroll_students,
    export_report,
    get_admin_dashboard,
    get_placement_dashboard,
    get_report,
    get_student_detail,
    get_system_settings,
    list_admin_users,
    list_applications,
    list_audit_logs,
    list_catalogue,
    list_colleges,
    list_departments,
    list_drives,
    list_students,
    list_student_applications,
    list_student_drives,
    list_training_enrollments,
    list_training_programs,
    save_catalogue_entry,
    save_college,
    save_department,
    save_drive,
    update_application_status,
    update_catalogue_entry,
    update_college,
    update_department,
    update_system_settings,
    update_training_enrollment,
    update_training_program,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["placement management"])
_STAFF = Annotated[Principal, Depends(require_roles(Role.PLACEMENT_OFFICER, Role.SUPER_ADMIN))]
_ADMIN = Annotated[Principal, Depends(require_roles(Role.SUPER_ADMIN))]
_STUDENT = Annotated[Principal, Depends(require_roles(Role.STUDENT))]
_FIREBASE_ERRORS = (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError)


@router.get("/api/v1/placement/dashboard")
def placement_dashboard(principal: _STAFF) -> dict[str, Any]:
    try:
        return get_placement_dashboard(principal=principal)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not load placement dashboard for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Placement dashboard is temporarily unavailable.") from error


@router.get("/api/v1/placement/students", response_model=StudentDirectoryResponse)
def placement_students(
    principal: _STAFF,
    department_id: Annotated[str | None, Query(max_length=128)] = None,
    graduation_year: Annotated[int | None, Query(ge=1970, le=2100)] = None,
    search: Annotated[str | None, Query(max_length=120)] = None,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
    limit: Annotated[int, Query(ge=1, le=1000)] = 200,
) -> StudentDirectoryResponse:
    try:
        return list_students(
            principal=principal,
            department_id=department_id,
            graduation_year=graduation_year,
            search=search,
            limit=limit,
            college_id=college_id,
        )
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not load student directory for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Student records are temporarily unavailable.") from error


@router.get("/api/v1/placement/students/{student_uid}", response_model=StudentSummary)
def placement_student_detail(student_uid: str, principal: _STAFF) -> StudentSummary:
    try:
        return get_student_detail(principal=principal, student_uid=student_uid)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not load student %s for %s", student_uid, principal.uid)
        raise HTTPException(status_code=503, detail="Student details are temporarily unavailable.") from error


@router.get("/api/v1/placement/student/drives")
def student_placement_drives(principal: _STUDENT) -> list[dict[str, Any]]:
    try:
        return list_student_drives(principal=principal)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list placement opportunities for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Placement opportunities are temporarily unavailable.") from error


@router.get("/api/v1/placement/student/applications")
def student_placement_applications(principal: _STUDENT) -> list[dict[str, Any]]:
    try:
        return list_student_applications(principal=principal)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list applications for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Your applications are temporarily unavailable.") from error


@router.post("/api/v1/placement/student/drives/{drive_id}/applications", status_code=status.HTTP_201_CREATED)
def post_student_application(
    drive_id: str, payload: StudentApplicationCreate, principal: _STUDENT
) -> dict[str, Any]:
    try:
        return create_student_application(principal=principal, drive_id=drive_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not submit application for %s to drive %s", principal.uid, drive_id)
        raise HTTPException(status_code=503, detail="Application could not be submitted.") from error


@router.get("/api/v1/placement/departments")
def placement_departments(
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> list[dict[str, Any]]:
    try:
        return list_departments(principal=principal, college_id=college_id)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list departments for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Departments are temporarily unavailable.") from error


@router.post("/api/v1/placement/departments", status_code=status.HTTP_201_CREATED)
def create_department(payload: DepartmentCreate, principal: _STAFF) -> dict[str, Any]:
    try:
        return save_department(principal=principal, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not create department for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Department could not be created.") from error


@router.patch("/api/v1/placement/departments/{department_id}")
def patch_department(department_id: str, payload: DepartmentUpdate, principal: _STAFF) -> dict[str, Any]:
    try:
        return update_department(principal=principal, department_id=department_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update department %s", department_id)
        raise HTTPException(status_code=503, detail="Department could not be updated.") from error


@router.get("/api/v1/placement/skill-analytics")
def placement_skill_analytics(
    principal: _STAFF,
    department_id: Annotated[str | None, Query(max_length=128)] = None,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> dict[str, Any]:
    try:
        report = get_report(
            report_type="department_skills",
            principal=principal,
            college_id=college_id,
            department_id=department_id,
        )
        return {"items": report.rows, "generated_at": report.generated_at, "note": "Counts are based on saved career recommendations."}
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not load skill analytics for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Skill analytics are temporarily unavailable.") from error


@router.get("/api/v1/placement/training-programs")
def training_programs(
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> list[dict[str, Any]]:
    try:
        return list_training_programs(principal=principal, college_id=college_id)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list training programs for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Training programs are temporarily unavailable.") from error


@router.post("/api/v1/placement/training-programs", status_code=status.HTTP_201_CREATED)
def post_training_program(
    payload: TrainingProgramCreate,
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> dict[str, Any]:
    try:
        return create_training_program(principal=principal, payload=payload, college_id=college_id)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not create training program for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Training program could not be created.") from error


@router.patch("/api/v1/placement/training-programs/{program_id}")
def patch_training_program(
    program_id: str, payload: TrainingProgramUpdate, principal: _STAFF
) -> dict[str, Any]:
    try:
        return update_training_program(principal=principal, program_id=program_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update training program %s", program_id)
        raise HTTPException(status_code=503, detail="Training program could not be updated.") from error


@router.get("/api/v1/placement/training-programs/{program_id}/enrollments")
def training_enrollments(program_id: str, principal: _STAFF) -> list[dict[str, Any]]:
    try:
        return list_training_enrollments(principal=principal, program_id=program_id)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list enrollments for program %s", program_id)
        raise HTTPException(status_code=503, detail="Training enrollments are temporarily unavailable.") from error


@router.post("/api/v1/placement/training-programs/{program_id}/enrollments", status_code=status.HTTP_201_CREATED)
def post_training_enrollments(
    program_id: str, payload: TrainingEnrollmentCreate, principal: _STAFF
) -> list[dict[str, Any]]:
    try:
        return enroll_students(principal=principal, program_id=program_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not enroll students in program %s", program_id)
        raise HTTPException(status_code=503, detail="Students could not be enrolled.") from error


@router.patch("/api/v1/placement/training-enrollments/{enrollment_id}")
def patch_training_enrollment(
    enrollment_id: str, payload: TrainingEnrollmentUpdate, principal: _STAFF
) -> dict[str, Any]:
    try:
        return update_training_enrollment(principal=principal, enrollment_id=enrollment_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update training enrollment %s", enrollment_id)
        raise HTTPException(status_code=503, detail="Training enrollment could not be updated.") from error


@router.get("/api/v1/placement/drives")
def placement_drives(
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> list[dict[str, Any]]:
    try:
        return list_drives(principal=principal, college_id=college_id)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list placement drives for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Placement drives are temporarily unavailable.") from error


@router.post("/api/v1/placement/drives", status_code=status.HTTP_201_CREATED)
def post_placement_drive(
    payload: PlacementDriveCreate,
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> dict[str, Any]:
    try:
        return save_drive(principal=principal, payload=payload, college_id=college_id)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not create placement drive for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Placement drive could not be created.") from error


@router.patch("/api/v1/placement/drives/{drive_id}")
def patch_placement_drive(drive_id: str, payload: PlacementDriveUpdate, principal: _STAFF) -> dict[str, Any]:
    try:
        return save_drive(principal=principal, payload=payload, drive_id=drive_id)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update placement drive %s", drive_id)
        raise HTTPException(status_code=503, detail="Placement drive could not be updated.") from error


@router.delete("/api/v1/placement/drives/{drive_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_placement_drive(drive_id: str, principal: _STAFF) -> Response:
    try:
        delete_drive(principal=principal, drive_id=drive_id)
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not delete placement drive %s", drive_id)
        raise HTTPException(status_code=503, detail="Placement drive could not be deleted.") from error


@router.get("/api/v1/placement/applications")
def placement_applications(
    principal: _STAFF,
    drive_id: Annotated[str | None, Query(max_length=128)] = None,
    application_status: Annotated[str | None, Query(alias="status", max_length=32)] = None,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
) -> list[dict[str, Any]]:
    try:
        return list_applications(
            principal=principal,
            drive_id=drive_id,
            status_filter=application_status,
            college_id=college_id,
        )
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list applications for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Applications are temporarily unavailable.") from error


@router.patch("/api/v1/placement/applications/{application_id}/status")
def patch_application_status(
    application_id: str, payload: ApplicationStatusUpdate, principal: _STAFF
) -> dict[str, Any]:
    try:
        return update_application_status(principal=principal, application_id=application_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update application %s", application_id)
        raise HTTPException(status_code=503, detail="Application status could not be updated.") from error


_REPORT = Literal["readiness", "department_skills", "roadmap_completion", "career_interests", "applications", "training_progress"]


@router.get("/api/v1/placement/reports/{report_type}", response_model=ReportResponse)
def placement_report(
    report_type: _REPORT,
    principal: _STAFF,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
    department_id: Annotated[str | None, Query(max_length=128)] = None,
) -> ReportResponse:
    try:
        return get_report(
            report_type=report_type,
            principal=principal,
            college_id=college_id,
            department_id=department_id,
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not generate %s report for %s", report_type, principal.uid)
        raise HTTPException(status_code=503, detail="Report data is temporarily unavailable.") from error


@router.get("/api/v1/placement/reports/{report_type}/export")
def export_placement_report(
    report_type: _REPORT,
    principal: _STAFF,
    export_format: Annotated[Literal["csv", "xlsx", "pdf"], Query(alias="format")],
    college_id: Annotated[str | None, Query(max_length=128)] = None,
    department_id: Annotated[str | None, Query(max_length=128)] = None,
) -> Response:
    try:
        content, media_type, filename = export_report(
            report_type=report_type,
            principal=principal,
            export_format=export_format,
            college_id=college_id,
            department_id=department_id,
        )
        return Response(
            content=content,
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not export %s report for %s", report_type, principal.uid)
        raise HTTPException(status_code=503, detail="Report export is temporarily unavailable.") from error


@router.get("/api/v1/admin/dashboard")
def admin_dashboard(principal: _ADMIN) -> dict[str, Any]:
    try:
        return get_admin_dashboard()
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not load admin dashboard for %s", principal.uid)
        raise HTTPException(status_code=503, detail="Admin dashboard is temporarily unavailable.") from error


@router.get("/api/v1/admin/colleges")
def admin_colleges(principal: _ADMIN) -> list[dict[str, Any]]:
    del principal
    try:
        return list_colleges()
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list colleges")
        raise HTTPException(status_code=503, detail="Colleges are temporarily unavailable.") from error


@router.post("/api/v1/admin/colleges", status_code=status.HTTP_201_CREATED)
def post_college(payload: CollegeCreate, principal: _ADMIN) -> dict[str, Any]:
    try:
        return save_college(principal=principal, payload=payload)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not create college")
        raise HTTPException(status_code=503, detail="College could not be created.") from error


@router.patch("/api/v1/admin/colleges/{college_id}")
def patch_college(college_id: str, payload: CollegeUpdate, principal: _ADMIN) -> dict[str, Any]:
    try:
        return update_college(principal=principal, college_id=college_id, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update college %s", college_id)
        raise HTTPException(status_code=503, detail="College could not be updated.") from error


@router.get("/api/v1/admin/users")
def admin_users(
    principal: _ADMIN,
    college_id: Annotated[str | None, Query(max_length=128)] = None,
    role: Annotated[str | None, Query(max_length=32)] = None,
) -> list[dict[str, Any]]:
    del principal
    try:
        return list_admin_users(college_id=college_id, role=role)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list users")
        raise HTTPException(status_code=503, detail="Users are temporarily unavailable.") from error


@router.post("/api/v1/admin/users/invitations", status_code=status.HTTP_201_CREATED)
def invite_user(payload: UserInvitationCreate, principal: _ADMIN) -> dict[str, Any]:
    invitation = payload
    db = get_firestore_client()
    if not db.collection("colleges").document(invitation.college_id).get().exists:
        raise HTTPException(status_code=404, detail="College not found.")
    app = get_firebase_app()
    try:
        firebase_user = firebase_auth.create_user(
            email=str(invitation.email),
            password=secrets.token_urlsafe(32),
            display_name=invitation.display_name,
            app=app,
        )
    except firebase_auth.EmailAlreadyExistsError as error:
        raise HTTPException(status_code=409, detail="An account already exists for that email.") from error
    except (FirebaseError, GoogleAPIError, GoogleAuthError) as error:
        logger.exception("Could not create invited Firebase account")
        raise HTTPException(status_code=503, detail="Account invitation is temporarily unavailable.") from error

    now = datetime.now(timezone.utc)
    role = invitation.role.value
    claims = {
        "role": role,
        "college_id": invitation.college_id,
        "auth_version": 1,
    }
    record = {
        "uid": firebase_user.uid,
        "email": firebase_user.email,
        "displayName": invitation.display_name,
        "photoURL": firebase_user.photo_url,
        "role": role,
        "collegeId": invitation.college_id,
        "authVersion": 1,
        "createdAt": now,
        "updatedAt": now,
    }
    try:
        firebase_auth.set_custom_user_claims(firebase_user.uid, claims, app=app)
        batch = db.batch()
        batch.create(db.collection("users").document(firebase_user.uid), record)
        audit_ref = db.collection("audit_logs").document()
        batch.create(
            audit_ref,
            {
                "actorUid": principal.uid,
                "action": "user.invited",
                "targetUid": firebase_user.uid,
                "after": {"role": role, "collegeId": invitation.college_id},
                "createdAt": now,
            },
        )
        batch.commit()
    except (FirebaseError, GoogleAPIError, GoogleAuthError, FileNotFoundError) as error:
        try:
            firebase_auth.delete_user(firebase_user.uid, app=app)
        except (FirebaseError, GoogleAPIError, GoogleAuthError):
            logger.exception("Could not clean up incomplete invited account %s", firebase_user.uid)
        logger.exception("Could not persist invited account %s", firebase_user.uid)
        raise HTTPException(status_code=503, detail="Account invitation is temporarily unavailable.") from error
    return {
        "uid": firebase_user.uid,
        "email": firebase_user.email,
        "display_name": invitation.display_name,
        "role": role,
        "college_id": invitation.college_id,
        "reset_email_required": True,
    }


@router.get("/api/v1/admin/catalogue/careers")
def admin_careers(principal: _ADMIN) -> list[dict[str, Any]]:
    del principal
    try:
        return list_catalogue("career_roles")
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list career catalogue")
        raise HTTPException(status_code=503, detail="Career catalogue is temporarily unavailable.") from error


@router.get("/api/v1/admin/catalogue/skills")
def admin_skills(principal: _ADMIN) -> list[dict[str, Any]]:
    del principal
    try:
        return list_catalogue("skill_catalog")
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list skill catalogue")
        raise HTTPException(status_code=503, detail="Skill catalogue is temporarily unavailable.") from error


@router.post("/api/v1/admin/catalogue/{catalogue}/entries", status_code=status.HTTP_201_CREATED)
def post_catalogue_entry(
    catalogue: Literal["careers", "skills"], payload: CatalogueEntryCreate, principal: _ADMIN
) -> dict[str, Any]:
    collection = "career_roles" if catalogue == "careers" else "skill_catalog"
    try:
        return save_catalogue_entry(principal=principal, collection=collection, payload=payload)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not create catalogue entry in %s", collection)
        raise HTTPException(status_code=503, detail="Catalogue entry could not be created.") from error


@router.patch("/api/v1/admin/catalogue/{catalogue}/entries/{entry_id}")
def patch_catalogue_entry(
    catalogue: Literal["careers", "skills"],
    entry_id: str,
    payload: CatalogueEntryUpdate,
    principal: _ADMIN,
) -> dict[str, Any]:
    collection = "career_roles" if catalogue == "careers" else "skill_catalog"
    try:
        return update_catalogue_entry(
            principal=principal,
            collection=collection,
            entry_id=entry_id,
            payload=payload,
        )
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update catalogue entry %s", entry_id)
        raise HTTPException(status_code=503, detail="Catalogue entry could not be updated.") from error


@router.get("/api/v1/admin/audit-logs")
def admin_audit_logs(principal: _ADMIN, limit: Annotated[int, Query(ge=1, le=500)] = 100) -> list[dict[str, Any]]:
    del principal
    try:
        return list_audit_logs(limit=limit)
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not list audit logs")
        raise HTTPException(status_code=503, detail="Audit logs are temporarily unavailable.") from error


@router.get("/api/v1/admin/settings")
def admin_settings(principal: _ADMIN) -> dict[str, Any]:
    del principal
    try:
        return get_system_settings()
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not read system settings")
        raise HTTPException(status_code=503, detail="System settings are temporarily unavailable.") from error


@router.patch("/api/v1/admin/settings")
def patch_admin_settings(payload: SystemSettingsUpdate, principal: _ADMIN) -> dict[str, Any]:
    try:
        return update_system_settings(principal=principal, payload=payload)
    except HTTPException:
        raise
    except _FIREBASE_ERRORS as error:
        logger.exception("Could not update system settings")
        raise HTTPException(status_code=503, detail="System settings could not be updated.") from error

