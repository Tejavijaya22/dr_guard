import json
import os
from datetime import datetime, timezone
from config import BASE_DIR
from services.supabase_client import supabase_client, SupabaseServiceError

LOCAL_AUDIT_FILE = os.path.join(BASE_DIR, "local_audit_logs.json")


def log_audit_event(
    action,
    outcome="success",
    user_profile_id=None,
    auth_user_id=None,
    resource_type=None,
    record_id=None,
    details=None,
    jwt_token=None,
):
    """
    Records security & workflow audit events in Supabase audit_logs.
    Never logs passwords, JWT tokens, or sensitive medical payloads.
    """
    payload = {
        "user_id": user_profile_id,
        "auth_user_id": auth_user_id,
        "action": action,
        "resource_type": resource_type,
        "record_id": str(record_id) if record_id is not None else None,
        "outcome": outcome if outcome in ("success", "failure", "denied") else "success",
        "details": details or {},
    }

    try:
        use_srv = supabase_client.has_service_role
        if use_srv or jwt_token:
            supabase_client.insert_row(
                "audit_logs",
                payload,
                jwt_token=jwt_token,
                use_service=use_srv,
            )
            return True
    except SupabaseServiceError:
        pass

    # Local structured fallback for offline/unit-test environments only
    try:
        entries = []
        if os.path.exists(LOCAL_AUDIT_FILE):
            with open(LOCAL_AUDIT_FILE, "r", encoding="utf-8") as f:
                entries = json.load(f)
        entries.insert(
            0,
            {
                **payload,
                "id": f"local-{len(entries)+1}",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        with open(LOCAL_AUDIT_FILE, "w", encoding="utf-8") as f:
            json.dump(entries[:500], f, indent=2)
    except Exception:
        pass
    return False
