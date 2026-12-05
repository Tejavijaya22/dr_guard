from functools import wraps
from flask import request, jsonify, g
from services.supabase_client import supabase_client, SupabaseServiceError


def extract_bearer_token():
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def resolve_authenticated_user(jwt_token):
    """
    Validates Supabase JWT token and fetches the authoritative profile row from PostgreSQL.
    Never trusts client-submitted role headers or payload fields.
    """
    auth_user = supabase_client.get_auth_user(jwt_token)
    if not auth_user or not auth_user.get("id"):
        return None, None, "Invalid or expired authentication session."

    auth_user_id = auth_user["id"]
    email_verified = bool(auth_user.get("email_confirmed_at"))

    try:
        rows = supabase_client.query_table(
            "profiles",
            params={"auth_user_id": f"eq.{auth_user_id}", "select": "*"},
            jwt_token=jwt_token,
            use_service=supabase_client.has_service_role,
        )
    except SupabaseServiceError as exc:
        print(f"[AUTH] Supabase query_table profiles failed ({exc.status_code}): {exc}")
        if "PGRST205" in str(exc) or exc.status_code == 404:
            return auth_user, None, "Database schema not initialized. Please run supabase/schema.sql in Supabase SQL Editor."
        if "42501" in str(exc) or "permission denied" in str(exc).lower():
            return auth_user, None, "Database permission error (42501). Please run the updated supabase/schema.sql (with GRANT statements) in Supabase SQL Editor."
        return auth_user, None, f"Failed to load user profile: {exc}"

    if not rows:
        # Attempt safe self-profile provisioning with strict patient default if trigger missed
        meta = auth_user.get("user_metadata") or {}
        try:
            created = supabase_client.insert_row(
                "profiles",
                {
                    "auth_user_id": auth_user_id,
                    "full_name": meta.get("full_name") or (auth_user.get("email", "User").split("@")[0]),
                    "email": auth_user.get("email"),
                    "phone": meta.get("phone"),
                    "role": "patient",
                    "account_status": "active",
                    "email_verified": email_verified,
                    "consent_given": bool(meta.get("consent_given", False)),
                },
                jwt_token=jwt_token,
                use_service=supabase_client.has_service_role,
                upsert=True,
                on_conflict="auth_user_id",
            )
            profile = created
        except SupabaseServiceError:
            return auth_user, None, "Profile record not found for authenticated user."
    else:
        profile = rows[0]

    if profile.get("account_status") == "suspended":
        return auth_user, profile, "This account has been suspended by an administrator."

    return auth_user, profile, None


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication required. Missing Bearer token."}), 401

        auth_user, profile, err = resolve_authenticated_user(token)
        if err:
            status = 403 if (profile and profile.get("account_status") == "suspended") else 401
            if "schema not initialized" in err.lower() or "database permission error" in err.lower():
                status = 503
            return jsonify({"error": err}), status

        g.jwt_token = token
        g.auth_user = auth_user
        g.profile = profile
        return fn(*args, **kwargs)

    return wrapper


def require_roles(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        @require_auth
        def wrapper(*args, **kwargs):
            role = (g.profile or {}).get("role")
            if role not in allowed_roles:
                return jsonify({
                    "error": f"Forbidden: requires role {', '.join(allowed_roles)}.",
                    "current_role": role,
                }), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
